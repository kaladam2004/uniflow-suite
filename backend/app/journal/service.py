from __future__ import annotations
import uuid
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from sqlalchemy import select, and_, delete, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException, BadRequestError
from app.journal.models import LessonInstance, Attendance
from app.journal.schemas import LessonInstanceCreate, AttendanceBulkSave


class JournalService:
    @staticmethod
    async def create_or_get_instance(db: AsyncSession, payload: LessonInstanceCreate) -> LessonInstance:
        sl_id = uuid.UUID(str(payload.schedule_lesson_id))
        stmt = select(LessonInstance).where(
            LessonInstance.schedule_lesson_id == sl_id,
            LessonInstance.lesson_date == payload.lesson_date,
        )
        res = await db.execute(stmt)
        instance = res.scalars().first()
        if not instance:
            instance = LessonInstance(
                id=uuid.uuid4(),
                schedule_lesson_id=sl_id,
                lesson_date=payload.lesson_date,
                topic=payload.topic,
                is_held=payload.is_held,
                cancelled_reason=payload.cancelled_reason,
            )
            db.add(instance)
            await db.commit()
            await db.refresh(instance)
        else:
            if payload.topic is not None:
                instance.topic = payload.topic
            instance.is_held = payload.is_held
            instance.cancelled_reason = payload.cancelled_reason
            await db.commit()
            await db.refresh(instance)
        return instance

    @staticmethod
    async def save_attendance_bulk(
        db: AsyncSession, payload: AttendanceBulkSave, recorded_by: uuid.UUID
    ) -> Dict[str, Any]:
        inst_id = uuid.UUID(str(payload.lesson_instance_id))
        inst_stmt = select(LessonInstance).where(LessonInstance.id == inst_id)
        inst = (await db.execute(inst_stmt)).scalars().first()
        if not inst:
            raise NotFoundException("Дарс ёфт нашуд")

        # Delete existing attendance for this lesson instance to re-record cleanly
        await db.execute(delete(Attendance).where(Attendance.lesson_instance_id == inst_id))

        new_records = []
        for r in payload.records:
            st_id = uuid.UUID(str(r.student_id))
            att = Attendance(
                id=uuid.uuid4(),
                lesson_instance_id=inst_id,
                student_id=st_id,
                status=r.status,
                notes=r.notes,
                recorded_by=recorded_by,
            )
            db.add(att)
            new_records.append(att)

        await db.commit()
        return {"success": True, "recorded_count": len(new_records)}

    @staticmethod
    async def get_journal_grid(
        db: AsyncSession,
        schedule_lesson_id: uuid.UUID,
    ) -> Dict[str, Any]:
        # Fetch lesson details
        l_stmt = text("""
            SELECT l.id, l.semester_id, l.group_id, l.subject_id, l.teacher_id,
                   g.name AS group_name, s.name_tg AS subject_name
            FROM schedule_lessons l
            JOIN groups g ON g.id = l.group_id
            JOIN subjects s ON s.id = l.subject_id
            WHERE l.id = :lid
        """)
        l_res = (await db.execute(l_stmt, {"lid": schedule_lesson_id})).mappings().first()
        if not l_res:
            raise NotFoundException("Дарс дар ҷадвал ёфт нашуд")

        # Fetch students of this group
        st_stmt = text("""
            SELECT st.id, st.user_id, st.student_id_number,
                   p.last_name, p.first_name, p.middle_name
            FROM students st
            JOIN profiles p ON p.user_id = st.user_id
            WHERE st.group_id = :gid AND st.status = 'active' AND st.deleted_at IS NULL
            ORDER BY p.last_name, p.first_name
        """)
        students = [dict(r) for r in (await db.execute(st_stmt, {"gid": l_res["group_id"]})).mappings().all()]

        # Fetch all lesson instances for this schedule_lesson
        inst_stmt = text("""
            SELECT id, lesson_date, topic, is_held, cancelled_reason
            FROM lesson_instances
            WHERE schedule_lesson_id = :lid
            ORDER BY lesson_date ASC
        """)
        instances = [dict(r) for r in (await db.execute(inst_stmt, {"lid": schedule_lesson_id})).mappings().all()]

        # Fetch attendance records for all these instances
        inst_ids = [r["id"] for r in instances]
        attendance_map = {}
        if inst_ids:
            att_stmt = text("""
                SELECT lesson_instance_id, student_id, status, notes
                FROM attendance
                WHERE lesson_instance_id = ANY(:iids)
            """)
            att_res = await db.execute(att_stmt, {"iids": [uuid.UUID(str(i)) for i in inst_ids]})
            for row in att_res.mappings().all():
                key = f"{row['student_id']}_{row['lesson_instance_id']}"
                attendance_map[key] = dict(row)

        return {
            "lesson": dict(l_res),
            "students": students,
            "instances": instances,
            "attendance": attendance_map,
        }
