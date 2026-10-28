from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_db, get_current_user, CurrentUser, require_roles
from app.student_intake.schemas import (
    IntakeCreateRequest,
    IntakeCreateResponse,
    IntakePublicContextResponse,
    IntakeSubmitRequest,
    IntakeUploadRequest,
)
from app.student_intake.service import StudentIntakeService

router = APIRouter(prefix="/student-intake", tags=["Student Intake Portal"])


@router.post("/create", response_model=IntakeCreateResponse, status_code=status.HTTP_201_CREATED)
async def create_intake(
    data: IntakeCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(require_roles(["super_admin", "rector", "registrar", "dean"])),
):
    """
    Ported Supabase Edge Function `student-intake-create`.
    Registrar/Admin creates a one-time QR intake token for a student.
    """
    service = StudentIntakeService(db)
    return await service.create_intake(caller_id=current_user.id, data=data)


@router.get("/context", response_model=IntakePublicContextResponse)
async def get_intake_context(
    token: UUID = Query(..., description="Intake token from QR code"),
    db: AsyncSession = Depends(get_db),
):
    """
    Ported Supabase Edge Function `student-intake-get`.
    Public endpoint: Returns registration context (faculty, group, year) for the student.
    """
    service = StudentIntakeService(db)
    return await service.get_intake_context(token=token)


@router.post("/submit", status_code=status.HTTP_200_OK)
async def submit_intake(
    data: IntakeSubmitRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Ported Supabase Edge Function `student-intake-submit`.
    Public endpoint: Student submits their application data.
    """
    service = StudentIntakeService(db)
    return await service.submit_intake(data=data)


@router.post("/upload-document", status_code=status.HTTP_200_OK)
async def upload_document(
    data: IntakeUploadRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Ported Supabase Edge Function `student-intake-upload-document`.
    Public endpoint: Student uploads admission documentation (passport, certificate, etc.).
    """
    service = StudentIntakeService(db)
    return await service.upload_intake_document(data=data)
