from typing import Optional, List, Tuple
from uuid import UUID, uuid4
from datetime import datetime

from sqlalchemy import select, update, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException, BadRequestError, ConflictException
from app.ratings.models import RatingPeriod, Rating, FinalResult, NbRecord
from app.ratings.schemas import (
    RatingPeriodResponse,
    RatingRecordCreate,
    RatingResponse,
    CalculateFinalRequest,
    FinalResultResponse,
    NbRecordResponse,
)


def compute_final_score(r1: float, r2: float, exam: float) -> float:
    """
    Standard Smart UMS Tajikistan University grading formula:
    final_score = ((R1 + R2)/4 - 1) + (E/2 + 1)
    """
    score = ((r1 + r2) / 4.0 - 1.0) + (exam / 2.0 + 1.0)
    # Clamp between 0.0 and 100.0
    return max(0.0, min(100.0, round(score, 2)))


def grade_scale_conversion(final_score: float) -> Tuple[str, float, int, str]:
    """
    Converts final score (0-100) to:
    (letter_grade, gpa_4_scale, numeric_grade, verbal_label)
    """
    if final_score >= 90.0:
        return "A", 4.0, 5, "Аъло"
    elif final_score >= 85.0:
        return "A-", 3.67, 5, "Аъло"
    elif final_score >= 80.0:
        return "B+", 3.33, 4, "Хуб"
    elif final_score >= 75.0:
        return "B", 3.0, 4, "Хуб"
    elif final_score >= 70.0:
        return "B-", 2.67, 4, "Хуб"
    elif final_score >= 65.0:
        return "C+", 2.33, 3, "Қаноатбахш"
    elif final_score >= 60.0:
        return "C", 2.0, 3, "Қаноатбахш"
    elif final_score >= 55.0:
        return "C-", 1.67, 3, "Қаноатбахш"
    elif final_score >= 50.0:
        return "D", 1.0, 3, "Басанда"
    else:
        return "F", 0.0, 2, "Ғайриқаноатбахш"


class RatingService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_periods(self, semester_id: Optional[UUID] = None) -> List[RatingPeriodResponse]:
        stmt = select(RatingPeriod).order_by(RatingPeriod.start_date.desc())
        if semester_id:
            stmt = stmt.where(RatingPeriod.semester_id == semester_id)
        res = await self.session.execute(stmt)
        periods = res.scalars().all()
        return [RatingPeriodResponse.model_validate(p) for p in periods]

    async def record_rating(
        self,
        teacher_id: UUID,
        data: RatingRecordCreate,
    ) -> RatingResponse:
        # Check if rating already exists for this student, subject, semester, kind
        stmt = select(Rating).where(
            Rating.student_id == data.student_id,
            Rating.subject_id == data.subject_id,
            Rating.semester_id == data.semester_id,
            Rating.kind == data.kind,
        )
        res = await self.session.execute(stmt)
        existing = res.scalar_one_or_none()

        now = datetime.utcnow()
        if existing:
            if existing.is_locked:
                raise ConflictException("Ин рейтинг баста шудааст (locked) ва тағйир дода намешавад")
            existing.score = data.score
            existing.notes = data.notes
            existing.teacher_id = teacher_id
            existing.updated_at = now
            rating = existing
        else:
            rating = Rating(
                student_id=data.student_id,
                subject_id=data.subject_id,
                semester_id=data.semester_id,
                group_id=data.group_id,
                teacher_id=teacher_id,
                kind=data.kind,
                score=data.score,
                notes=data.notes,
            )
            self.session.add(rating)

        await self.session.commit()
        await self.session.refresh(rating)

        return RatingResponse(
            id=str(rating.id),
            student_id=str(rating.student_id),
            subject_id=str(rating.subject_id),
            semester_id=str(rating.semester_id),
            group_id=str(rating.group_id),
            teacher_id=str(rating.teacher_id),
            kind=rating.kind,
            score=float(rating.score),
            is_locked=rating.is_locked,
            notes=rating.notes,
            created_at=rating.created_at,
        )

    async def calculate_and_save_final(
        self,
        data: CalculateFinalRequest,
        recalculated_by: Optional[UUID] = None,
    ) -> FinalResultResponse:
        # Check NB constraint: if student has unexcused NB, cannot compute/pass
        stmt_nb = select(NbRecord).where(
            NbRecord.student_id == data.student_id,
            NbRecord.subject_id == data.subject_id,
            NbRecord.semester_id == data.semester_id,
        )
        res_nb = await self.session.execute(stmt_nb)
        nb = res_nb.scalar_one_or_none()
        if nb and nb.is_nb:
            raise BadRequestError("Донишҷӯ ба имтиҳон роҳ дода нашудааст (НБ-и дарсгурезӣ дорад)")

        final_score = compute_final_score(data.r1_score, data.r2_score, data.exam_score)
        letter, gpa, numeric, verbal = grade_scale_conversion(final_score)
        is_passed = final_score >= 50.0

        # Check existing final_result
        stmt = select(FinalResult).where(
            FinalResult.student_id == data.student_id,
            FinalResult.subject_id == data.subject_id,
            FinalResult.semester_id == data.semester_id,
        )
        res = await self.session.execute(stmt)
        result = res.scalar_one_or_none()

        now = datetime.utcnow()
        if result:
            result.r1_score = data.r1_score
            result.r2_score = data.r2_score
            result.exam_score = data.exam_score
            result.final_score = final_score
            result.letter_grade = letter
            result.numeric_grade = numeric
            result.verbal_label = verbal
            result.is_passed = is_passed
            if recalculated_by:
                result.recalculated_by = recalculated_by
                result.recalculated_at = now
                result.recalculated_count = (result.recalculated_count or 0) + 1
            result.computed_at = now
            result.updated_at = now
        else:
            result = FinalResult(
                student_id=data.student_id,
                subject_id=data.subject_id,
                semester_id=data.semester_id,
                r1_score=data.r1_score,
                r2_score=data.r2_score,
                exam_score=data.exam_score,
                final_score=final_score,
                letter_grade=letter,
                numeric_grade=numeric,
                verbal_label=verbal,
                is_passed=is_passed,
                computed_at=now,
            )
            self.session.add(result)

        await self.session.commit()
        await self.session.refresh(result)

        return FinalResultResponse(
            id=str(result.id),
            student_id=str(result.student_id),
            subject_id=str(result.subject_id),
            semester_id=str(result.semester_id),
            r1_score=float(result.r1_score) if result.r1_score is not None else None,
            r2_score=float(result.r2_score) if result.r2_score is not None else None,
            exam_score=float(result.exam_score) if result.exam_score is not None else None,
            final_score=float(result.final_score),
            letter_grade=result.letter_grade,
            numeric_grade=result.numeric_grade,
            verbal_label=result.verbal_label,
            is_passed=result.is_passed,
            computed_at=result.computed_at,
        )

    async def get_student_ratings(
        self,
        student_id: UUID,
        semester_id: Optional[UUID] = None,
    ) -> List[RatingResponse]:
        stmt = select(Rating).where(Rating.student_id == student_id).order_by(Rating.created_at.asc())
        if semester_id:
            stmt = stmt.where(Rating.semester_id == semester_id)
        res = await self.session.execute(stmt)
        ratings = res.scalars().all()
        return [
            RatingResponse(
                id=str(r.id),
                student_id=str(r.student_id),
                subject_id=str(r.subject_id),
                semester_id=str(r.semester_id),
                group_id=str(r.group_id),
                teacher_id=str(r.teacher_id),
                kind=r.kind,
                score=float(r.score),
                is_locked=r.is_locked,
                notes=r.notes,
                created_at=r.created_at,
            )
            for r in ratings
        ]
