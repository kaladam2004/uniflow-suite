import random
from typing import Optional, List
from uuid import UUID, uuid4
from datetime import datetime

from sqlalchemy import select, update, or_, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    AuthorizationError,
    BadRequestError,
    ConflictException,
    NotFoundException,
)
from app.core.security import hash_password
from app.core.pagination import paginate_query, PaginatedResponse
from app.auth.models import AuthUser, Profile, UserRole
from app.registrar.models import Student, ArchiveRecord, StudentIntakeRequest
from app.registrar.schemas import (
    CreateStudentRequest,
    CreatedStudentResponse,
    StudentResponse,
    UpdateStudentStatusRequest,
    ArchiveRecordResponse,
    IntakeRequestReview,
    IntakeRequestResponse,
)


def generate_temp_password() -> str:
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"
    p = "".join(random.choice(chars) for _ in range(8))
    return p + "!1"


class RegistrarService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_student(
        self,
        caller_id: UUID,
        caller_roles: List[str],
        data: CreateStudentRequest,
    ) -> CreatedStudentResponse:
        allowed = any(r in ["super_admin", "rector", "registrar", "dean"] for r in caller_roles)
        if not allowed:
            raise AuthorizationError("Шумо ҳуқуқи илова кардани донишҷӯро надоред")

        # Check existing student_id_number or email
        existing_stud = await self.session.execute(
            select(Student).where(Student.student_id_number == data.student_id_number)
        )
        if existing_stud.scalar_one_or_none():
            raise ConflictException(f"Донишҷӯ бо рақами '{data.student_id_number}' аллакай мавҷуд аст")

        existing_user = await self.session.execute(
            select(AuthUser).where(AuthUser.email == data.email)
        )
        if existing_user.scalar_one_or_none():
            raise ConflictException(f"Почтаи электронии '{data.email}' аллакай сабт шудааст")

        temp_password = generate_temp_password()
        encrypted_pw = hash_password(temp_password)
        new_user_id = uuid4()
        new_student_id = uuid4()

        # 1. Insert auth.users
        await self.session.execute(
            text(
                """
                INSERT INTO auth.users (
                    id, aud, role, email, encrypted_password, email_confirmed_at,
                    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
                ) VALUES (
                    :id, 'authenticated', 'authenticated', :email, :password, now(),
                    '{"provider":"email","providers":["email"]}'::jsonb,
                    cast(:user_meta as jsonb), now(), now()
                )
                """
            ),
            {
                "id": str(new_user_id),
                "email": data.email,
                "password": encrypted_pw,
                "user_meta": f'{{"first_name": "{data.first_name}", "last_name": "{data.last_name}", "locale": "tg"}}',
            },
        )

        # 2. Upsert profile
        await self.session.execute(
            text(
                """
                INSERT INTO public.profiles (
                    user_id, email, first_name, last_name, middle_name, phone,
                    locale, status, must_change_password, created_at, updated_at
                ) VALUES (
                    :user_id, :email, :first_name, :last_name, :middle_name, :phone,
                    'tg', 'active', true, now(), now()
                )
                ON CONFLICT (user_id) DO UPDATE SET
                    first_name = EXCLUDED.first_name,
                    last_name = EXCLUDED.last_name,
                    middle_name = EXCLUDED.middle_name,
                    phone = EXCLUDED.phone,
                    must_change_password = true,
                    updated_at = now()
                """
            ),
            {
                "user_id": str(new_user_id),
                "email": data.email,
                "first_name": data.first_name,
                "last_name": data.last_name,
                "middle_name": data.middle_name,
                "phone": data.phone,
            },
        )

        # 3. Insert student record
        await self.session.execute(
            text(
                """
                INSERT INTO public.students (
                    id, user_id, student_id_number, group_id, faculty_id, department_id,
                    course, study_form, funding_type, admission_year, status,
                    birth_date, passport_number, address, citizenship, pin, specialty,
                    education_level, gender, social_category, residence_country,
                    residence_region, residence_district, residence_city_village,
                    created_at, updated_at
                ) VALUES (
                    :id, :user_id, :student_id_number, :group_id, :faculty_id, :department_id,
                    :course, CAST(:study_form AS study_form), CAST(:funding_type AS funding_type), :admission_year, 'active',
                    :birth_date, :passport_number, :address, :citizenship, :pin, :specialty,
                    CAST(:education_level AS education_level), :gender, CAST(:social_category AS social_category), :residence_country,
                    :residence_region, :residence_district, :residence_city_village,
                    now(), now()
                )
                """
            ),
            {
                "id": str(new_student_id),
                "user_id": str(new_user_id),
                "student_id_number": data.student_id_number,
                "group_id": str(data.group_id),
                "faculty_id": str(data.faculty_id),
                "department_id": str(data.department_id) if data.department_id else None,
                "course": data.course,
                "study_form": data.study_form,
                "funding_type": data.funding_type,
                "admission_year": data.admission_year,
                "birth_date": data.birth_date,
                "passport_number": data.passport_number,
                "address": data.address,
                "citizenship": data.citizenship,
                "pin": data.pin,
                "specialty": data.specialty,
                "education_level": data.education_level,
                "gender": data.gender,
                "social_category": data.social_category or "none",
                "residence_country": data.residence_country or "TJ",
                "residence_region": data.residence_region,
                "residence_district": data.residence_district,
                "residence_city_village": data.residence_city_village,
            },
        )

        # 4. Insert user_roles
        await self.session.execute(
            text(
                """
                INSERT INTO public.user_roles (
                    user_id, role, faculty_id, group_id, granted_by, granted_at
                ) VALUES (
                    :user_id, CAST('student' AS app_role), :faculty_id, :group_id, :granted_by, now()
                )
                """
            ),
            {
                "user_id": str(new_user_id),
                "faculty_id": str(data.faculty_id),
                "group_id": str(data.group_id),
                "granted_by": str(caller_id),
            },
        )

        await self.session.commit()

        return CreatedStudentResponse(
            user_id=str(new_user_id),
            student_id=str(new_student_id),
            email=data.email,
            temp_password=temp_password,
            message="Донишҷӯ бо муваффақият сабти ном шуд",
        )

    async def list_students(
        self,
        group_id: Optional[UUID] = None,
        faculty_id: Optional[UUID] = None,
        course: Optional[int] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 50,
    ) -> PaginatedResponse[StudentResponse]:
        query = (
            select(Student)
            .options(selectinload(Student.profile))
            .where(Student.deleted_at.is_(None))
            .order_by(Student.student_id_number.asc())
        )

        if group_id:
            query = query.where(Student.group_id == group_id)
        if faculty_id:
            query = query.where(Student.faculty_id == faculty_id)
        if course:
            query = query.where(Student.course == course)
        if status:
            query = query.where(Student.status == status)
        if search:
            query = query.where(
                or_(
                    Student.student_id_number.ilike(f"%{search}%"),
                    Student.specialty.ilike(f"%{search}%"),
                )
            )

        paginated = await paginate_query(self.session, query, page=page, page_size=page_size)

        items = [
            StudentResponse(
                id=str(s.id),
                user_id=str(s.user_id),
                student_id_number=s.student_id_number,
                group_id=str(s.group_id),
                faculty_id=str(s.faculty_id),
                course=s.course,
                study_form=s.study_form,
                funding_type=s.funding_type,
                admission_year=s.admission_year,
                status=s.status,
                gpa=float(s.gpa or 0.0),
                total_credits=float(s.total_credits or 0.0),
                first_name=s.profile.first_name if s.profile else None,
                last_name=s.profile.last_name if s.profile else None,
                middle_name=s.profile.middle_name if s.profile else None,
                email=s.profile.email if s.profile else None,
                phone=s.profile.phone if s.profile else None,
            )
            for s in paginated.items
        ]

        return PaginatedResponse(
            items=items,
            total=paginated.total,
            page=paginated.page,
            page_size=paginated.page_size,
            total_pages=paginated.total_pages,
        )

    async def get_student(self, student_id: UUID) -> StudentResponse:
        stmt = (
            select(Student)
            .options(selectinload(Student.profile))
            .where(Student.id == student_id, Student.deleted_at.is_(None))
        )
        res = await self.session.execute(stmt)
        s = res.scalar_one_or_none()
        if not s:
            raise NotFoundException("Донишҷӯ ёфт нашуд")

        return StudentResponse(
            id=str(s.id),
            user_id=str(s.user_id),
            student_id_number=s.student_id_number,
            group_id=str(s.group_id),
            faculty_id=str(s.faculty_id),
            course=s.course,
            study_form=s.study_form,
            funding_type=s.funding_type,
            admission_year=s.admission_year,
            status=s.status,
            gpa=float(s.gpa or 0.0),
            total_credits=float(s.total_credits or 0.0),
            first_name=s.profile.first_name if s.profile else None,
            last_name=s.profile.last_name if s.profile else None,
            middle_name=s.profile.middle_name if s.profile else None,
            email=s.profile.email if s.profile else None,
            phone=s.profile.phone if s.profile else None,
        )

    async def update_student_status(
        self,
        student_id: UUID,
        caller_id: UUID,
        data: UpdateStudentStatusRequest,
    ) -> StudentResponse:
        s = await self.get_student(student_id)
        # Update student status in DB (triggers auto_archive_on_student_status_change)
        await self.session.execute(
            text(
                """
                UPDATE public.students
                SET status = CAST(:status AS student_status), notes = COALESCE(:notes, notes), updated_at = now()
                WHERE id = :id
                """
            ),
            {"id": str(student_id), "status": data.status, "notes": data.notes},
        )
        await self.session.commit()
        return await self.get_student(student_id)

    async def list_archives(
        self,
        archive_type: Optional[str] = None,
        page: int = 1,
        page_size: int = 50,
    ) -> PaginatedResponse[ArchiveRecordResponse]:
        query = (
            select(ArchiveRecord)
            .options(selectinload(ArchiveRecord.student))
            .order_by(ArchiveRecord.archived_at.desc())
        )
        if archive_type:
            query = query.where(ArchiveRecord.archive_type == archive_type)

        paginated = await paginate_query(self.session, query, page=page, page_size=page_size)

        items = [
            ArchiveRecordResponse(
                id=str(a.id),
                student_id=str(a.student_id),
                archive_type=a.archive_type,
                archive_number=a.archive_number,
                archived_at=a.archived_at,
                notes=a.notes,
                student_id_number=a.student.student_id_number if a.student else None,
            )
            for a in paginated.items
        ]

        return PaginatedResponse(
            items=items,
            total=paginated.total,
            page=paginated.page,
            page_size=paginated.page_size,
            total_pages=paginated.total_pages,
        )

    async def list_intake_requests(
        self,
        faculty_id: Optional[UUID] = None,
        status: Optional[str] = None,
    ) -> List[IntakeRequestResponse]:
        stmt = select(StudentIntakeRequest).order_by(StudentIntakeRequest.created_at.desc())
        if faculty_id:
            stmt = stmt.where(StudentIntakeRequest.faculty_id == faculty_id)
        if status:
            stmt = stmt.where(StudentIntakeRequest.status == status)

        res = await self.session.execute(stmt)
        requests = res.scalars().all()
        return [IntakeRequestResponse.model_validate(r) for r in requests]
