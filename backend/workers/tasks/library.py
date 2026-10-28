from __future__ import annotations
import asyncio
import uuid
from typing import Dict, Any, List
from sqlalchemy import text
from workers.celery_app import celery_app
from app.core.db import AsyncSessionLocal


@celery_app.task(name="workers.tasks.library.ingest_and_chunk_book", bind=True)
def ingest_and_chunk_book(self, book_id: str, chunk_size: int = 500) -> Dict[str, Any]:
    async def _run():
        async with AsyncSessionLocal() as db:
            b_id = uuid.UUID(book_id)
            b_stmt = text("SELECT id, title, description, full_text FROM books WHERE id = :bid")
            book = (await db.execute(b_stmt, {"bid": b_id})).mappings().first()
            if not book:
                return {"success": False, "error": "Китоб ёфт нашуд"}

            full_text = book.get("full_text") or book.get("description") or book["title"]
            words = full_text.split()
            chunks = []
            for i in range(0, len(words), chunk_size):
                chunk_text = " ".join(words[i:i + chunk_size])
                chunks.append(chunk_text)

            # Insert chunks into book_chunks
            inserted = 0
            for idx, c_text in enumerate(chunks):
                ins = text("""
                    INSERT INTO book_chunks (id, book_id, chunk_index, content, metadata, created_at)
                    VALUES (:id, :bid, :idx, :content, :meta, now())
                """)
                await db.execute(ins, {
                    "id": uuid.uuid4(),
                    "bid": b_id,
                    "idx": idx,
                    "content": c_text,
                    "meta": {},
                })
                inserted += 1

            up_book = text("UPDATE books SET chunks_count = :cnt, ingestion_status = 'ready', updated_at = now() WHERE id = :bid")
            await db.execute(up_book, {"cnt": inserted, "bid": b_id})
            await db.commit()

            return {"success": True, "book_id": book_id, "chunks_created": inserted}

    return asyncio.run(_run())
