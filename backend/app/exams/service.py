from __future__ import annotations
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy import select, and_, delete, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException, BadRequestError, ConflictException
from app.exams.models import Exam, ExamResult, ExamProctor, ExamProtocol
from app.exams.schemas import (
    ExamCreate, ExamResultBulkSave, LiveAnswerGradeRequest, LiveAnswerGradeResponse
)


def calc_points(
    is_correct: bool,
    response_time_ms: int,
    time_limit_sec: int,
    streak: int,
    points_multiplier: float = 1.0,
) -> int:
    if not is_correct:
        return 0
    time_limit_ms = max(1000, (time_limit_sec or 20) * 1000)
    time_fraction = min(1.0, max(0.0, response_time_ms / (time_limit_ms * 2)))
    base_points = round(1000 * (1.0 - time_fraction))
    streak_multiplier = 1.5 if streak >= 3 else (1.2 if streak >= 2 else 1.0)
    return round(base_points * streak_multiplier * (points_multiplier or 1.0))


def grade_deterministic(
    question_type: str,
    payload: Dict[str, Any],
    answer_payload: Dict[str, Any],
) -> bool:
    if question_type == "mcq":
        correct_idx = payload.get("correct_index")
        sel = answer_payload.get("selected_index")
        return sel is not None and sel == correct_idx

    elif question_type == "true_false":
        correct_bool = payload.get("correct_bool")
        sel = answer_payload.get("selected_bool")
        return isinstance(sel, bool) and sel == correct_bool

    elif question_type == "drag_drop":
        mode = payload.get("mode")
        if mode == "matching":
            correct_pairs = payload.get("pairs") or []
            s_pairs = answer_payload.get("pairs") or []
            if len(correct_pairs) == len(s_pairs) and len(correct_pairs) > 0:
                s_map = {p.get("left"): p.get("right") for p in s_pairs}
                return all(s_map.get(p.get("left")) == p.get("right") for p in correct_pairs)
            return False
        elif mode == "ordering":
            correct_order = payload.get("correct_order") or []
            s_order = answer_payload.get("order") or []
            return len(correct_order) > 0 and correct_order == s_order
        return False

    elif question_type == "short_answer":
        expected = payload.get("expected_answers") or []
        cs = bool(payload.get("case_sensitive", False))
        student_text = str(answer_payload.get("text", "")).strip()
        if not student_text:
            return False
        norm = lambda s: s.strip() if cs else s.strip().lower()
        return any(norm(e) == norm(student_text) for e in expected)

    return False


class ExamService:
    @staticmethod
    async def list_exams(
        db: AsyncSession,
        semester_id: uuid.UUID,
        group_id: Optional[uuid.UUID] = None,
        subject_id: Optional[uuid.UUID] = None,
        examiner_id: Optional[uuid.UUID] = None,
    ) -> List[Dict[str, Any]]:
        where_clauses = ["e.semester_id = :sid"]
        params: Dict[str, Any] = {"sid": semester_id}
        if group_id:
            where_clauses.append("e.group_id = :gid")
            params["gid"] = group_id
        if subject_id:
            where_clauses.append("e.subject_id = :subjid")
            params["subjid"] = subject_id
        if examiner_id:
            where_clauses.append("e.examiner_id = :exid")
            params["exid"] = examiner_id

        where_sql = " AND ".join(where_clauses)
        q = text(f"""
            SELECT e.id, e.semester_id, e.subject_id, e.group_id, e.examiner_id,
                   e.classroom_id, e.exam_date, e.duration_minutes, e.session,
                   e.status, e.is_published, e.notes, e.created_at, e.updated_at,
                   s.name_tg AS subject_name,
                   g.name AS group_name,
                   TRIM(CONCAT(p.last_name, ' ', p.first_name)) AS examiner_name
            FROM exams e
            JOIN subjects s ON s.id = e.subject_id
            JOIN groups g ON g.id = e.group_id
            JOIN profiles p ON p.user_id = e.examiner_id
            WHERE {where_sql}
            ORDER BY e.exam_date ASC
        """)
        res = await db.execute(q, params)
        return [dict(r) for r in res.mappings().all()]

    @staticmethod
    async def create_exam(db: AsyncSession, payload: ExamCreate) -> Exam:
        exam = Exam(
            id=uuid.uuid4(),
            semester_id=uuid.UUID(str(payload.semester_id)),
            subject_id=uuid.UUID(str(payload.subject_id)),
            group_id=uuid.UUID(str(payload.group_id)),
            examiner_id=uuid.UUID(str(payload.examiner_id)),
            classroom_id=uuid.UUID(str(payload.classroom_id)) if payload.classroom_id else None,
            exam_date=payload.exam_date,
            duration_minutes=payload.duration_minutes,
            session=payload.session,
            status=payload.status,
            notes=payload.notes,
        )
        db.add(exam)
        await db.commit()
        await db.refresh(exam)
        return exam

    @staticmethod
    async def get_exam_results(db: AsyncSession, exam_id: uuid.UUID) -> List[Dict[str, Any]]:
        q = text("""
            SELECT r.id, r.exam_id, r.student_id, r.score, r.is_absent, r.absent_reason,
                   r.is_locked, r.locked_at,
                   TRIM(CONCAT(p.last_name, ' ', p.first_name, ' ', COALESCE(p.middle_name, ''))) AS student_name,
                   st.student_id_number
            FROM exam_results r
            JOIN students st ON st.id = r.student_id
            JOIN profiles p ON p.user_id = st.user_id
            WHERE r.exam_id = :eid
            ORDER BY p.last_name, p.first_name
        """)
        res = await db.execute(q, {"eid": exam_id})
        return [dict(r) for r in res.mappings().all()]

    @staticmethod
    async def save_exam_results_bulk(
        db: AsyncSession,
        payload: ExamResultBulkSave,
        current_user_id: uuid.UUID,
    ) -> Dict[str, Any]:
        exam_id = uuid.UUID(str(payload.exam_id))
        exam_stmt = select(Exam).where(Exam.id == exam_id)
        exam = (await db.execute(exam_stmt)).scalars().first()
        if not exam:
            raise NotFoundException("Имтиҳон ёфт нашуд")

        now = datetime.utcnow()
        saved_count = 0

        for item in payload.results:
            st_id = uuid.UUID(str(item.student_id))
            r_stmt = select(ExamResult).where(
                ExamResult.exam_id == exam_id,
                ExamResult.student_id == st_id,
            )
            res = (await db.execute(r_stmt)).scalars().first()
            if not res:
                res = ExamResult(
                    id=uuid.uuid4(),
                    exam_id=exam_id,
                    student_id=st_id,
                    score=item.score,
                    is_absent=item.is_absent,
                    absent_reason=item.absent_reason,
                    notes=item.notes,
                    recorded_by=current_user_id,
                    is_locked=payload.lock,
                    locked_at=now if payload.lock else None,
                    locked_by=current_user_id if payload.lock else None,
                )
                db.add(res)
            else:
                if res.is_locked and not payload.lock:
                    raise BadRequestError(f"Натиҷаи донишҷӯ {st_id} аллакай қулф шудааст")
                res.score = item.score
                res.is_absent = item.is_absent
                res.absent_reason = item.absent_reason
                res.notes = item.notes
                res.recorded_by = current_user_id
                if payload.lock:
                    res.is_locked = True
                    res.locked_at = now
                    res.locked_by = current_user_id

            saved_count += 1

        await db.commit()
        return {"success": True, "saved_count": saved_count, "locked": payload.lock}

    @staticmethod
    async def grade_live_answer(
        db: AsyncSession,
        payload: LiveAnswerGradeRequest,
        user_id: uuid.UUID,
    ) -> LiveAnswerGradeResponse:
        session_id = uuid.UUID(str(payload.session_id))
        question_id = uuid.UUID(str(payload.question_id))

        # Check live session
        s_stmt = text("SELECT id, quiz_set_id, status, time_per_question_sec, current_question_index FROM live_sessions WHERE id = :sid")
        session_row = (await db.execute(s_stmt, {"sid": session_id})).mappings().first()
        if not session_row:
            raise NotFoundException("Сессияи мустақим ёфт нашуд")
        if session_row["status"] == "finished":
            raise ConflictException("Сессия аллакай ба охир расидааст")

        # Check student
        st_stmt = text("SELECT id FROM students WHERE user_id = :uid")
        st_row = (await db.execute(st_stmt, {"uid": user_id})).mappings().first()
        if not st_row:
            raise NotFoundException("Профили донишҷӯ ёфт нашуд")
        student_id = st_row["id"]

        # Check participant
        p_stmt = text("SELECT id, kicked FROM live_session_participants WHERE session_id = :sid AND student_id = :stid")
        part_row = (await db.execute(p_stmt, {"sid": session_id, "stid": student_id})).mappings().first()
        if not part_row:
            raise BadRequestError("Шумо ба ин сессия ҳамроҳ нашудаед")
        if part_row["kicked"]:
            raise BadRequestError("Шумо аз сессия хориҷ карда шудаед")
        participant_id = part_row["id"]

        # Check question
        q_stmt = text("SELECT id, quiz_set_id, question_type, payload, points FROM quiz_set_questions WHERE id = :qid")
        q_row = (await db.execute(q_stmt, {"qid": question_id})).mappings().first()
        if not q_row or q_row["quiz_set_id"] != session_row["quiz_set_id"]:
            raise BadRequestError("Савол ба ин сессия тааллуқ надорад")

        # Check duplicate answer
        dup_stmt = text("SELECT id FROM live_session_answers WHERE session_id = :sid AND participant_id = :pid AND question_id = :qid")
        dup_row = (await db.execute(dup_stmt, {"sid": session_id, "pid": participant_id, "qid": question_id})).mappings().first()
        if dup_row:
            raise ConflictException("Ба ин савол аллакай ҷавоб додаед")

        # Deterministic grade
        is_correct = grade_deterministic(
            q_row["question_type"],
            q_row["payload"] or {},
            payload.answer_payload or {},
        )

        # Calculate streak from history
        h_stmt = text("SELECT is_correct FROM live_session_answers WHERE session_id = :sid AND participant_id = :pid ORDER BY question_index DESC")
        h_rows = (await db.execute(h_stmt, {"sid": session_id, "pid": participant_id})).mappings().all()
        streak = 0
        for h in h_rows:
            if h["is_correct"]:
                streak += 1
            else:
                break
        if is_correct:
            streak += 1

        points = calc_points(
            is_correct=is_correct,
            response_time_ms=payload.response_time_ms or 0,
            time_limit_sec=session_row["time_per_question_sec"] or 20,
            streak=streak,
            points_multiplier=float(q_row["points"] or 1),
        )

        # Insert answer
        ins_stmt = text("""
            INSERT INTO live_session_answers (
                id, session_id, participant_id, question_id, question_index,
                answer_payload, is_correct, points_earned, response_time_ms
            ) VALUES (
                :id, :session_id, :participant_id, :question_id, :question_index,
                :answer_payload, :is_correct, :points_earned, :response_time_ms
            )
        """)
        await db.execute(ins_stmt, {
            "id": uuid.uuid4(),
            "session_id": session_id,
            "participant_id": participant_id,
            "question_id": question_id,
            "question_index": session_row["current_question_index"],
            "answer_payload": payload.answer_payload,
            "is_correct": is_correct,
            "points_earned": points,
            "response_time_ms": payload.response_time_ms,
        })

        # Update participant score via stored procedure or direct update
        up_stmt = text("""
            UPDATE live_session_participants
            SET total_score = total_score + :pts,
                correct_answers_count = correct_answers_count + :c_add
            WHERE id = :pid
        """)
        await db.execute(up_stmt, {
            "pts": points,
            "c_add": 1 if is_correct else 0,
            "pid": participant_id,
        })
        await db.commit()

        return LiveAnswerGradeResponse(is_correct=is_correct, points_earned=points)
