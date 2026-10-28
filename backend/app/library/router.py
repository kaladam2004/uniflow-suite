from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, require_roles
from app.auth.models import AuthUser
from app.library.service import LibraryService
from app.library.schemas import (
    BookCategoryResponse,
    BookResponse,
    BookCreate,
    LibraryChatRequest,
    LibraryChatResponse,
    LibraryEvalRequest,
    LibraryEvalResponse,
)

router = APIRouter(prefix="/library", tags=["Library & RAG Knowledge"])


@router.get("/categories", response_model=List[BookCategoryResponse])
async def list_categories(
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    cats = await LibraryService.list_categories(db)
    return cats


@router.get("/books", response_model=List[BookResponse])
async def list_books(
    category_id: Optional[uuid.UUID] = Query(None),
    search: Optional[str] = Query(None),
    language: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    books = await LibraryService.list_books(db, category_id=category_id, search=search, language=language)
    return books


@router.post("/books", response_model=BookResponse, status_code=status.HTTP_201_CREATED)
async def create_book(
    payload: BookCreate,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["librarian", "super_admin", "teacher"])),
):
    book = await LibraryService.create_book(db, payload)
    return book


@router.post("/chat", response_model=LibraryChatResponse)
async def chat_rag(
    payload: LibraryChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(get_current_user),
):
    res = await LibraryService.chat_rag(db, payload, current_user.id)
    return res


@router.post("/eval", response_model=LibraryEvalResponse)
async def evaluate_rag(
    payload: LibraryEvalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: AuthUser = Depends(require_roles(["super_admin"])),
):
    """
    Ported Supabase Edge Function `library-eval`.
    Super-admin only: Evaluates RAG retrieval quality against ground truth query-chunk pairs.
    """
    results = await LibraryService.evaluate_rag(db, payload.queries)
    return LibraryEvalResponse(results=results)

