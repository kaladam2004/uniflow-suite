from typing import Optional, List
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, CurrentUser, require_roles
from app.core.pagination import PaginatedResponse
from app.registrar.schemas import (
    CreateStudentRequest,
    CreatedStudentResponse,
    StudentResponse,
    UpdateStudentStatusRequest,
    ArchiveRecordResponse,
    IntakeRequestResponse,
)
from app.registrar.service import RegistrarService

router = APIRouter(prefix="/registrar", tags=["Registrar Core"])


@router.post("/students", response_model=CreatedStudentResponse, status_code=status.HTTP_201_CREATED)
async def create_student(
    data: CreateStudentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Ported Supabase Edge Function `admin-create-student`.
    Creates student auth user, profile, student record, and user role.
    """
    service = RegistrarService(db)
    return await service.create_student(
        caller_id=current_user.id,
        caller_roles=current_user.roles,
        data=data,
    )


@router.get("/students", response_model=PaginatedResponse[StudentResponse])
async def list_students(
    group_id: Optional[UUID] = Query(None),
    faculty_id: Optional[UUID] = Query(None),
    course: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = RegistrarService(db)
    return await service.list_students(
        group_id=group_id,
        faculty_id=faculty_id,
        course=course,
        status=status,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.get("/students/{student_id}", response_model=StudentResponse)
async def get_student(
    student_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = RegistrarService(db)
    return await service.get_student(student_id)


@router.patch("/students/{student_id}/status", response_model=StudentResponse)
async def update_student_status(
    student_id: UUID,
    data: UpdateStudentStatusRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "registrar", "dean"])),
):
    service = RegistrarService(db)
    return await service.update_student_status(
        student_id=student_id,
        caller_id=current_user.id,
        data=data,
    )


@router.get("/archives", response_model=PaginatedResponse[ArchiveRecordResponse])
async def list_archives(
    archive_type: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "registrar", "dean", "vice_dean"])),
):
    service = RegistrarService(db)
    return await service.list_archives(archive_type=archive_type, page=page, page_size=page_size)


@router.get("/intake-requests", response_model=List[IntakeRequestResponse])
async def list_intake_requests(
    faculty_id: Optional[UUID] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "registrar", "dean"])),
):
    service = RegistrarService(db)
    return await service.list_intake_requests(faculty_id=faculty_id, status=status)
