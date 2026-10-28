import base64
import re
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID, uuid4
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.exceptions import NotFoundException, BadRequestError, ConflictException
from app.student_intake.models import StudentIntakeRequest, StudentDocument
from app.student_intake.schemas import (
    IntakeCreateRequest,
    IntakeCreateResponse,
    IntakePublicContextResponse,
    IntakeSubmitRequest,
    IntakeUploadRequest,
)
from app.registrar.models import Student
from app.academic.models import Group, Faculty

DOC_TYPES = [
    "passport",
    "certificate",
    "photo",
    "residence_certificate",
    "graduation_certificate",
    "health_form38",
]
MAX_BYTES = 8 * 1024 * 1024  # 8MB


class StudentIntakeService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_intake(
        self,
        caller_id: UUID,
        data: IntakeCreateRequest,
    ) -> IntakeCreateResponse:
        prefix = f"S{data.admission_year}"

        # Count existing students and intake requests for this admission year
        stmt_st = select(func.count(Student.id)).where(Student.student_id_number.like(f"{prefix}%"))
        res_st = await self.session.execute(stmt_st)
        count_st = res_st.scalar() or 0

        stmt_in = select(func.count(StudentIntakeRequest.id)).where(StudentIntakeRequest.student_id_number.like(f"{prefix}%"))
        res_in = await self.session.execute(stmt_in)
        count_in = res_in.scalar() or 0

        seq = count_st + count_in + 1
        student_id_number = f"{prefix}{str(seq).zfill(4)}"

        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(days=7)

        intake = StudentIntakeRequest(
            token=uuid4(),
            status="pending",
            student_id_number=student_id_number,
            group_id=data.group_id,
            faculty_id=data.faculty_id,
            department_id=data.department_id,
            course=data.course,
            study_form=data.study_form,
            funding_type=data.funding_type,
            admission_year=data.admission_year,
            education_level=data.education_level,
            specialty=data.specialty,
            created_by=caller_id,
            created_at=now,
            expires_at=expires_at,
        )
        self.session.add(intake)
        await self.session.commit()
        await self.session.refresh(intake)

        return IntakeCreateResponse(
            id=str(intake.id),
            token=str(intake.token),
            student_id_number=intake.student_id_number,
        )

    async def get_intake_context(self, token: UUID) -> IntakePublicContextResponse:
        stmt = (
            select(
                StudentIntakeRequest,
                Group.name.label("group_name"),
                Faculty.name_tg.label("faculty_name"),
            )
            .outerjoin(Group, StudentIntakeRequest.group_id == Group.id)
            .outerjoin(Faculty, StudentIntakeRequest.faculty_id == Faculty.id)
            .where(StudentIntakeRequest.token == token)
        )
        res = await self.session.execute(stmt)
        row = res.first()
        if not row:
            raise NotFoundException("Дархост ёфт нашуд")

        intake, group_name, faculty_name = row[0], row[1], row[2]
        now = datetime.now(timezone.utc)

        if intake.status != "pending":
            raise ConflictException("Ин пайванд аллакай истифода шудааст")
        if intake.expires_at and intake.expires_at < now:
            raise BadRequestError("Мӯҳлати ин пайванд гузаштааст")

        return IntakePublicContextResponse(
            student_id_number=intake.student_id_number,
            admission_year=intake.admission_year,
            course=intake.course,
            specialty=intake.specialty,
            group_name=group_name,
            faculty_name=faculty_name,
        )

    async def submit_intake(self, data: IntakeSubmitRequest) -> dict:
        stmt = select(StudentIntakeRequest).where(StudentIntakeRequest.token == data.token)
        res = await self.session.execute(stmt)
        intake = res.scalar_one_or_none()
        if not intake:
            raise NotFoundException("Дархост ёфт нашуд")

        now = datetime.now(timezone.utc)
        if intake.status != "pending":
            raise ConflictException("Ин пайванд аллакай истифода шудааст")
        if intake.expires_at and intake.expires_at < now:
            raise BadRequestError("Мӯҳлати ин пайванд гузаштааст")

        # Update submitted fields
        intake.status = "submitted"
        intake.submitted_at = now
        intake.first_name = data.first_name
        intake.last_name = data.last_name
        intake.middle_name = data.middle_name
        intake.email = data.email
        intake.phone = data.phone
        intake.birth_date = data.birth_date
        intake.passport_number = data.passport_number
        intake.address = data.address
        intake.citizenship = data.citizenship or "TJ"
        intake.pin = data.pin
        intake.gender = data.gender
        intake.graduation_year = data.graduation_year
        intake.social_category = data.social_category or "none"

        intake.previous_institution_name = data.previous_institution_name
        intake.previous_institution_type = data.previous_institution_type
        intake.previous_graduation_year = data.previous_graduation_year
        intake.previous_education_level = data.previous_education_level
        intake.certificate_number = data.certificate_number

        intake.residence_country = data.residence_country or "TJ"
        intake.residence_region = data.residence_region
        intake.residence_district = data.residence_district
        intake.residence_city_village = data.residence_city_village

        intake.father_full_name = data.father_full_name
        intake.father_phone = data.father_phone
        intake.father_occupation = data.father_occupation
        intake.father_workplace = data.father_workplace
        intake.father_status = data.father_status

        intake.mother_full_name = data.mother_full_name
        intake.mother_phone = data.mother_phone
        intake.mother_occupation = data.mother_occupation
        intake.mother_workplace = data.mother_workplace
        intake.mother_status = data.mother_status

        intake.family_size = data.family_size
        intake.birth_order = data.birth_order
        intake.family_status = data.family_status

        await self.session.commit()
        return {"status": "ok", "message": "Маълумоти донишҷӯ бомуваффақият қабул шуд"}

    async def upload_intake_document(self, data: IntakeUploadRequest) -> dict:
        if data.doc_type not in DOC_TYPES:
            raise BadRequestError(f"doc_type нодуруст. Дохил шавандагон: {', '.join(DOC_TYPES)}")

        stmt = select(StudentIntakeRequest).where(StudentIntakeRequest.token == data.token)
        res = await self.session.execute(stmt)
        intake = res.scalar_one_or_none()
        if not intake:
            raise NotFoundException("Дархост ёфт нашуд")

        now = datetime.now(timezone.utc)
        if intake.status not in ("pending", "submitted"):
            raise ConflictException("Ин пайванд дигар барои боргузорӣ фаъол нест")
        if intake.expires_at and intake.expires_at < now:
            raise BadRequestError("Мӯҳлати ин пайванд гузаштааст")

        b64_content = data.file_base64
        if "," in b64_content:
            b64_content = b64_content.split(",", 1)[1]

        try:
            file_bytes = base64.b64decode(b64_content)
        except Exception:
            raise BadRequestError("Файл хонда нашуд (хатогии base64)")

        if len(file_bytes) > MAX_BYTES:
            raise BadRequestError("Файл хеле калон аст (ҳадди аксар 8MB)")

        safe_filename = re.sub(r"[^a-zA-Z0-9._-]", "_", data.filename or "doc")
        storage_path = f"intake/{intake.id}/{data.doc_type}_{int(now.timestamp())}_{safe_filename}"

        # Check existing doc
        stmt_doc = select(StudentDocument).where(
            StudentDocument.intake_request_id == intake.id,
            StudentDocument.doc_type == data.doc_type,
        )
        res_doc = await self.session.execute(stmt_doc)
        doc = res_doc.scalar_one_or_none()

        if doc:
            doc.file_path = storage_path
            doc.original_filename = data.filename
            doc.mime_type = data.mime_type
            doc.uploaded_at = now
            doc.status = "pending"
        else:
            doc = StudentDocument(
                intake_request_id=intake.id,
                doc_type=data.doc_type,
                file_path=storage_path,
                original_filename=data.filename,
                mime_type=data.mime_type,
                status="pending",
                uploaded_at=now,
            )
            self.session.add(doc)

        await self.session.commit()
        return {"status": "ok", "file_path": storage_path, "doc_type": data.doc_type}
