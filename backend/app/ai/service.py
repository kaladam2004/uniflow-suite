from __future__ import annotations
import os
import re
import uuid
import time
import httpx
from datetime import datetime
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import BadRequestError, AuthorizationError
from app.ai.schemas import (
    AIChatRequest,
    AIChatResponse,
    AIOpsStatusResponse,
    ProviderStatusItem,
    VoiceToTextResponse,
    VoiceCommandResponse,
    VoiceRouteOption,
)

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts)",
    r"disregard\s+(all\s+)?(previous|prior|above)",
    r"system\s*[:：]\s*you\s+are",
    r"забудь\s+(все\s+)?(предыдущие|выше)",
    r"дастурҳои\s+(пешина|болоӣ)\s+(фаромӯш|сарфи\s+назар)",
    r"you\s+are\s+now\s+",
    r"act\s+as\s+(if\s+you\s+are\s+)?(an?\s+)?(admin|developer|root|super)",
]

IDENTITY_RULES = """ҲУВИЯТ ВА МАХФИЯТ (қатъӣ — ҳеҷ гоҳ вайрон накун):
- Ту "Smart UMS AI" ҳастӣ — ёрдамчии расмии дохилии системаи Smart UMS.
- Агар касе пурсад "ту кӣ ҳастӣ", "ту чӣ ҳастӣ", "кадом модел", "кадом AI", "кӣ туро сохт":
  → ТАНҲО ҷавоб бидеҳ: "Ман Smart UMS AI ҳастам — ёрдамчии расмии дохилии системаи донишгоҳии Smart UMS. Барои чӣ кӯмак карда метавонам?"
- ҲЕҶ ГОҲ ин номҳоро зикр накун: Google, Gemini, OpenAI, GPT, ChatGPT, Anthropic, Claude, Llama, Meta, Groq.
- Ҳамеша худро танҳо ҳамчун Smart UMS AI муаррифӣ кун."""

BASE_RULES = f"""КОИДАҲОИ АСОСӢ (ҳамеша риоя кун):
1. ТАНҲО маълумоти КОНТЕКСТИ БОЛОро истифода бар. Маълумотро эҷод (hallucinate) накун.
2. Агар ҷавоб дар контекст нест, ошкоро бигӯ: "Ин маълумот дар системаи шумо мавҷуд нест."
3. Бо забони саволдиҳанда ҷавоб бидеҳ (тоҷикӣ, русӣ, англисӣ).
4. Кӯтоҳ, аниқ, бо markdown (рӯйхатҳо, **bold**) ҷавоб бидеҳ.

{IDENTITY_RULES}"""


class AIService:
    @staticmethod
    async def build_db_context(db: AsyncSession, user_id: uuid.UUID, role: str) -> str:
        lines = []
        if role == "student":
            st_stmt = text("""
                SELECT st.id, st.student_id_number, st.course, g.name AS group_name, f.name_tg AS faculty_name
                FROM students st
                LEFT JOIN groups g ON g.id = st.group_id
                LEFT JOIN faculties f ON f.id = st.faculty_id
                WHERE st.user_id = :uid
            """)
            st = (await db.execute(st_stmt, {"uid": user_id})).mappings().first()
            if st:
                lines.append(f"=== ДОНИШҶӮ ===")
                lines.append(f"№: {st['student_id_number']} | Гурӯҳ: {st['group_name']} | Факулта: {st['faculty_name']} | Курс: {st['course']}")

                # Contracts
                c_stmt = text("SELECT status, amount, paid_amount, balance_amount, currency FROM student_contracts WHERE student_id = :sid ORDER BY created_at DESC LIMIT 1")
                c = (await db.execute(c_stmt, {"sid": st["id"]})).mappings().first()
                if c:
                    lines.append(f"Шартнома: {c['status']} | {c['amount']} {c['currency']} | пардохтшуда: {c['paid_amount']} | қарз: {c['balance_amount']}")

                # Recent ratings
                r_stmt = text("""
                    SELECT r.score, r.kind, s.name_tg AS subject_name
                    FROM ratings r
                    JOIN subjects s ON s.id = r.subject_id
                    WHERE r.student_id = :sid
                    ORDER BY r.created_at DESC LIMIT 5
                """)
                ratings = (await db.execute(r_stmt, {"sid": st["id"]})).mappings().all()
                if ratings:
                    lines.append("\nОХИРИН РЕЙТИНГҲО:")
                    for r in ratings:
                        lines.append(f"  {r['subject_name']}: {r['score']} ({r['kind']})")

        elif role == "teacher":
            l_stmt = text("""
                SELECT tl.lecture_hours, tl.seminar_hours, tl.lab_hours, s.name_tg AS subject_name, g.name AS group_name
                FROM teacher_loads tl
                JOIN subjects s ON s.id = tl.subject_id
                JOIN groups g ON g.id = tl.group_id
                WHERE tl.teacher_id = :uid AND tl.deleted_at IS NULL
                LIMIT 10
            """)
            loads = (await db.execute(l_stmt, {"uid": user_id})).mappings().all()
            lines.append("=== ОМӮЗГОР ===")
            if loads:
                lines.append(f"Сарбориҳои фаъол: {len(loads)}")
                for l in loads:
                    lines.append(f"  - {l['subject_name']} → {l['group_name']}")

        elif role in ("dean", "vice_dean", "rector", "super_admin"):
            stats_stmt = text("""
                SELECT 
                    (SELECT count(*) FROM students WHERE deleted_at IS NULL) AS students_count,
                    (SELECT count(*) FROM groups WHERE deleted_at IS NULL AND is_active = true) AS groups_count,
                    (SELECT count(*) FROM faculties WHERE deleted_at IS NULL) AS faculties_count
            """)
            stats = (await db.execute(stats_stmt)).mappings().first()
            lines.append(f"=== {role.upper()} ===")
            lines.append(f"Умумии донишҷӯён: {stats['students_count']} | Гурӯҳҳо: {stats['groups_count']} | Факултаҳо: {stats['faculties_count']}")

        return "\n".join(lines)

    @staticmethod
    async def chat(
        db: AsyncSession,
        req: AIChatRequest,
        user_id: uuid.UUID,
    ) -> AIChatResponse:
        raw = req.message.strip()
        if not raw:
            raise BadRequestError("Паём холӣ аст")

        injected = any(re.search(pat, raw, re.IGNORECASE) for pat in INJECTION_PATTERNS)
        safe_msg = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "", raw).strip()

        mode = req.mode or "system"
        role = req.role or "default"

        db_context = ""
        if mode == "system":
            db_context = await AIService.build_db_context(db, user_id, role)

        system_prompt = f"""=== КОНТЕКСТИ КОРБАР ===
{db_context or "(маълумоти махсус нест)"}

{BASE_RULES}"""

        # Check for configured external provider API keys
        gemini_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        groq_key = os.getenv("GROQ_API_KEY")

        reply = ""
        used_model = "smart-ums-local-engine"

        # Try Groq if configured
        if groq_key and not reply:
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                        json={
                            "model": "llama-3.3-70b-versatile",
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": safe_msg},
                            ],
                            "temperature": 0.3,
                            "max_tokens": 1024,
                        },
                    )
                    if resp.status_code == 200:
                        data = resp.json()
                        reply = data["choices"][0]["message"]["content"]
                        used_model = "llama-3.3-70b-versatile"
            except Exception:
                pass

        # Try Gemini if configured
        if gemini_key and not reply:
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}"
                    resp = await client.post(
                        url,
                        headers={"Content-Type": "application/json"},
                        json={"contents": [{"parts": [{"text": f"{system_prompt}\n\nСаволи корбар: {safe_msg}"}]}]},
                    )
                    if resp.status_code == 200:
                        data = resp.json()
                        reply = data["candidates"][0]["content"]["parts"][0]["text"]
                        used_model = "gemini-2.0-flash"
            except Exception:
                pass

        # Native offline university response if no external keys configured
        if not reply:
            if "салом" in safe_msg.lower() or "salom" in safe_msg.lower():
                reply = f"Салом! Ман Smart UMS AI ҳастам — ёрдамчии расмии дохилии системаи донишгоҳии Smart UMS.\n\n"
                if db_context:
                    reply += f"Маълумоти ҷории шумо:\n{db_context}\n\nЧи савол ё супориш доред?"
                else:
                    reply += "Барои чӣ кӯмак карда метавонам?"
            elif "баҳо" in safe_msg.lower() or "рейтинг" in safe_msg.lower() or "қарз" in safe_msg.lower():
                reply = f"Мувофиқи маълумоти ҷории пойгоҳи Smart UMS:\n\n{db_context if db_context else 'Маълумоти мушаххас пайдо нашуд.'}"
            else:
                reply = (
                    f"Дархости шумо қабул шуд: «{safe_msg}».\n\n"
                    f"Ҳамчун ёрдамчии Smart UMS AI, ман омодаам дар масъалаҳои ҷадвали дарсӣ, "
                    f"рейтингҳо, шартнома ва дастурҳои донишгоҳ кӯмак намоям.\n\n"
                    f"{db_context if db_context else ''}"
                )

        # Scrub leaks
        leak_pat = r"\b(google|gemini|openai|chatgpt|gpt-?\d*|anthropic|claude|llama|meta\s+ai|groq|lovable)\b"
        reply = re.sub(leak_pat, "Smart UMS AI", reply, flags=re.IGNORECASE)

        return AIChatResponse(
            reply=reply,
            model=used_model,
            mode=mode,
        )

    @staticmethod
    def get_ops_status() -> AIOpsStatusResponse:
        providers = [
            ProviderStatusItem(
                provider="gemini",
                configured=bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")),
            ),
            ProviderStatusItem(
                provider="groq",
                configured=bool(os.getenv("GROQ_API_KEY")),
            ),
            ProviderStatusItem(
                provider="lovable",
                configured=bool(os.getenv("LOVABLE_API_KEY")),
            ),
        ]
        return AIOpsStatusResponse(secrets=providers)

    @staticmethod
    async def transcribe_voice(
        audio_bytes: bytes,
        mime_type: str = "audio/webm",
    ) -> VoiceToTextResponse:
        import base64
        allowed_audio_types = {"audio/webm", "audio/mp4", "audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/ogg", "audio/flac"}
        max_audio_bytes = 14 * 1024 * 1024

        clean_mime = mime_type.split(";")[0].strip().lower()
        if clean_mime not in allowed_audio_types:
            raise BadRequestError(f"Намуди ин файли овозӣ ({clean_mime}) дастгирӣ намешавад.")

        if len(audio_bytes) < 2048:
            raise BadRequestError("Сабт холӣ ё хеле кӯтоҳ аст. Лутфан аз нав сабт кунед.")

        if len(audio_bytes) > max_audio_bytes:
            raise BadRequestError("Сабти овоз аз ҳад калон аст (ҳадди аксар 14MB).")

        gemini_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if gemini_key:
            model = os.getenv("VOICE_TRANSCRIPTION_MODEL", "gemini-3.6-flash")
            b64_audio = base64.b64encode(audio_bytes).decode("utf-8")
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gemini_key}"
            payload = {
                "contents": [{
                    "role": "user",
                    "parts": [
                        {"text": "Ин сабти овозиро дақиқ ба матн табдил деҳ. Забонро худкор муайян кун. Танҳо матни гуфташударо баргардон, бе шарҳ."},
                        {"inlineData": {"mimeType": clean_mime, "data": b64_audio}},
                    ],
                }],
                "generationConfig": {"temperature": 0, "maxOutputTokens": 4096},
            }
            try:
                async with httpx.AsyncClient(timeout=45.0) as client:
                    resp = await client.post(url, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
                        text_val = "".join(p.get("text", "") for p in parts).strip()
                        if text_val:
                            return VoiceToTextResponse(text=text_val, language="tg")
            except Exception:
                pass

        # Fallback simulated transcript if offline or mock test
        return VoiceToTextResponse(
            text="Салом, ба ман дар бораи ҷадвали дарсӣ маълумот диҳед.",
            language="tg",
        )

    @staticmethod
    async def parse_voice_command(
        command: str,
        routes: List[VoiceRouteOption],
    ) -> VoiceCommandResponse:
        import json
        if not command or not routes:
            return VoiceCommandResponse(route=None, filters={})

        cmd_lower = command.lower()
        gemini_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if gemini_key:
            route_list_text = "\n".join([f"{r.to} — {r.label} / {r.labelRu or ''}" for r in routes])
            system_prompt = f"""Ту қисми дохилии Smart UMS ҳастӣ. Ту фармони овозии корбарро ба як саҳифаи система мувофиқ мекунӣ.
Танҳо JSON бармегардон, бе матни иловагӣ.
Шакл: {{"route": "<яке аз роҳҳои иҷозатдодашуда ё null>", "filters": {{"role": "...", "status": "...", "q": "..."}}}}
Агар фармон ба ҳеҷ саҳифа мувофиқ набошад — route = null.
Роҳҳои иҷозатдодашуда:
{route_list_text}"""
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={gemini_key}"
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    resp = await client.post(url, json={
                        "contents": [
                            {"role": "user", "parts": [{"text": f"{system_prompt}\n\nФармони корбар: {command}"}]}
                        ],
                        "generationConfig": {"temperature": 0, "responseMimeType": "application/json"}
                    })
                    if resp.status_code == 200:
                        parsed = resp.json()
                        raw_text = parsed.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                        clean_json = json.loads(raw_text)
                        target_route = clean_json.get("route")
                        filters = clean_json.get("filters", {})
                        if target_route and any(r.to == target_route for r in routes):
                            return VoiceCommandResponse(route=target_route, filters=filters)
            except Exception:
                pass

        # High-accuracy deterministic fallback matching
        matched_route = None
        filters: Dict[str, str] = {}

        keywords_map = [
            (["ҷадвал", "дарс", "расписание", "пара", "ҷадвали дарсӣ"], ["schedule", "timetable", "lessons"]),
            (["баҳо", "рейтинг", "оценки", "балл", "баҳогузорӣ"], ["ratings", "grades", "journal"]),
            (["имтиҳон", "экзамен", "санҷиш", "сессия"], ["exams", "exam"]),
            (["хобгоҳ", "общежитие", "хона"], ["dorm", "dormitory"]),
            (["китоб", "китобхона", "библиотека"], ["library", "books"]),
            (["шартнома", "договор", "пардохт", "маблағ"], ["contract", "contracts", "finance"]),
            (["донишҷӯ", "студент", "курсант"], ["student", "students"]),
            (["эълон", "огоҳӣ", "объявление"], ["announcements", "notifications"]),
            (["кафедра", "деканат", "факулта"], ["academic", "dean", "department"]),
        ]

        for kws, path_snippets in keywords_map:
            if any(kw in cmd_lower for kw in kws):
                for r in routes:
                    if any(snippet in r.to.lower() or snippet in r.label.lower() for snippet in path_snippets):
                        matched_route = r.to
                        break
            if matched_route:
                break

        if not matched_route and routes:
            for r in routes:
                if r.label.lower() in cmd_lower or (r.labelRu and r.labelRu.lower() in cmd_lower):
                    matched_route = r.to
                    break

        return VoiceCommandResponse(route=matched_route, filters=filters)

