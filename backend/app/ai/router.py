from __future__ import annotations
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.ai.service import AIService
from app.core.exceptions import BadRequestError
from app.ai.schemas import (
    AIChatRequest,
    AIChatResponse,
    AIOpsStatusResponse,
    VoiceToTextRequest,
    VoiceToTextResponse,
    VoiceCommandRequest,
    VoiceCommandResponse,
)

router = APIRouter(prefix="/ai", tags=["AI Operations & Chat"])


@router.post("/chat", response_model=AIChatResponse)
async def chat_ai(
    payload: AIChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    res = await AIService.chat(db, payload, current_user.id)
    return res


@router.get("/ops-status", response_model=AIOpsStatusResponse)
async def get_ops_status(
    current_user: AuthUser = Depends(require_roles(["super_admin"])),
):
    res = AIService.get_ops_status()
    return res


@router.post("/voice-to-text", response_model=VoiceToTextResponse)
async def voice_to_text(
    payload: VoiceToTextRequest,
    current_user: AuthUser = Depends(get_current_user),
):
    """
    Ported Supabase Edge Function `voice-to-text`.
    Transcribes audio payload via Gemini multimodal audio transcription.
    """
    import base64
    if not payload.audioBase64:
        raise BadRequestError("Сабти овоз ёфт нашуд.")

    try:
        raw_b64 = payload.audioBase64
        if "," in raw_b64:
            raw_b64 = raw_b64.split(",", 1)[1]
        audio_bytes = base64.b64decode(raw_b64)
    except Exception:
        raise BadRequestError("Файли овозӣ вайрон аст. Лутфан аз нав сабт кунед.")

    return await AIService.transcribe_voice(
        audio_bytes=audio_bytes,
        mime_type=payload.mimeType or "audio/webm",
    )


@router.post("/voice-command", response_model=VoiceCommandResponse)
async def voice_command(
    payload: VoiceCommandRequest,
    current_user: AuthUser = Depends(get_current_user),
):
    """
    Ported Supabase Edge Function `voice-command`.
    Parses spoken command against allowable role-scoped menu routes.
    """
    return await AIService.parse_voice_command(
        command=payload.command,
        routes=payload.routes,
    )

