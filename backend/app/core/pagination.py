from typing import Generic, List, TypeVar, Optional
from pydantic import BaseModel, Field
from fastapi import Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

T = TypeVar("T")


class PaginationParams(BaseModel):
    page: int = Field(default=1, ge=1, description="Рақами саҳифа (аз 1 оғоз мешавад)")
    page_size: int = Field(default=20, ge=1, le=100, description="Шумораи сабтҳо дар саҳифа (макс 100)")

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        return self.page_size


def get_pagination_params(
    page: int = Query(default=1, ge=1, description="Рақами саҳифа"),
    page_size: int = Query(default=20, ge=1, le=100, description="Миқдори сабтҳо дар саҳифа"),
) -> PaginationParams:
    return PaginationParams(page=page, page_size=page_size)


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    page_size: int
    total_pages: int

    @classmethod
    def create(cls, items: List[T], total: int, params: PaginationParams) -> "PaginatedResponse[T]":
        total_pages = (total + params.page_size - 1) // params.page_size if total > 0 else 0
        return cls(
            items=items,
            total=total,
            page=params.page,
            page_size=params.page_size,
            total_pages=total_pages,
        )


async def paginate(
    session: AsyncSession,
    query,
    params: PaginationParams,
    count_query=None,
):
    """Executes a paginated query with total count and returns items + count."""
    if count_query is None:
        count_query = select(func.count()).select_from(query.order_by(None).subquery())

    total_res = await session.execute(count_query)
    total = total_res.scalar() or 0

    paginated_query = query.offset(params.offset).limit(params.limit)
    res = await session.execute(paginated_query)
    items = res.scalars().all()

    return items, total


async def paginate_query(
    session: AsyncSession,
    query,
    page: int = 1,
    page_size: int = 20,
):
    params = PaginationParams(page=page, page_size=page_size)
    items, total = await paginate(session, query, params)
    return PaginatedResponse.create(items=items, total=total, params=params)

