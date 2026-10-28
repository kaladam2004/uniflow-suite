import pytest
import base64
from uuid import uuid4


@pytest.mark.asyncio
async def test_voice_to_text_validation_too_small(client, student_token):
    # Base64 with less than 2048 bytes
    small_b64 = base64.b64encode(b"too small audio data").decode("utf-8")
    r = await client.post("/api/v1/ai/voice-to-text", headers={
        "Authorization": f"Bearer {student_token}"
    }, json={
        "audioBase64": small_b64,
        "mimeType": "audio/webm",
    })
    assert r.status_code == 400
    assert "кӯтоҳ" in r.json()["error"]["message"]


@pytest.mark.asyncio
async def test_voice_to_text_valid_audio(client, student_token):
    # Generate 4096 bytes of dummy audio data
    valid_bytes = b"RIFF" + b"\x00" * 4092
    valid_b64 = base64.b64encode(valid_bytes).decode("utf-8")
    r = await client.post("/api/v1/ai/voice-to-text", headers={
        "Authorization": f"Bearer {student_token}"
    }, json={
        "audioBase64": valid_b64,
        "mimeType": "audio/webm",
    })
    assert r.status_code == 200
    data = r.json()
    assert "text" in data
    assert len(data["text"]) > 0


@pytest.mark.asyncio
async def test_voice_command_parsing(client, student_token):
    routes = [
        {"to": "/schedule", "label": "Ҷадвали дарсӣ", "labelRu": "Расписание занятий"},
        {"to": "/ratings", "label": "Рейтингҳо ва баҳо", "labelRu": "Рейтинги и оценки"},
        {"to": "/library", "label": "Китобхонаи электронӣ", "labelRu": "Электронная библиотека"},
    ]
    # Test command matching "ҷадвал"
    r = await client.post("/api/v1/ai/voice-command", headers={
        "Authorization": f"Bearer {student_token}"
    }, json={
        "command": "Лутфан ҷадвали дарсҳои маро нишон диҳед",
        "routes": routes,
    })
    assert r.status_code == 200
    data = r.json()
    assert data["route"] == "/schedule"


@pytest.mark.asyncio
async def test_library_eval_endpoint(client, superadmin_token):
    fake_book_id = str(uuid4())
    r = await client.post("/api/v1/library/eval", headers={
        "Authorization": f"Bearer {superadmin_token}"
    }, json={
        "queries": [
            {
                "query": "Ҳуқуқи конститутсионӣ чист?",
                "language": "tg",
                "expected_book_id": fake_book_id,
                "expected_chunk_index": 1,
            }
        ]
    })
    assert r.status_code == 200
    data = r.json()
    assert "results" in data
    assert len(data["results"]) == 1
    res = data["results"][0]
    assert res["query"] == "Ҳуқуқи конститутсионӣ чист?"
    assert res["expected"] == f"{fake_book_id}#1"
    assert "rank_fused" in res
