from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any, Set
from sqlalchemy import select, and_, or_, delete, func, text, cast
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException, BadRequestError
from app.schedule.models import (
    TimeSlot, Classroom, ScheduleLesson, ScheduleVersion,
    GroupScheduleConfig, TeacherLoad, TeacherAvailability
)
from app.schedule.schemas import (
    ScheduleLessonItem, ScheduleBulkSaveRequest,
    ConflictCheckRequest, ConflictCheckResponse, ConflictItem, ConflictSummary,
    ReadinessCheckRequest, ReadinessCheckResponse, GroupReadiness, CoverageRow,
    SubjectHours, TeacherWorkload, TeacherWithoutAvailability
)


def room_type_match(room_type: str, kind: str) -> bool:
    if kind == "lecture":
        return room_type == "lecture"
    elif kind == "lab":
        return room_type in ("laboratory", "computer")
    elif kind == "seminar":
        return room_type in ("lecture", "seminar")
    return True


class ScheduleService:
    @staticmethod
    async def get_time_slots(db: AsyncSession) -> List[TimeSlot]:
        stmt = select(TimeSlot).order_by(TimeSlot.slot_number.asc())
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def get_classrooms(
        db: AsyncSession, faculty_id: Optional[uuid.UUID] = None, is_active: bool = True
    ) -> List[Classroom]:
        stmt = select(Classroom).where(
            Classroom.is_active == is_active,
            Classroom.deleted_at.is_(None)
        )
        if faculty_id:
            stmt = stmt.where(or_(Classroom.faculty_id == faculty_id, Classroom.faculty_id.is_(None)))
        stmt = stmt.order_by(Classroom.building.asc(), Classroom.number.asc())
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def list_lessons(
        db: AsyncSession,
        semester_id: uuid.UUID,
        group_id: Optional[uuid.UUID] = None,
        teacher_id: Optional[uuid.UUID] = None,
        classroom_id: Optional[uuid.UUID] = None,
    ) -> List[Dict[str, Any]]:
        where_clauses = ["l.semester_id = :semester_id"]
        params: Dict[str, Any] = {"semester_id": semester_id}
        if group_id:
            where_clauses.append("l.group_id = :group_id")
            params["group_id"] = group_id
        if teacher_id:
            where_clauses.append("l.teacher_id = :teacher_id")
            params["teacher_id"] = teacher_id
        if classroom_id:
            where_clauses.append("l.classroom_id = :classroom_id")
            params["classroom_id"] = classroom_id

        where_sql = " AND ".join(where_clauses)
        q = text(f"""
            SELECT 
                l.id, l.semester_id, l.group_id, l.subject_id, l.teacher_id,
                l.classroom_id, l.time_slot_id, l.weekday, l.week_type,
                l.lesson_kind, l.subgroup, l.notes, l.created_at, l.updated_at,
                g.name AS group_name,
                s.name_tg AS subject_name,
                TRIM(CONCAT(p.last_name, ' ', p.first_name)) AS teacher_name,
                CONCAT(c.building, '-', c.number) AS classroom_name
            FROM schedule_lessons l
            LEFT JOIN groups g ON g.id = l.group_id
            LEFT JOIN subjects s ON s.id = l.subject_id
            LEFT JOIN profiles p ON p.user_id = l.teacher_id
            LEFT JOIN classrooms c ON c.id = l.classroom_id
            WHERE {where_sql}
            ORDER BY l.weekday, l.time_slot_id
        """)
        res = await db.execute(q, params)
        rows = res.mappings().all()
        return [dict(r) for r in rows]

    @staticmethod
    async def save_schedule_transaction(
        db: AsyncSession,
        req: ScheduleBulkSaveRequest,
        current_user_id: uuid.UUID,
    ) -> Dict[str, Any]:
        group_id = uuid.UUID(str(req.group_id))
        semester_id = uuid.UUID(str(req.semester_id))

        # Delete existing lessons for this group & semester
        del_stmt = delete(ScheduleLesson).where(
            ScheduleLesson.group_id == group_id,
            ScheduleLesson.semester_id == semester_id,
        )
        await db.execute(del_stmt)

        # Insert new lessons
        new_lessons = []
        snapshot_items = []
        for l in req.lessons:
            lesson_id = uuid.UUID(str(l.id)) if l.id else uuid.uuid4()
            lesson = ScheduleLesson(
                id=lesson_id,
                semester_id=semester_id,
                group_id=group_id,
                subject_id=uuid.UUID(str(l.subject_id)),
                teacher_id=uuid.UUID(str(l.teacher_id)),
                classroom_id=uuid.UUID(str(l.classroom_id)) if l.classroom_id else None,
                time_slot_id=uuid.UUID(str(l.time_slot_id)),
                weekday=l.weekday,
                week_type=l.week_type,
                lesson_kind=l.lesson_kind,
                subgroup=l.subgroup,
                notes=l.notes,
            )
            db.add(lesson)
            new_lessons.append(lesson)
            snapshot_items.append({
                "id": str(lesson_id),
                "subject_id": str(l.subject_id),
                "teacher_id": str(l.teacher_id),
                "classroom_id": str(l.classroom_id) if l.classroom_id else None,
                "time_slot_id": str(l.time_slot_id),
                "weekday": l.weekday,
                "week_type": l.week_type,
                "lesson_kind": l.lesson_kind,
                "subgroup": l.subgroup,
            })

        version_id = None
        if req.save_as_version:
            # Determine next version_no
            v_stmt = select(func.coalesce(func.max(ScheduleVersion.version_no), 0)).where(
                ScheduleVersion.group_id == group_id,
                ScheduleVersion.semester_id == semester_id,
            )
            max_v = (await db.execute(v_stmt)).scalar() or 0
            version_no = max_v + 1

            version = ScheduleVersion(
                id=uuid.uuid4(),
                group_id=group_id,
                semester_id=semester_id,
                version_no=version_no,
                selected_weekdays=["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
                generated_by=current_user_id,
                save_mode="direct_save",
                is_active=True,
                status="published",
                snapshot={"lessons": snapshot_items},
                notes=req.version_notes,
            )
            db.add(version)
            version_id = version.id

        await db.commit()
        return {
            "success": True,
            "saved_count": len(new_lessons),
            "version_id": str(version_id) if version_id else None,
        }

    @staticmethod
    async def check_conflicts(
        db: AsyncSession,
        faculty_id: uuid.UUID,
        semester_id: uuid.UUID,
    ) -> ConflictCheckResponse:
        # 1. Fetch all active groups for faculty
        fg_stmt = text("SELECT id, name FROM groups WHERE faculty_id = :fid AND is_active = true AND deleted_at IS NULL")
        fg_res = await db.execute(fg_stmt, {"fid": faculty_id})
        groups_raw = fg_res.mappings().all()

        faculty_group_ids: Set[str] = {str(r["id"]) for r in groups_raw}
        group_name_by_id: Dict[str, str] = {str(r["id"]): r["name"] for r in groups_raw}

        if not faculty_group_ids:
            return ConflictCheckResponse(conflicts=[], summary=ConflictSummary(hard=0, warning=0))

        # 2. Everyone's teachers who teach into this faculty this semester
        fl_stmt = text("SELECT teacher_id FROM teacher_loads WHERE group_id = ANY(:gids) AND semester_id = :sid AND deleted_at IS NULL")
        fl_res = await db.execute(fl_stmt, {"gids": [uuid.UUID(g) for g in faculty_group_ids], "sid": semester_id})
        faculty_teacher_ids: Set[str] = {str(r["teacher_id"]) for r in fl_res.mappings().all()}

        # 3. All live lessons this semester across whole university to detect cross-faculty double booking
        lessons_stmt = text("""
            SELECT id, group_id, teacher_id, classroom_id, subject_id, weekday, time_slot_id, week_type, lesson_kind
            FROM schedule_lessons
            WHERE semester_id = :sid
        """)
        lessons_res = await db.execute(lessons_stmt, {"sid": semester_id})
        lessons = [dict(r) for r in lessons_res.mappings().all()]

        def touches_faculty(a: dict, b: Optional[dict] = None) -> bool:
            a_group = str(a["group_id"])
            a_teacher = str(a["teacher_id"])
            touch_a = a_group in faculty_group_ids or a_teacher in faculty_teacher_ids
            if b is None:
                return touch_a
            b_group = str(b["group_id"])
            b_teacher = str(b["teacher_id"])
            return touch_a or b_group in faculty_group_ids or b_teacher in faculty_teacher_ids

        conflicts: List[ConflictItem] = []
        by_key: Dict[str, List[dict]] = {}
        for l in lessons:
            key = f"{l['weekday']}:{l['time_slot_id']}:{l['week_type']}"
            by_key.setdefault(key, []).append(l)

        # Check double bookings
        for _, group_lessons in by_key.items():
            n = len(group_lessons)
            for i in range(n):
                for j in range(i + 1, n):
                    a = group_lessons[i]
                    b = group_lessons[j]
                    if not touches_faculty(a, b):
                        continue

                    # Teacher double booking
                    if a["teacher_id"] == b["teacher_id"]:
                        g1 = group_name_by_id.get(str(a["group_id"]), str(a["group_id"]))
                        g2 = group_name_by_id.get(str(b["group_id"]), str(b["group_id"]))
                        conflicts.append(ConflictItem(
                            type="teacher_double_booking",
                            severity="hard",
                            lesson_ids=[str(a["id"]), str(b["id"])],
                            weekday=str(a["weekday"]),
                            message_tg=f"Омӯзгор дар як вақт дар ду гурӯҳ ({g1} / {g2})",
                        ))

                    # Room double booking
                    if a["classroom_id"] and a["classroom_id"] == b["classroom_id"]:
                        g1 = group_name_by_id.get(str(a["group_id"]), str(a["group_id"]))
                        g2 = group_name_by_id.get(str(b["group_id"]), str(b["group_id"]))
                        conflicts.append(ConflictItem(
                            type="room_double_booking",
                            severity="hard",
                            lesson_ids=[str(a["id"]), str(b["id"])],
                            weekday=str(a["weekday"]),
                            message_tg=f"Синфхона дар як вақт барои ду гурӯҳ ({g1} / {g2})",
                        ))

                    # Group double booking
                    if a["group_id"] == b["group_id"]:
                        g1 = group_name_by_id.get(str(a["group_id"]), str(a["group_id"]))
                        conflicts.append(ConflictItem(
                            type="group_double_booking",
                            severity="hard",
                            lesson_ids=[str(a["id"]), str(b["id"])],
                            weekday=str(a["weekday"]),
                            message_tg=f"Гурӯҳи {g1} дар як вақт ду дарс дорад",
                        ))

        # Room type + capacity checks (only for this faculty's own lessons)
        faculty_lessons = [l for l in lessons if str(l["group_id"]) in faculty_group_ids]
        classroom_ids = list({str(l["classroom_id"]) for l in faculty_lessons if l.get("classroom_id")})

        classroom_by_id: Dict[str, dict] = {}
        if classroom_ids:
            cr_stmt = text("SELECT id, building, number, type, capacity FROM classrooms WHERE id = ANY(:cids)")
            cr_res = await db.execute(cr_stmt, {"cids": [uuid.UUID(c) for c in classroom_ids]})
            classroom_by_id = {str(r["id"]): dict(r) for r in cr_res.mappings().all()}

        # Group sizes
        gs_stmt = text("SELECT group_id, count(*) AS cnt FROM students WHERE group_id = ANY(:gids) AND status = 'active' AND deleted_at IS NULL GROUP BY group_id")
        gs_res = await db.execute(gs_stmt, {"gids": [uuid.UUID(g) for g in faculty_group_ids]})
        group_size: Dict[str, int] = {str(r["group_id"]): int(r["cnt"]) for r in gs_res.mappings().all()}

        for l in faculty_lessons:
            cid = str(l["classroom_id"]) if l.get("classroom_id") else None
            if not cid or cid not in classroom_by_id:
                continue
            room = classroom_by_id[cid]
            if not room_type_match(room["type"], l["lesson_kind"]):
                conflicts.append(ConflictItem(
                    type="room_type_mismatch",
                    severity="warning",
                    lesson_ids=[str(l["id"])],
                    weekday=str(l["weekday"]),
                    message_tg=f"Синфхона {room['building']}-{room['number']} ({room['type']}) барои дарси навъи \"{l['lesson_kind']}\" мутобиқ нест",
                ))

            size = group_size.get(str(l["group_id"]), 0)
            if size > room["capacity"]:
                gname = group_name_by_id.get(str(l["group_id"]), str(l["group_id"]))
                conflicts.append(ConflictItem(
                    type="room_capacity_exceeded",
                    severity="warning",
                    lesson_ids=[str(l["id"])],
                    weekday=str(l["weekday"]),
                    message_tg=f"Синфхона {room['building']}-{room['number']} (гунҷоиш {room['capacity']}) барои гурӯҳи {gname} ({size} нафар) хурд аст",
                ))

        # Teacher availability check
        teacher_ids = list({str(l["teacher_id"]) for l in faculty_lessons})
        if teacher_ids:
            av_stmt = text("SELECT teacher_id, weekday, start_time, end_time FROM teacher_availability WHERE teacher_id = ANY(:tids)")
            av_res = await db.execute(av_stmt, {"tids": [uuid.UUID(t) for t in teacher_ids]})
            avail_by_teacher_day: Dict[str, List[dict]] = {}
            for r in av_res.mappings().all():
                key = f"{r['teacher_id']}:{r['weekday']}"
                avail_by_teacher_day.setdefault(key, []).append(dict(r))

            slots_stmt = text("SELECT id, start_time, end_time FROM time_slots")
            slots_res = await db.execute(slots_stmt)
            slot_by_id = {str(r["id"]): dict(r) for r in slots_res.mappings().all()}

            prof_stmt = text("SELECT user_id, first_name, last_name FROM profiles WHERE user_id = ANY(:tids)")
            prof_res = await db.execute(prof_stmt, {"tids": [uuid.UUID(t) for t in teacher_ids]})
            teacher_name_by_id = {
                str(r["user_id"]): " ".join(filter(None, [r["last_name"], r["first_name"]]))
                for r in prof_res.mappings().all()
            }

            for l in faculty_lessons:
                windows = avail_by_teacher_day.get(f"{l['teacher_id']}:{l['weekday']}")
                if not windows:
                    continue  # No declared availability = unconstrained
                slot = slot_by_id.get(str(l["time_slot_id"]))
                if not slot:
                    continue

                fits = any(slot["start_time"] >= w["start_time"] and slot["end_time"] <= w["end_time"] for w in windows)
                if not fits:
                    tname = teacher_name_by_id.get(str(l["teacher_id"]), str(l["teacher_id"]))
                    conflicts.append(ConflictItem(
                        type="availability_violation",
                        severity="hard",
                        lesson_ids=[str(l["id"])],
                        weekday=str(l["weekday"]),
                        message_tg=f"{tname} дар ин вақт дастрасии эъломшуда надорад",
                    ))

        summary = ConflictSummary(
            hard=sum(1 for c in conflicts if c.severity == "hard"),
            warning=sum(1 for c in conflicts if c.severity == "warning"),
        )
        return ConflictCheckResponse(conflicts=conflicts, summary=summary)

    @staticmethod
    async def check_readiness(
        db: AsyncSession,
        faculty_id: uuid.UUID,
        semester_id: uuid.UUID,
        group_id: Optional[uuid.UUID] = None,
    ) -> ReadinessCheckResponse:
        # 1. Groups in scope
        g_q = "SELECT id, name, faculty_id FROM groups WHERE faculty_id = :fid AND is_active = true AND deleted_at IS NULL"
        if group_id:
            g_q += " AND id = :gid"
        g_res = await db.execute(text(g_q), {"fid": faculty_id, "gid": group_id})
        groups = [dict(r) for r in g_res.mappings().all()]
        if not groups:
            return ReadinessCheckResponse(groups=[], teacher_workload=[], teachers_without_availability=[])

        group_ids = [str(g["id"]) for g in groups]

        # 2. Configs
        cfg_stmt = text("""
            SELECT group_id, curriculum_plan_id, curriculum_semester_number
            FROM group_schedule_configs
            WHERE semester_id = :sid AND group_id = ANY(:gids)
        """)
        cfg_res = await db.execute(cfg_stmt, {"sid": semester_id, "gids": [uuid.UUID(g) for g in group_ids]})
        config_by_group = {str(r["group_id"]): dict(r) for r in cfg_res.mappings().all()}

        # 3. Teacher loads
        loads_stmt = text("""
            SELECT id, teacher_id, subject_id, group_id, lecture_hours, seminar_hours, lab_hours, hours_per_week
            FROM teacher_loads
            WHERE semester_id = :sid AND group_id = ANY(:gids) AND deleted_at IS NULL
        """)
        loads_res = await db.execute(loads_stmt, {"sid": semester_id, "gids": [uuid.UUID(g) for g in group_ids]})
        loads = [dict(r) for r in loads_res.mappings().all()]

        # 4. Curriculum requirements
        plan_ids = list({str(c["curriculum_plan_id"]) for c in config_by_group.values() if c.get("curriculum_plan_id")})
        curriculum_subjects = []
        if plan_ids:
            cs_stmt = text("""
                SELECT curriculum_plan_id, subject_id, semester_number, lecture_hours, seminar_hours, lab_hours
                FROM curriculum_subjects
                WHERE curriculum_plan_id = ANY(:pids)
            """)
            cs_res = await db.execute(cs_stmt, {"pids": [uuid.UUID(p) for p in plan_ids]})
            curriculum_subjects = [dict(r) for r in cs_res.mappings().all()]

        # 5. Names
        all_subj_ids = list({str(l["subject_id"]) for l in loads} | {str(cs["subject_id"]) for cs in curriculum_subjects})
        all_teacher_ids = list({str(l["teacher_id"]) for l in loads})

        subject_name_by_id: Dict[str, str] = {}
        if all_subj_ids:
            s_res = await db.execute(text("SELECT id, name_tg FROM subjects WHERE id = ANY(:sids)"), {"sids": [uuid.UUID(s) for s in all_subj_ids]})
            subject_name_by_id = {str(r["id"]): r["name_tg"] for r in s_res.mappings().all()}

        teacher_name_by_id: Dict[str, str] = {}
        if all_teacher_ids:
            p_res = await db.execute(text("SELECT user_id, first_name, last_name, middle_name FROM profiles WHERE user_id = ANY(:tids)"), {"tids": [uuid.UUID(t) for t in all_teacher_ids]})
            teacher_name_by_id = {
                str(r["user_id"]): " ".join(filter(None, [r["last_name"], r["first_name"], r["middle_name"]]))
                for r in p_res.mappings().all()
            }

        # 6. Group readiness calculations
        groups_out: List[GroupReadiness] = []
        for g in groups:
            gid = str(g["id"])
            cfg = config_by_group.get(gid)
            configured = bool(cfg and cfg.get("curriculum_plan_id") and cfg.get("curriculum_semester_number"))
            g_loads = [l for l in loads if str(l["group_id"]) == gid]

            assigned_by_subj: Dict[str, SubjectHours] = {}
            for l in g_loads:
                sid = str(l["subject_id"])
                cur = assigned_by_subj.get(sid, SubjectHours(lecture_hours=0, seminar_hours=0, lab_hours=0))
                cur.lecture_hours += l.get("lecture_hours") or 0
                cur.seminar_hours += l.get("seminar_hours") or 0
                cur.lab_hours += l.get("lab_hours") or 0
                assigned_by_subj[sid] = cur

            required_by_subj: Dict[str, SubjectHours] = {}
            if configured:
                c_plan_id = str(cfg["curriculum_plan_id"])
                c_sem_no = cfg["curriculum_semester_number"]
                for cs in curriculum_subjects:
                    if str(cs["curriculum_plan_id"]) == c_plan_id and cs["semester_number"] == c_sem_no:
                        required_by_subj[str(cs["subject_id"])] = SubjectHours(
                            lecture_hours=cs.get("lecture_hours") or 0,
                            seminar_hours=cs.get("seminar_hours") or 0,
                            lab_hours=cs.get("lab_hours") or 0,
                        )

            coverage_rows: List[CoverageRow] = []
            all_g_subjs = set(assigned_by_subj.keys()) | set(required_by_subj.keys())
            for sid in all_g_subjs:
                assigned = assigned_by_subj.get(sid, SubjectHours())
                req_hours = required_by_subj.get(sid)
                status = "not_in_curriculum"
                if req_hours:
                    exact = (
                        assigned.lecture_hours == req_hours.lecture_hours and
                        assigned.seminar_hours == req_hours.seminar_hours and
                        assigned.lab_hours == req_hours.lab_hours
                    )
                    tot_a = assigned.lecture_hours + assigned.seminar_hours + assigned.lab_hours
                    tot_r = req_hours.lecture_hours + req_hours.seminar_hours + req_hours.lab_hours
                    if exact:
                        status = "ok"
                    elif tot_a == tot_r:
                        status = "misallocated"
                    elif tot_a < tot_r:
                        status = "under"
                    else:
                        status = "over"

                coverage_rows.append(CoverageRow(
                    subject_id=sid,
                    subject_name=subject_name_by_id.get(sid),
                    lecture_hours=assigned.lecture_hours,
                    seminar_hours=assigned.seminar_hours,
                    lab_hours=assigned.lab_hours,
                    required=req_hours,
                    status=status,
                ))

            coverage_ok = configured and all(c.status == "ok" for c in coverage_rows)
            groups_out.append(GroupReadiness(
                group_id=gid,
                group_name=g["name"],
                curriculum_configured=configured,
                curriculum_plan_id=str(cfg["curriculum_plan_id"]) if cfg and cfg.get("curriculum_plan_id") else None,
                curriculum_semester_number=cfg.get("curriculum_semester_number") if cfg else None,
                coverage=coverage_rows,
                coverage_ok=coverage_ok,
            ))

        # 7. Teacher workload
        teacher_workload: List[TeacherWorkload] = []
        teachers_without_avail: List[TeacherWithoutAvailability] = []
        if all_teacher_ids:
            all_l_stmt = text("""
                SELECT teacher_id, hours_per_week
                FROM teacher_loads
                WHERE semester_id = :sid AND teacher_id = ANY(:tids) AND deleted_at IS NULL
            """)
            all_l_res = await db.execute(all_l_stmt, {"sid": semester_id, "tids": [uuid.UUID(t) for t in all_teacher_ids]})
            tot_by_teacher: Dict[str, int] = {}
            for r in all_l_res.mappings().all():
                tid = str(r["teacher_id"])
                tot_by_teacher[tid] = tot_by_teacher.get(tid, 0) + (r["hours_per_week"] or 0)

            tp_stmt = text("SELECT user_id, weekly_hours_limit FROM teacher_profiles WHERE user_id = ANY(:tids)")
            tp_res = await db.execute(tp_stmt, {"tids": [uuid.UUID(t) for t in all_teacher_ids]})
            limit_by_teacher = {str(r["user_id"]): r["weekly_hours_limit"] for r in tp_res.mappings().all()}

            for tid in all_teacher_ids:
                assigned = tot_by_teacher.get(tid, 0)
                lim = limit_by_teacher.get(tid)
                status = "no_limit_configured" if lim is None else ("over" if assigned > lim else "ok")
                teacher_workload.append(TeacherWorkload(
                    teacher_id=tid,
                    teacher_name=teacher_name_by_id.get(tid),
                    assigned_hours_per_week=assigned,
                    weekly_hours_limit=lim,
                    status=status,
                ))

            # Availability check
            av_stmt = text("SELECT teacher_id FROM teacher_availability WHERE teacher_id = ANY(:tids)")
            av_res = await db.execute(av_stmt, {"tids": [uuid.UUID(t) for t in all_teacher_ids]})
            with_avail = {str(r["teacher_id"]) for r in av_res.mappings().all()}
            for tid in all_teacher_ids:
                if tid not in with_avail:
                    teachers_without_avail.append(TeacherWithoutAvailability(
                        teacher_id=tid,
                        teacher_name=teacher_name_by_id.get(tid),
                    ))

        return ReadinessCheckResponse(
            groups=groups_out,
            teacher_workload=teacher_workload,
            teachers_without_availability=teachers_without_avail,
        )
