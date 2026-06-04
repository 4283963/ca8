import asyncio
import time
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
import aiosqlite

from database import UPLOADS_DIR, get_db
from models import InpaintRequest, InpaintResponse, TaskProgressEvent
from services.inpaint_service import inpaint_image

router = APIRouter(prefix="/api", tags=["inpaint"])

_inpaint_tasks: dict[str, dict] = {}


async def _run_inpaint(task_id: str, project_id: int, original_url: str, mask_url: str, req: InpaintRequest):
    original_path = UPLOADS_DIR / original_url.split("/")[-1]
    mask_path = UPLOADS_DIR / mask_url.split("/")[-1]

    start_time = time.time()

    progress_stages = [
        (0.0, "preprocessing", "预处理图像中..."),
        (0.25, "analyzing", "分析损坏区域..."),
        (0.50, "inpainting", "AI修补进行中..."),
        (0.75, "refining", "细化修补结果..."),
    ]

    for progress, stage, message in progress_stages:
        _inpaint_tasks[task_id]["progress"] = progress
        _inpaint_tasks[task_id]["stage"] = stage
        _inpaint_tasks[task_id]["message"] = message
        await asyncio.sleep(1.0)

    repaired_path = await inpaint_image(str(original_path), str(mask_path))

    elapsed_ms = int((time.time() - start_time) * 1000)

    repaired_filename = Path(repaired_path).name
    repaired_url = f"/uploads/{repaired_filename}"

    _inpaint_tasks[task_id]["progress"] = 1.0
    _inpaint_tasks[task_id]["stage"] = "completed"
    _inpaint_tasks[task_id]["message"] = "修补完成"
    _inpaint_tasks[task_id]["status"] = "completed"
    _inpaint_tasks[task_id]["repairedImageUrl"] = repaired_url
    _inpaint_tasks[task_id]["processingTimeMs"] = elapsed_ms

    import database as db_mod
    async with aiosqlite.connect(str(db_mod.DB_PATH)) as db:
        await db.execute(
            "UPDATE inpaint_tasks SET status = ?, repaired_image_url = ?, processing_time_ms = ? WHERE task_id = ?",
            ("completed", repaired_url, elapsed_ms, task_id),
        )
        await db.execute(
            "UPDATE projects SET repaired_image_url = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (repaired_url, "repairing", project_id),
        )
        await db.commit()


@router.post("/inpaint", response_model=InpaintResponse)
async def start_inpaint(
    project_id: int,
    req: InpaintRequest = InpaintRequest(),
    db: aiosqlite.Connection = Depends(get_db),
):
    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")

    if not row["original_image_url"] or not row["mask_image_url"]:
        raise HTTPException(status_code=400, detail="Project must have both original and mask images")

    task_id = uuid.uuid4().hex[:16]

    await db.execute(
        "INSERT INTO inpaint_tasks (task_id, project_id, model, dilate_radius, inpaint_strength, status) VALUES (?, ?, ?, ?, ?, ?)",
        (task_id, project_id, req.model, req.dilateRadius, req.inpaintStrength, "processing"),
    )
    await db.commit()

    _inpaint_tasks[task_id] = {
        "taskId": task_id,
        "progress": 0.0,
        "stage": "queued",
        "message": "任务已加入队列",
        "status": "processing",
        "repairedImageUrl": None,
        "processingTimeMs": None,
    }

    asyncio.create_task(
        _run_inpaint(task_id, project_id, row["original_image_url"], row["mask_image_url"], req)
    )

    return InpaintResponse(taskId=task_id, status="processing")


@router.get("/tasks/{task_id}/stream")
async def stream_inpaint_progress(task_id: str):
    async def event_generator():
        while True:
            task = _inpaint_tasks.get(task_id)
            if not task:
                yield f"data: {{\"error\": \"Task not found\"}}\n\n"
                break

            event = TaskProgressEvent(
                taskId=task_id,
                progress=task["progress"],
                stage=task["stage"],
                message=task["message"],
            )
            yield f"data: {event.model_dump_json()}\n\n"

            if task["status"] == "completed":
                yield f"data: {{\"taskId\": \"{task_id}\", \"status\": \"completed\", \"repairedImageUrl\": \"{task['repairedImageUrl']}\", \"processingTimeMs\": {task['processingTimeMs']}}}\n\n"
                break

            await asyncio.sleep(0.3)

    return StreamingResponse(event_generator(), media_type="text/event-stream")
