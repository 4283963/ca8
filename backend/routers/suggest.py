import asyncio

from fastapi import APIRouter

from models import SuggestRequest, SuggestResponse
from services.llm_service import suggest_candidates

router = APIRouter(prefix="/api", tags=["suggest"])


@router.post("/suggest", response_model=SuggestResponse)
async def suggest_chars(req: SuggestRequest):
    await asyncio.sleep(0.5)

    candidates = suggest_candidates(
        context_before=req.contextBefore,
        context_after=req.contextAfter,
        column_text=req.columnText,
    )

    return SuggestResponse(candidates=candidates)
