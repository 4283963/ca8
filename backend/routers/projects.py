import json
import os
import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from PIL import Image

import aiosqlite

from database import UPLOADS_DIR, get_db
from models import ExportResponse, ProjectCreate, ProjectResponse

router = APIRouter(prefix="/api/projects", tags=["projects"])


def _row_to_response(row: aiosqlite.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"] or "",
        "originalImageUrl": row["original_image_url"],
        "maskImageUrl": row["mask_image_url"],
        "repairedImageUrl": row["repaired_image_url"],
        "status": row["status"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _generate_thumbnail(src_path: str, size: tuple = (300, 300)) -> str:
    img = Image.open(src_path)
    img.thumbnail(size)
    thumb_filename = f"thumb_{Path(src_path).name}"
    thumb_path = UPLOADS_DIR / thumb_filename
    img.save(str(thumb_path))
    return str(thumb_path)


@router.get("", response_model=list[ProjectResponse])
async def list_projects(db: aiosqlite.Connection = Depends(get_db)):
    cursor = await db.execute("SELECT * FROM projects ORDER BY created_at DESC")
    rows = await cursor.fetchall()
    return [_row_to_response(row) for row in rows]


@router.post("", response_model=ProjectResponse)
async def create_project(
    name: str = Form(...),
    description: str = Form(""),
    file: UploadFile = File(...),
    db: aiosqlite.Connection = Depends(get_db),
):
    ext = Path(file.filename).suffix or ".png"
    file_id = uuid.uuid4().hex[:12]
    filename = f"{file_id}{ext}"
    file_path = UPLOADS_DIR / filename

    content = await file.read()
    with open(str(file_path), "wb") as f:
        f.write(content)

    _generate_thumbnail(str(file_path))

    image_url = f"/uploads/{filename}"
    cursor = await db.execute(
        "INSERT INTO projects (name, description, original_image_url, status) VALUES (?, ?, ?, ?)",
        (name, description, image_url, "uploaded"),
    )
    await db.commit()
    project_id = cursor.lastrowid

    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    return _row_to_response(row)


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(project_id: int, db: aiosqlite.Connection = Depends(get_db)):
    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")
    return _row_to_response(row)


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: int,
    data: ProjectCreate,
    db: aiosqlite.Connection = Depends(get_db),
):
    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")

    await db.execute(
        "UPDATE projects SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (data.name, data.description, project_id),
    )
    await db.commit()

    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    return _row_to_response(row)


@router.delete("/{project_id}")
async def delete_project(project_id: int, db: aiosqlite.Connection = Depends(get_db)):
    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")

    for url_key in ["original_image_url", "mask_image_url", "repaired_image_url"]:
        url = row[url_key]
        if url:
            filename = url.split("/")[-1]
            file_path = UPLOADS_DIR / filename
            if file_path.exists():
                os.remove(str(file_path))
            thumb_path = UPLOADS_DIR / f"thumb_{filename}"
            if thumb_path.exists():
                os.remove(str(thumb_path))

    await db.execute("DELETE FROM projects WHERE id = ?", (project_id,))
    await db.commit()
    return {"detail": "Project deleted"}


@router.post("/{project_id}/mask", response_model=ProjectResponse)
async def upload_mask(
    project_id: int,
    file: UploadFile = File(...),
    db: aiosqlite.Connection = Depends(get_db),
):
    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")

    ext = Path(file.filename).suffix or ".png"
    mask_id = uuid.uuid4().hex[:12]
    filename = f"mask_{mask_id}{ext}"
    file_path = UPLOADS_DIR / filename

    content = await file.read()
    with open(str(file_path), "wb") as f:
        f.write(content)

    mask_url = f"/uploads/{filename}"
    await db.execute(
        "UPDATE projects SET mask_image_url = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        (mask_url, "masking", project_id),
    )
    await db.commit()

    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    return _row_to_response(row)


@router.get("/{project_id}/export", response_model=ExportResponse)
async def export_ocr_results(
    project_id: int,
    format: str = "json",
    db: aiosqlite.Connection = Depends(get_db),
):
    if format not in ("json", "txt", "tei-xml"):
        raise HTTPException(status_code=400, detail="Invalid format. Use json, txt, or tei-xml")

    cursor = await db.execute("SELECT * FROM projects WHERE id = ?", (project_id,))
    row = await cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Project not found")

    cursor = await db.execute("SELECT * FROM ocr_results WHERE project_id = ?", (project_id,))
    ocr_row = await cursor.fetchone()
    if not ocr_row:
        raise HTTPException(status_code=404, detail="No OCR results found for this project")

    ocr_id = ocr_row["id"]
    raw_text = ocr_row["raw_text"] or ""

    cursor = await db.execute("SELECT * FROM ocr_columns WHERE ocr_result_id = ? ORDER BY column_index ASC", (ocr_id,))
    columns = await cursor.fetchall()

    columns_data = []
    for col in columns:
        col_id = col["id"]
        cursor = await db.execute("SELECT * FROM ocr_characters WHERE ocr_column_id = ? ORDER BY id ASC", (col_id,))
        chars = await cursor.fetchall()
        sorted_chars = sorted(
            [{"char": c["char"], "bbox": json.loads(c["bbox"]), "confidence": c["confidence"]} for c in chars],
            key=lambda c: c["bbox"][1]
        )
        columns_data.append({
            "columnIndex": col["column_index"],
            "bbox": json.loads(col["bbox"]),
            "characters": sorted_chars,
        })

    if format == "json":
        content = json.dumps({"projectId": project_id, "columns": columns_data, "rawText": raw_text}, ensure_ascii=False, indent=2)
    elif format == "txt":
        lines = []
        for col in columns_data:
            lines.append("".join(c["char"] for c in col["characters"]))
        content = "\n".join(lines)
    else:
        lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<TEI xmlns="http://www.tei-c.org/ns/1.0">', '<text><body>']
        for col in columns_data:
            col_text = "".join(c["char"] for c in col["characters"])
            lines.append(f'<ab>{col_text}</ab>')
        lines.extend(['</body></text>', '</TEI>'])
        content = "\n".join(lines)

    export_filename = f"export_{project_id}_{uuid.uuid4().hex[:6]}.{format}"
    export_path = UPLOADS_DIR / export_filename
    with open(str(export_path), "w", encoding="utf-8") as f:
        f.write(content)

    return ExportResponse(
        downloadUrl=f"/uploads/{export_filename}",
        format=format,
        filename=export_filename,
    )
