from typing import Optional, List
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db, get_current_user, CurrentUser, require_roles
from app.academic.schemas import (
    FacultyCreate,
    FacultyResponse,
    DepartmentCreate,
    DepartmentResponse,
    GroupCreate,
    GroupResponse,
    SubjectCreate,
    SubjectResponse,
    CurriculumPlanResponse,
    SyllabusResponse,
)
from app.academic.service import AcademicService

router = APIRouter(prefix="/academic", tags=["Academic Core"])


# Faculties
@router.get("/faculties", response_model=List[FacultyResponse])
async def list_faculties(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AcademicService(db)
    return await service.list_faculties()


@router.post("/faculties", response_model=FacultyResponse, status_code=status.HTTP_201_CREATED)
async def create_faculty(
    data: FacultyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector"])),
):
    service = AcademicService(db)
    return await service.create_faculty(data)


# Departments
@router.get("/departments", response_model=List[DepartmentResponse])
async def list_departments(
    faculty_id: Optional[UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AcademicService(db)
    return await service.list_departments(faculty_id=faculty_id)


# Groups
@router.get("/groups", response_model=List[GroupResponse])
async def list_groups(
    faculty_id: Optional[UUID] = Query(None),
    course: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AcademicService(db)
    return await service.list_groups(faculty_id=faculty_id, course=course, search=search)


@router.get("/groups/{group_id}", response_model=GroupResponse)
async def get_group(
    group_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AcademicService(db)
    return await service.get_group(group_id)


# Subjects
@router.get("/subjects", response_model=List[SubjectResponse])
async def list_subjects(
    department_id: Optional[UUID] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AcademicService(db)
    return await service.list_subjects(department_id=department_id, search=search)


# Curriculum Plans
@router.get("/curriculum-plans", response_model=List[CurriculumPlanResponse])
async def list_curriculum_plans(
    faculty_id: Optional[UUID] = Query(None),
    course: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AcademicService(db)
    return await service.list_curriculum_plans(faculty_id=faculty_id, course=course)


# Syllabi
@router.get("/syllabi/{syllabus_id}", response_model=SyllabusResponse)
async def get_syllabus(
    syllabus_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    service = AcademicService(db)
    return await service.get_syllabus(syllabus_id)
