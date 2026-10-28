from typing import Optional, List
from uuid import UUID
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundException, ConflictException
from app.core.pagination import paginate_query, PaginatedResponse
from app.academic.models import (
    Faculty,
    Department,
    Group,
    Subject,
    CurriculumPlan,
    CurriculumSubject,
    Syllabus,
    SyllabusTopic,
)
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
    CurriculumSubjectResponse,
    SyllabusResponse,
    SyllabusTopicResponse,
)


class AcademicService:
    def __init__(self, session: AsyncSession):
        self.session = session

    # ── Faculties ──
    async def list_faculties(self) -> List[FacultyResponse]:
        stmt = select(Faculty).where(Faculty.deleted_at.is_(None)).order_by(Faculty.name_tg.asc())
        res = await self.session.execute(stmt)
        faculties = res.scalars().all()
        return [FacultyResponse.model_validate(f) for f in faculties]

    async def create_faculty(self, data: FacultyCreate) -> FacultyResponse:
        stmt = select(Faculty).where(Faculty.code == data.code, Faculty.deleted_at.is_(None))
        if (await self.session.execute(stmt)).scalar_one_or_none():
            raise ConflictException(f"Факулта бо рамзи '{data.code}' аллакай мавҷуд аст")

        faculty = Faculty(**data.model_dump())
        self.session.add(faculty)
        await self.session.commit()
        await self.session.refresh(faculty)
        return FacultyResponse.model_validate(faculty)

    # ── Departments ──
    async def list_departments(self, faculty_id: Optional[UUID] = None) -> List[DepartmentResponse]:
        stmt = select(Department).where(Department.deleted_at.is_(None)).order_by(Department.name_tg.asc())
        if faculty_id:
            stmt = stmt.where(Department.faculty_id == faculty_id)
        res = await self.session.execute(stmt)
        departments = res.scalars().all()
        return [DepartmentResponse.model_validate(d) for d in departments]

    # ── Groups ──
    async def list_groups(
        self,
        faculty_id: Optional[UUID] = None,
        course: Optional[int] = None,
        search: Optional[str] = None,
    ) -> List[GroupResponse]:
        stmt = select(Group).where(Group.deleted_at.is_(None)).order_by(Group.code.asc())
        if faculty_id:
            stmt = stmt.where(Group.faculty_id == faculty_id)
        if course:
            stmt = stmt.where(Group.course == course)
        if search:
            stmt = stmt.where(or_(Group.code.ilike(f"%{search}%"), Group.name.ilike(f"%{search}%")))
        res = await self.session.execute(stmt)
        groups = res.scalars().all()
        return [GroupResponse.model_validate(g) for g in groups]

    async def get_group(self, group_id: UUID) -> GroupResponse:
        stmt = select(Group).where(Group.id == group_id, Group.deleted_at.is_(None))
        res = await self.session.execute(stmt)
        g = res.scalar_one_or_none()
        if not g:
            raise NotFoundException("Гурӯҳ ёфт нашуд")
        return GroupResponse.model_validate(g)

    # ── Subjects ──
    async def list_subjects(
        self,
        department_id: Optional[UUID] = None,
        search: Optional[str] = None,
    ) -> List[SubjectResponse]:
        stmt = select(Subject).where(Subject.deleted_at.is_(None)).order_by(Subject.name_tg.asc())
        if department_id:
            stmt = stmt.where(Subject.department_id == department_id)
        if search:
            stmt = stmt.where(or_(Subject.code.ilike(f"%{search}%"), Subject.name_tg.ilike(f"%{search}%")))
        res = await self.session.execute(stmt)
        subjects = res.scalars().all()
        return [SubjectResponse.model_validate(s) for s in subjects]

    # ── Curriculum Plans ──
    async def list_curriculum_plans(
        self,
        faculty_id: Optional[UUID] = None,
        course: Optional[int] = None,
    ) -> List[CurriculumPlanResponse]:
        stmt = (
            select(CurriculumPlan)
            .options(
                selectinload(CurriculumPlan.subjects).selectinload(CurriculumSubject.subject)
            )
            .where(CurriculumPlan.deleted_at.is_(None))
            .order_by(CurriculumPlan.created_at.desc())
        )
        if faculty_id:
            stmt = stmt.where(CurriculumPlan.faculty_id == faculty_id)
        if course:
            stmt = stmt.where(CurriculumPlan.course == course)
        res = await self.session.execute(stmt)
        plans = res.scalars().all()

        responses = []
        for p in plans:
            subjects_resp = [
                CurriculumSubjectResponse(
                    id=str(cs.id),
                    curriculum_plan_id=str(cs.curriculum_plan_id),
                    subject_id=str(cs.subject_id),
                    subject_name=cs.subject.name_tg if cs.subject else None,
                    subject_code=cs.subject.code if cs.subject else None,
                    semester_number=cs.semester_number,
                    credits=float(cs.credits),
                    lecture_hours=cs.lecture_hours,
                    seminar_hours=cs.seminar_hours,
                    lab_hours=cs.lab_hours,
                    srs_hours=cs.srs_hours,
                    total_hours=cs.total_hours,
                    exam_type=cs.exam_type,
                    is_elective=cs.is_elective,
                )
                for cs in p.subjects
            ]
            responses.append(
                CurriculumPlanResponse(
                    id=str(p.id),
                    faculty_id=str(p.faculty_id),
                    name=p.name,
                    course=p.course,
                    study_form=p.study_form,
                    admission_year=p.admission_year,
                    total_credits=p.total_credits or 0,
                    status=p.status,
                    subjects=subjects_resp,
                )
            )
        return responses

    # ── Syllabi ──
    async def get_syllabus(self, syllabus_id: UUID) -> SyllabusResponse:
        stmt = (
            select(Syllabus)
            .options(selectinload(Syllabus.topics))
            .where(Syllabus.id == syllabus_id, Syllabus.deleted_at.is_(None))
        )
        res = await self.session.execute(stmt)
        s = res.scalar_one_or_none()
        if not s:
            raise NotFoundException("Силлабус ёфт нашуд")

        topics_resp = [
            SyllabusTopicResponse(
                id=str(t.id),
                week_number=t.week_number,
                topic_tg=t.topic_tg,
                topic_ru=t.topic_ru,
                lesson_kind=t.lesson_kind,
                hours=t.hours,
                sort_order=t.sort_order,
            )
            for t in sorted(s.topics, key=lambda x: (x.week_number, x.sort_order))
        ]

        return SyllabusResponse(
            id=str(s.id),
            title=s.title,
            teacher_id=str(s.teacher_id) if s.teacher_id else None,
            subject_id=str(s.subject_id) if s.subject_id else None,
            group_id=str(s.group_id) if s.group_id else None,
            status=s.status,
            objectives=s.objectives,
            description=s.description,
            section_general=s.section_general,
            section_iii_description=s.section_iii_description,
            section_v_content=s.section_v_content,
            section_ix_literature=s.section_ix_literature,
            topics=topics_resp,
        )
