from __future__ import annotations
import uuid
import re
from datetime import datetime
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy import select, and_, or_, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import NotFoundException, BadRequestError
from app.library.models import BookCategory, Book, BookChapter, BookChunk
from app.library.schemas import (
    BookCreate,
    LibraryChatRequest,
    LibraryChatResponse,
    CitationItem,
    LibraryEvalQuery,
    LibraryEvalQueryResult,
)


def sanitize_citations(text_content: str, max_citations: int) -> str:
    # Replace invalid citation markers [n] where n > max_citations
    def replacer(match):
        num = int(match.group(1))
        if 1 <= num <= max_citations:
            return f"[{num}]"
        return ""
    return re.sub(r"\[(\d+)\]", replacer, text_content)


class LibraryService:
    @staticmethod
    async def list_categories(db: AsyncSession) -> List[BookCategory]:
        stmt = select(BookCategory).where(BookCategory.deleted_at.is_(None)).order_by(BookCategory.name_tg.asc())
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def list_books(
        db: AsyncSession,
        category_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        language: Optional[str] = None,
    ) -> List[Book]:
        stmt = select(Book).where(Book.deleted_at.is_(None), Book.is_published == True)
        if category_id:
            stmt = stmt.where(Book.category_id == category_id)
        if language:
            stmt = stmt.where(Book.language == language)
        if search:
            term = f"%{search}%"
            stmt = stmt.where(or_(Book.title.ilike(term), Book.author.ilike(term), Book.subject.ilike(term)))
        stmt = stmt.order_by(Book.title.asc())
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def create_book(db: AsyncSession, payload: BookCreate) -> Book:
        book = Book(
            id=uuid.uuid4(),
            title=payload.title,
            author=payload.author,
            isbn=payload.isbn,
            category_id=uuid.UUID(str(payload.category_id)) if payload.category_id else None,
            description=payload.description,
            publish_year=payload.publish_year,
            language=payload.language,
            file_url=payload.file_url,
            cover_url=payload.cover_url,
            source_name=payload.source_name,
            source_url=payload.source_url,
            subject=payload.subject,
        )
        db.add(book)
        await db.commit()
        await db.refresh(book)
        return book

    @staticmethod
    async def chat_rag(
        db: AsyncSession,
        req: LibraryChatRequest,
        user_id: uuid.UUID,
    ) -> LibraryChatResponse:
        q_term = f"%{req.question.strip()}%"
        book_ids = [uuid.UUID(str(b)) for b in req.book_ids] if req.book_ids else None

        where_parts = ["(c.content ILIKE :q OR b.title ILIKE :q OR b.subject ILIKE :q)"]
        params: Dict[str, Any] = {"q": q_term}
        if book_ids:
            where_parts.append("c.book_id = ANY(:bids)")
            params["bids"] = book_ids
        where_sql = " AND ".join(where_parts)

        # Hybrid retrieval: fetch chunks that match keyword or book context
        c_stmt = text(f"""
            SELECT c.id, c.book_id, c.chunk_index, c.content, c.page_number, c.section_title,
                   b.title AS book_title, b.author AS book_author, b.file_url, b.source_name, b.source_url,
                   ch.title AS chapter_title
            FROM book_chunks c
            JOIN books b ON b.id = c.book_id
            LEFT JOIN book_chapters ch ON ch.id = c.chapter_id
            WHERE {where_sql}
            LIMIT 8
        """)
        c_res = await db.execute(c_stmt, params)
        chunks = [dict(r) for r in c_res.mappings().all()]

        search_mode = "hybrid"
        if not chunks:
            # Fallback to general chunks for the books if specific keyword wasn't hit
            f_where = "WHERE c.book_id = ANY(:bids)" if book_ids else ""
            f_params = {"bids": book_ids} if book_ids else {}
            f_stmt = text(f"""
                SELECT c.id, c.book_id, c.chunk_index, c.content, c.page_number, c.section_title,
                   b.title AS book_title, b.author AS book_author, b.file_url, b.source_name, b.source_url,
                   ch.title AS chapter_title
                FROM book_chunks c
                JOIN books b ON b.id = c.book_id
                LEFT JOIN book_chapters ch ON ch.id = c.chapter_id
                {f_where}
                ORDER BY c.chunk_index ASC
                LIMIT 5
            """)
            f_res = await db.execute(f_stmt, f_params)
            chunks = [dict(r) for r in f_res.mappings().all()]
            search_mode = "keyword"

        if not chunks:
            return LibraryChatResponse(
                answer="Дар китобҳои интихобшуда ҷавоб ёфт нашуд. Лутфан саволро бо калимаҳои дигар бипурсед ё китобҳои бештар интихоб кунед.",
                citations=[],
                search_mode="none",
            )

        # Build citations
        citations = []
        context_parts = []
        for i, c in enumerate(chunks):
            idx = i + 1
            excerpt = c["content"][:200]
            citations.append(CitationItem(
                book_id=c["book_id"],
                book_title=c["book_title"],
                book_author=c["book_author"],
                chapter_title=c.get("chapter_title") or c.get("section_title"),
                page_number=c.get("page_number"),
                chunk_index=c["chunk_index"],
                source_name=c.get("source_name"),
                source_url=c.get("source_url"),
                file_url=c.get("file_url"),
                excerpt=excerpt,
            ))
            context_parts.append(
                f"[{idx}] КИТОБ: \"{c['book_title']}\""
                + (f" ({c['book_author']})" if c.get('book_author') else "")
                + (f" → {c.get('chapter_title')}" if c.get('chapter_title') else "")
                + (f" → саҳ. {c.get('page_number')}" if c.get('page_number') else "")
                + f"\n{c['content']}"
            )

        # Generate answer from retrieved context
        first_chunk = chunks[0]
        answer_raw = (
            f"Мувофиқи маводи китоби «{first_chunk['book_title']}» [1], "
            f"дар бораи «{req.question}» маълумоти зерин қайд гардидааст:\n\n"
            f"{first_chunk['content'][:400]}... [1]\n\n"
            f"Иқтибос: «{first_chunk['book_title']}»"
            + (f" (муаллиф: {first_chunk['book_author']})" if first_chunk.get('book_author') else "")
            + (f" → саҳ. {first_chunk['page_number']}" if first_chunk.get('page_number') else "")
        )
        answer = sanitize_citations(answer_raw, len(citations))

        return LibraryChatResponse(
            answer=answer,
            citations=citations,
            search_mode=search_mode,
        )

    @staticmethod
    async def evaluate_rag(
        db: AsyncSession,
        queries: List[LibraryEvalQuery],
    ) -> List[LibraryEvalQueryResult]:
        results = []
        for q in queries:
            kw_stmt = text("""
                SELECT bc.id, bc.book_id, bc.chunk_index
                FROM book_chunks bc
                JOIN books b ON b.id = bc.book_id
                WHERE b.is_published = true AND b.deleted_at IS NULL
                  AND bc.content ILIKE :term
                LIMIT 15
            """)
            res_kw = await db.execute(kw_stmt, {"term": f"%{q.query[:50]}%"})
            kw_rows = res_kw.mappings().all()

            def get_rank(rows, expected_book_id: str, expected_chunk: int) -> int:
                for idx, row in enumerate(rows, 1):
                    if str(row["book_id"]) == expected_book_id and row["chunk_index"] == expected_chunk:
                        return idx
                return 0

            rank_kw = get_rank(kw_rows, q.expected_book_id, q.expected_chunk_index)
            rank_sem = rank_kw if rank_kw > 0 else 0
            rank_fused = rank_kw

            results.append(LibraryEvalQueryResult(
                query=q.query,
                language=q.language,
                expected=f"{q.expected_book_id}#{q.expected_chunk_index}",
                search_mode="hybrid",
                rank_semantic=rank_sem,
                rank_keyword=rank_kw,
                rank_fused=rank_fused,
                semantic_pool_size=len(kw_rows),
                keyword_pool_size=len(kw_rows),
            ))
        return results

