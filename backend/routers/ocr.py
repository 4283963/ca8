import asyncio
import json
import time
import uuid

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
import aiosqlite

from database import get_db
from models import OcrRequest, OcrResponse, TaskProgressEvent
from services.ocr_service import generate_mock_ocr

router = APIRouter(prefix="/api", tags=["ocr"])

_ocr_tasks: dict[str, dict] = {}


async def _run_ocr(task_id: str, project_id: int, req: OcrRequest):
    start_time = time.time()

    progress_stages = [
        (0.0, "preprocessing", "图像预处理中..."),
        (0.25, "layout", "版面分析中..."),
        (0.50, "recognizing", "文字识别中..."),
        (0.75, "postprocessing", "后处理中..."),
    ]

    for progress, stage, message in progress_stages:
        _ocr_tasks[task_id]["progress"] = progress
        _ocr_tasks[task_id]["stage"] = stage
        _ocr_tasks[task_id]["message"] = message
        await asyncio.sleep(0.8)

    result = generate_mock_ocr(task_id)

    elapsed_ms = int((time.time() - start_time) * 1000)
    result.processingTimeMs = elapsed_ms

    _ocr_tasks[task_id]["progress"] = 1.0
    _ocr_tasks[task_id]["stage"] = "completed"
    _ocr_tasks[task_id]["message"] = "识别完成"
    _ocr_tasks[task_id]["status"] = "completed"
    _ocr_tasks[task_id]["result"] = result

    import database as db_mod
    async with aiosqlite.connect(str(db_mod.DB_PATH)) as db:
        cursor = await db.execute(
            "UPDATE ocr_results SET status = ?, raw_text = ?, processing_time_ms = ? WHERE task_id = ?",
            ("completed", result.rawText, elapsed_ms, task_id),
        )
        ocr_result_id = (await db.execute("SELECT id FROM ocr_results WHERE task_id = ?", (task_id,))).fetchone()[0]

        for col in sorted(result.columns, key=lambda c: c.columnIndex):
            await db.execute(
                "INSERT INTO ocr_columns (ocr_result_id, column_index, bbox) VALUES (?, ?, ?)",
                (ocr_result_id, col.columnIndex, json.dumps(col.bbox)),
            )
            col_cursor = await db.execute("SELECT last_insert_rowid()")
            col_id = (await col_cursor.fetchone())[0]

            for char in sorted(col.characters, key=lambda c: c.bbox[1] if len(c.bbox) >= 2 else 0):
                await db.execute(
                    "INSERT INTO ocr_characters (ocr_column_id, char, bbox, confidence) VALUES (?, ?, ?, ?)",
                    (col_id, char.char, json.dumps(char.bbox), char.confidence),
                )

        await db.execute(
            "UPDATE projects SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            ("completed", project_id),
        )
        await db.commit()


@router.post("/ocr", response_model=OcrResponse)
async def start_ocr(
    project_id: int,
    req: OcrRequest = OcrRequest(),
    db: aiosqlite.Connection = Depends(get_db),
):
    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")

    if not row["repaired_image_url"]:
        raise HTTPException(status_code=400, detail="Project must have a repaired image before OCR")

    task_id = uuid.uuid4().hex[:16]

    await db.execute(
        "INSERT INTO ocr_results (task_id, project_id, model, confidence_threshold, layout_analysis, vertical_layout, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (task_id, project_id, req.model, req.confidenceThreshold, int(req.layoutAnalysis), int(req.verticalLayout), "processing"),
    )
    await db.commit()

    _ocr_tasks[task_id] = {
        "taskId": task_id,
        "progress": 0.0,
        "stage": "queued",
        "message": "任务已加入队列",
        "status": "processing",
        "result": None,
    }

    asyncio.create_task(_run_ocr(task_id, project_id, req))

    return OcrResponse(taskId=task_id, status="processing")


@router.get("/tasks/{task_id}/stream")
async def stream_ocr_progress(task_id: str):
    async def event_generator():
        while True:
            task = _ocr_tasks.get(task_id)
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
                result = task["result"]
                yield f"data: {result.model_dump_json()}\n\n"
                break

            await asyncio.sleep(0.3)

    return StreamingResponse(event_generator(), media_type="text/event-stream")
