import os
from pathlib import Path

import aiosqlite

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "data" / "app.db"
UPLOADS_DIR = BASE_DIR / "uploads"
DATA_DIR = BASE_DIR / "data"

CREATE_TABLES_SQL = """
CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    original_image_url TEXT,
    mask_image_url TEXT,
    repaired_image_url TEXT,
    status TEXT DEFAULT 'uploaded',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inpaint_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id TEXT UNIQUE NOT NULL,
    project_id INTEGER NOT NULL,
    model TEXT DEFAULT 'lama',
    dilate_radius INTEGER DEFAULT 5,
    inpaint_strength REAL DEFAULT 1.0,
    status TEXT DEFAULT 'pending',
    repaired_image_url TEXT,
    processing_time_ms INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ocr_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id TEXT UNIQUE NOT NULL,
    project_id INTEGER NOT NULL,
    model TEXT DEFAULT 'paddleocr-classical',
    confidence_threshold REAL DEFAULT 0.5,
    layout_analysis INTEGER DEFAULT 1,
    vertical_layout INTEGER DEFAULT 1,
    status TEXT DEFAULT 'pending',
    raw_text TEXT,
    processing_time_ms INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ocr_columns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ocr_result_id INTEGER NOT NULL,
    column_index INTEGER NOT NULL,
    bbox TEXT NOT NULL,
    FOREIGN KEY (ocr_result_id) REFERENCES ocr_results(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ocr_characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ocr_column_id INTEGER NOT NULL,
    char TEXT NOT NULL,
    bbox TEXT NOT NULL,
    confidence REAL NOT NULL,
    FOREIGN KEY (ocr_column_id) REFERENCES ocr_columns(id) ON DELETE CASCADE
);
"""


async def init_db():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    async with aiosqlite.connect(str(DB_PATH)) as db:
        await db.executescript(CREATE_TABLES_SQL)
        await db.commit()


async def get_db():
    db = await aiosqlite.connect(str(DB_PATH))
    db.row_factory = aiosqlite.Row
    try:
        yield db
    finally:
        await db.close()
