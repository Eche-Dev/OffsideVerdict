import uuid
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.config import settings
from app.models.analysis import AIProvider, AnalysisResponse, LeagueProfileId
from app.services.ai_referee import run_referee_analysis
from app.services.media import extract_media_frames, get_ffmpeg_binary
from app.services.rules import load_rules_data

router = APIRouter(prefix="/api", tags=["VAR Analysis"])


@router.get("/health")
def health_check():
    ffmpeg_path = get_ffmpeg_binary()
    return {
        "status": "ok",
        "ffmpeg_available": ffmpeg_path is not None,
        "providers": {
            "gemini_configured": bool(settings.gemini_api_key),
            "gemini_model": settings.gemini_model,
            "openrouter_configured": bool(settings.openrouter_api_key),
            "openrouter_model": settings.openrouter_model,
        },
    }


@router.get("/rules")
def get_rules():
    return load_rules_data()


@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_play(
    file: UploadFile = File(...),
    league_profile: LeagueProfileId = Form("UEFA_FIFA_SAOT"),
    provider: AIProvider = Form("gemini"),
    user_notes: str = Form(""),
):
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="El archivo subido está vacío.")
    if len(raw_bytes) > 60 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="El archivo supera el límite de 60 MB para Fase 1.")

    analysis_id = str(uuid.uuid4())
    try:
        media = extract_media_frames(
            analysis_id=analysis_id,
            raw_bytes=raw_bytes,
            filename=file.filename or "upload.mp4",
            content_type=file.content_type,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    try:
        result = await run_referee_analysis(
            media=media,
            league_profile=league_profile,
            provider=provider,
            user_notes=user_notes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error en el análisis de IA: {exc}") from exc

    return result
