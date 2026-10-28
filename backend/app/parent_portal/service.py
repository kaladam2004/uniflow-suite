from typing import List, Optional
from uuid import UUID
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.exceptions import NotFoundException, ForbiddenException
from app.parent_portal.models import ParentProfile, ParentStudent
from app.parent_portal.schemas import (
    ChildSummaryResponse,
    ChildGradeResponse,
    ChildAttendanceResponse,
    ChildContractResponse,
)
from app.registrar.models import Student
from app.auth.models import Profile
from app.academic.models import Group, Faculty, Subject
from app.ratings.models import FinalResult, NbRecord
from app.contracts.models import StudentContract


class ParentPortalService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def _get_parent_profile_id(self, user_id: UUID) -> UUID:
        stmt = select(ParentProfile.id).where(ParentProfile.user_id == user_id)
        res = await self.session.execute(stmt)
        parent_id = res.scalar_one_or_none()
        if not parent_id:
            raise NotFoundException("Профили волидайн ёфт нашуд")
        return parent_id

    async def _verify_parent_child(self, parent_id: UUID, student_id: UUID):
        stmt = select(ParentStudent.id).where(
            ParentStudent.parent_id == parent_id,
            ParentStudent.student_id == student_id,
        )
        res = await self.session.execute(stmt)
        if not res.scalar_one_or_none():
            raise ForbiddenException("Шумо ба маълумоти ин донишҷӯ дастрасӣ надоред")

    async def get_children(self, user_id: UUID) -> List[ChildSummaryResponse]:
        parent_id = await self._get_parent_profile_id(user_id)

        stmt = (
            select(
                ParentStudent.is_primary,
                Student.id.label("student_id"),
                Student.student_id_number,
                Student.course,
                Student.study_form,
                Student.funding_type,
                Student.status,
                Profile.first_name,
                Profile.last_name,
                Profile.middle_name,
                Group.name.label("group_name"),
                Faculty.name_tg.label("faculty_name"),
            )
            .join(Student, ParentStudent.student_id == Student.id)
            .join(Profile, Student.user_id == Profile.user_id)
            .outerjoin(Group, Student.group_id == Group.id)
            .outerjoin(Faculty, Student.faculty_id == Faculty.id)
            .where(ParentStudent.parent_id == parent_id)
        )
        res = await self.session.execute(stmt)
        rows = res.mappings().all()

        return [
            ChildSummaryResponse(
                student_id=str(row["student_id"]),
                student_id_number=row["student_id_number"],
                first_name=row["first_name"] or "",
                last_name=row["last_name"] or "",
                middle_name=row["middle_name"],
                group_name=row["group_name"],
                faculty_name=row["faculty_name"],
                course=row["course"],
                study_form=row["study_form"],
                funding_type=row["funding_type"],
                status=row["status"],
                is_primary=row["is_primary"],
            )
            for row in rows
        ]

    async def get_child_grades(self, user_id: UUID, student_id: UUID, semester_id: Optional[UUID] = None) -> List[ChildGradeResponse]:
        parent_id = await self._get_parent_profile_id(user_id)
        await self._verify_parent_child(parent_id, student_id)

        stmt = (
            select(
                FinalResult.subject_id,
                Subject.name_tg.label("subject_name"),
                FinalResult.semester_id,
                FinalResult.r1_score,
                FinalResult.r2_score,
                FinalResult.exam_score,
                FinalResult.final_score,
                FinalResult.letter_grade,
                FinalResult.verbal_label,
                FinalResult.is_passed,
            )
            .join(Subject, FinalResult.subject_id == Subject.id)
            .where(FinalResult.student_id == student_id)
        )
        if semester_id:
            stmt = stmt.where(FinalResult.semester_id == semester_id)

        res = await self.session.execute(stmt)
        rows = res.mappings().all()

        return [
            ChildGradeResponse(
                subject_id=str(row["subject_id"]),
                subject_name=row["subject_name"] or "",
                semester_id=str(row["semester_id"]),
                r1_score=float(row["r1_score"]) if row["r1_score"] is not None else None,
                r2_score=float(row["r2_score"]) if row["r2_score"] is not None else None,
                exam_score=float(row["exam_score"]) if row["exam_score"] is not None else None,
                final_score=float(row["final_score"]) if row["final_score"] is not None else None,
                letter_grade=row["letter_grade"],
                verbal_label=row["verbal_label"],
                is_passed=row["is_passed"],
            )
            for row in rows
        ]

    async def get_child_attendance(self, user_id: UUID, student_id: UUID, semester_id: Optional[UUID] = None) -> List[ChildAttendanceResponse]:
        parent_id = await self._get_parent_profile_id(user_id)
        await self._verify_parent_child(parent_id, student_id)

        stmt = (
            select(
                NbRecord.subject_id,
                Subject.name_tg.label("subject_name"),
                NbRecord.total_lessons,
                NbRecord.absence_count,
                NbRecord.attendance_pct,
                NbRecord.is_nb,
            )
            .join(Subject, NbRecord.subject_id == Subject.id)
            .where(NbRecord.student_id == student_id)
        )
        if semester_id:
            stmt = stmt.where(NbRecord.semester_id == semester_id)

        res = await self.session.execute(stmt)
        rows = res.mappings().all()

        return [
            ChildAttendanceResponse(
                subject_id=str(row["subject_id"]),
                subject_name=row["subject_name"] or "",
                total_lessons=row["total_lessons"],
                absence_count=row["absence_count"],
                attendance_pct=float(row["attendance_pct"]),
                is_nb=row["is_nb"],
            )
            for row in rows
        ]

    async def get_child_contracts(self, user_id: UUID, student_id: UUID) -> List[ChildContractResponse]:
        parent_id = await self._get_parent_profile_id(user_id)
        await self._verify_parent_child(parent_id, student_id)

        stmt = select(StudentContract).where(StudentContract.student_id == student_id)
        res = await self.session.execute(stmt)
        contracts = res.scalars().all()

        return [
            ChildContractResponse(
                contract_id=str(c.id),
                contract_number=c.contract_number or "",
                academic_year=str(c.academic_year_id),
                total_amount=float(c.amount or 0.0),
                paid_amount=float(c.paid_amount),
                remaining_balance=float(c.balance_amount),
                status=c.status,
            )
            for c in contracts
        ]
