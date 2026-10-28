from __future__ import annotations
import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, ConfigDict


class BookCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    name_tg: str
    name_ru: str
    parent_id: Optional[Union[uuid.UUID, str]] = None


class BookResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Union[uuid.UUID, str]
    title: str
    author: Optional[str] = None
    isbn: Optional[str] = None
    category_id: Optional[Union[uuid.UUID, str]] = None
    description: Optional[str] = None
    publish_year: Optional[int] = None
    language: str
    cover_url: Optional[str] = None
    file_url: Optional[str] = None
    download_count: int
    chunks_count: int
    source_name: Optional[str] = None
    source_url: Optional[str] = None
    subject: Optional[str] = None
    created_at: datetime


class BookCreate(BaseModel):
    title: str
    author: Optional[str] = None
    isbn: Optional[str] = None
    category_id: Optional[Union[uuid.UUID, str]] = None
    description: Optional[str] = None
    publish_year: Optional[int] = None
    language: str = "tg"
    file_url: Optional[str] = None
    cover_url: Optional[str] = None
    source_name: Optional[str] = None
    source_url: Optional[str] = None
    subject: Optional[str] = None


class CitationItem(BaseModel):
    book_id: Union[uuid.UUID, str]
    book_title: str
    book_author: Optional[str] = None
    chapter_title: Optional[str] = None
    page_number: Optional[int] = None
    chunk_index: int
    source_name: Optional[str] = None
    source_url: Optional[str] = None
    file_url: Optional[str] = None
    excerpt: str


class ChatHistoryMessage(BaseModel):
    role: str  # user, assistant, system
    content: str


class LibraryChatRequest(BaseModel):
    question: str
    book_ids: Optional[List[Union[uuid.UUID, str]]] = None
    history: Optional[List[ChatHistoryMessage]] = None
    filter_language: Optional[str] = None


class LibraryChatResponse(BaseModel):
    answer: str
    citations: List[CitationItem]
    search_mode: str  # hybrid, vector, keyword


class LibraryEvalQuery(BaseModel):
    query: str
    language: str = "tg"  # "tg" or "ru"
    expected_book_id: str
    expected_chunk_index: int


class LibraryEvalQueryResult(BaseModel):
    query: str
    language: str
    expected: str
    search_mode: str
    rank_semantic: int
    rank_keyword: int
    rank_fused: int
    semantic_pool_size: int
    keyword_pool_size: int


class LibraryEvalRequest(BaseModel):
    queries: List[LibraryEvalQuery]


class LibraryEvalResponse(BaseModel):
    results: List[LibraryEvalQueryResult]

