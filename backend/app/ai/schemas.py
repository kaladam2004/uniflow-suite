from __future__ import annotations
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class ChatHistoryItem(BaseModel):
    role: str
    content: str


class AIChatRequest(BaseModel):
    message: str
    role: Optional[str] = "default"
    mode: Optional[str] = "system"  # "system" or "general"
    history: Optional[List[ChatHistoryItem]] = None


class AIChatResponse(BaseModel):
    reply: str
    model: str
    mode: str


class ProviderStatusItem(BaseModel):
    provider: str
    configured: bool


class AIOpsStatusResponse(BaseModel):
    secrets: List[ProviderStatusItem]
    test: Optional[Dict[str, Any]] = None


class AIOpsTestRequest(BaseModel):
    provider: str


class VoiceToTextRequest(BaseModel):
    audioBase64: Optional[str] = None
    mimeType: Optional[str] = "audio/webm"


class VoiceToTextResponse(BaseModel):
    text: str
    language: Optional[str] = "tg"


class VoiceRouteOption(BaseModel):
    to: str
    label: str
    labelRu: Optional[str] = None


class VoiceCommandRequest(BaseModel):
    command: str
    routes: List[VoiceRouteOption] = []


class VoiceCommandResponse(BaseModel):
    route: Optional[str] = None
    filters: Dict[str, str] = {}

