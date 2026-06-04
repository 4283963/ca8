from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class ProjectCreate(BaseModel):
    name: str
    description: str = ""


class ProjectResponse(BaseModel):
    id: int
    name: str
    description: str
    originalImageUrl: Optional[str] = None
    maskImageUrl: Optional[str] = None
    repairedImageUrl: Optional[str] = None
    status: str
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None

    class Config:
        from_attributes = True


class InpaintRequest(BaseModel):
    model: str = "lama"
    dilateRadius: int = 5
    inpaintStrength: float = 1.0


class InpaintResponse(BaseModel):
    taskId: str
    status: str


class InpaintResult(BaseModel):
    taskId: str
    status: str
    repairedImageUrl: Optional[str] = None
    processingTimeMs: Optional[int] = None


class OcrRequest(BaseModel):
    model: str = "paddleocr-classical"
    confidenceThreshold: float = 0.5
    layoutAnalysis: bool = True
    verticalLayout: bool = True


class OcrResponse(BaseModel):
    taskId: str
    status: str


class OcrCharResult(BaseModel):
    char: str
    bbox: list[float]
    confidence: float


class OcrColumnResult(BaseModel):
    columnIndex: int
    bbox: list[float]
    characters: list[OcrCharResult]


class OcrResult(BaseModel):
    taskId: str
    status: str
    columns: list[OcrColumnResult]
    rawText: str
    processingTimeMs: int


class TaskProgressEvent(BaseModel):
    taskId: str
    progress: float
    stage: str
    message: str


class ExportResponse(BaseModel):
    downloadUrl: str
    format: str
    filename: str


class SuggestRequest(BaseModel):
    projectId: int
    columnIndex: int
    charIndex: int
    contextBefore: str = ""
    contextAfter: str = ""
    columnText: str = ""


class SuggestCandidate(BaseModel):
    char: str
    confidence: float
    explanation: str


class SuggestResponse(BaseModel):
    candidates: list[SuggestCandidate]
