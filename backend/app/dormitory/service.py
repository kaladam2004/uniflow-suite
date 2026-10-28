from __future__ import annotations
import math
import uuid
import hashlib
from datetime import datetime, date
from decimal import Decimal
from typing import Optional, List, Dict, Any, Set, Tuple
from sqlalchemy import select, and_, delete, text, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException, BadRequestError, ConflictException
from app.dormitory.models import (
    Dormitory, DormRoom, DormBed, DormApplication,
    DormAllocation, DormPriorityPolicy, DormApplicationScore
)
from app.dormitory.schemas import (
    DormApplicationCreate, DormPriorityScoreRequest, DormPriorityScoreResponse,
    DormAllocationCreate
)

ENGINE_VERSION = "dorm-priority-1.0.0"


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2.0) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2.0) ** 2
    )
    c = 2.0 * math.asin(math.sqrt(a))
    return r * c


def normalize_address(s: str) -> str:
    s = s.lower()
    for o, n in [("ё", "е"), ("ӯ", "у"), ("ҳ", "х"), ("қ", "к"), ("ғ", "г"), ("ҷ", "ч")]:
        s = s.replace(o, n)
    return " ".join(s.split()).strip()


def ramp(val: float, min_v: float, max_v: float, direction: str = "higher_is_better") -> float:
    if max_v == min_v:
        return 0.0
    t = (val - min_v) / (max_v - min_v)
    c = max(0.0, min(1.0, t))
    return 1.0 - c if direction == "lower_is_better" else c


class DormitoryService:
    @staticmethod
    async def list_dormitories(db: AsyncSession) -> List[Dormitory]:
        stmt = select(Dormitory).where(Dormitory.is_active == True, Dormitory.deleted_at.is_(None)).order_by(Dormitory.name.asc())
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def list_rooms(db: AsyncSession, dormitory_id: uuid.UUID) -> List[DormRoom]:
        stmt = select(DormRoom).where(DormRoom.dormitory_id == dormitory_id, DormRoom.deleted_at.is_(None)).order_by(DormRoom.room_number.asc())
        res = await db.execute(stmt)
        return list(res.scalars().all())

    @staticmethod
    async def list_applications(
        db: AsyncSession,
        status: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        q = text("""
            SELECT a.id, a.student_id, a.status, a.priority_score, a.preferred_room_type,
                   a.phone, a.desired_start_date, a.reason, a.created_at, a.updated_at,
                   TRIM(CONCAT(p.last_name, ' ', p.first_name, ' ', COALESCE(p.middle_name, ''))) AS student_name,
                   st.student_id_number, st.course, st.gpa
            FROM dorm_applications a
            JOIN students st ON st.id = a.student_id
            JOIN profiles p ON p.user_id = st.user_id
            WHERE a.deleted_at IS NULL
              AND (:status IS NULL OR a.status = :status)
            ORDER BY a.priority_score DESC, a.created_at ASC
        """)
        res = await db.execute(q, {"status": status})
        return [dict(r) for r in res.mappings().all()]

    @staticmethod
    async def create_application(
        db: AsyncSession, payload: DormApplicationCreate
    ) -> DormApplication:
        st_id = uuid.UUID(str(payload.student_id))
        app = DormApplication(
            id=uuid.uuid4(),
            student_id=st_id,
            status="submitted",
            preferred_room_type=payload.preferred_room_type,
            phone=payload.phone,
            desired_start_date=payload.desired_start_date,
            reason=payload.reason,
            documents=payload.documents or {},
        )
        db.add(app)
        await db.commit()
        await db.refresh(app)
        return app

    @staticmethod
    async def run_priority_engine(
        db: AsyncSession,
        req: DormPriorityScoreRequest,
        actor_id: uuid.UUID,
    ) -> DormPriorityScoreResponse:
        # 1. Fetch active policy
        pol_stmt = select(DormPriorityPolicy).where(DormPriorityPolicy.is_active == True)
        policy = (await db.execute(pol_stmt)).scalars().first()
        if not policy or not policy.is_configured:
            return DormPriorityScoreResponse(
                status="POLICY_MISSING",
                policy_ready=False,
                scored=0,
                message="Қоидаи афзалият танзим ва фаъол нашудааст. То тасдиқи расмии қоида ҳеҷ холи афзалият ҳисоб карда намешавад.",
            )

        weights = policy.weights or {}
        rules = policy.rules or {}
        campus_lat = float(policy.campus_lat) if policy.campus_lat is not None else None
        campus_lng = float(policy.campus_lng) if policy.campus_lng is not None else None
        travel_speed = float(rules.get("travel_speed_kmh", 50))

        # 2. Fetch applications
        q_text = """
            SELECT a.id, a.status, a.created_at, a.desired_start_date, a.reason, a.documents, a.student_id,
                   st.gender, st.course, st.gpa, st.social_category, st.address, st.status AS student_status, st.faculty_id,
                   p.first_name, p.last_name
            FROM dorm_applications a
            JOIN students st ON st.id = a.student_id
            JOIN profiles p ON p.user_id = st.user_id
            WHERE a.deleted_at IS NULL
        """
        if req.application_ids:
            q_text += " AND a.id = ANY(:aids)"
        else:
            q_text += " AND a.status IN ('submitted', 'under_review', 'waitlisted')"

        aids = [uuid.UUID(str(x)) for x in req.application_ids] if req.application_ids else None
        apps = [dict(r) for r in (await db.execute(text(q_text), {"aids": aids})).mappings().all()]
        if not apps:
            return DormPriorityScoreResponse(
                status="OK",
                policy_ready=True,
                scored=0,
                message="Дархости баррасишаванда нест",
            )

        # Active allocations
        alloc_res = await db.execute(select(DormAllocation.student_id).where(DormAllocation.is_active == True))
        allocated_students = {r for r in alloc_res.scalars().all()}

        # Geo points
        geo_stmt = text("SELECT key, name_tj, name_ru, lat, lng FROM dorm_geo_points")
        geo_pts = [dict(r) for r in (await db.execute(geo_stmt)).mappings().all()]

        # Score calculations
        now = datetime.utcnow()
        results = []
        geo_ok_count = 0
        geo_unknown_count = 0

        for a in apps:
            # Resolve address
            addr = a.get("address") or ""
            dist_km = None
            travel_min = None
            if addr and campus_lat is not None and campus_lng is not None:
                norm_addr = normalize_address(addr)
                match = next((p for p in geo_pts if normalize_address(p["name_tj"]) in norm_addr or (p["name_ru"] and normalize_address(p["name_ru"]) in norm_addr)), None)
                if match:
                    dist_km = round(haversine_km(campus_lat, campus_lng, float(match["lat"]), float(match["lng"])), 2)
                    travel_min = round((dist_km / max(10, travel_speed)) * 60)
                    geo_ok_count += 1
                else:
                    geo_unknown_count += 1
            else:
                geo_unknown_count += 1

            components = []
            unknown_fields = []

            def add_component(key_name, label, def_c, raw_val, ratio, detail, source="system"):
                max_pts = float(def_c.get("max_points", 0))
                pts = 0.0 if ratio is None else round(ratio * max_pts, 2)
                is_ok = ratio is not None
                components.append({
                    "key": key_name,
                    "label": label,
                    "raw_value": raw_val,
                    "status": "OK" if is_ok else "UNKNOWN",
                    "points": pts,
                    "max_points": max_pts,
                    "source": def_c.get("source", source),
                    "detail": detail,
                })
                if not is_ok:
                    unknown_fields.append(key_name)

            # 1. Distance
            d_dist = weights.get("distance_km", {})
            if d_dist.get("enabled", True):
                r_dist = None if dist_km is None else ramp(dist_km, float(d_dist.get("min", 0)), float(d_dist.get("max", 300)), d_dist.get("direction", "higher_is_better"))
                add_component("distance_km", "Масофа то кампус", d_dist, dist_km, r_dist, f"{dist_km} км аз кампус" if dist_km else "Маълумоти ҷуғрофӣ нокифоя")

            # 2. Travel time
            d_travel = weights.get("travel_minutes", {})
            if d_travel.get("enabled", True):
                r_travel = None if travel_min is None else ramp(travel_min, float(d_travel.get("min", 0)), float(d_travel.get("max", 480)), d_travel.get("direction", "higher_is_better"))
                add_component("travel_minutes", "Вақти тахминии роҳ", d_travel, travel_min, r_travel, f"{travel_min} дақиқа (тахминӣ)" if travel_min else "Вақти роҳ ҳисоб нашуд")

            # 3. Social category
            d_soc = weights.get("social_category", {})
            if d_soc.get("enabled", True):
                cat = a.get("social_category")
                val_table = d_soc.get("values", {})
                max_pts = float(d_soc.get("max_points", 25))
                raw_pts = float(val_table.get(cat, 0)) if cat in val_table else (0.0 if cat else None)
                r_soc = None if raw_pts is None else (raw_pts / max_pts if max_pts > 0 else 0.0)
                add_component("social_category", "Категорияи иҷтимоӣ", d_soc, cat, r_soc, f"Категория: {cat}" if cat else "Категория дар система нест")

            # 4. GPA
            d_gpa = weights.get("academic_gpa", {})
            if d_gpa.get("enabled", True):
                gpa_val = float(a["gpa"]) if a.get("gpa") is not None else None
                r_gpa = None if gpa_val is None else ramp(gpa_val, float(d_gpa.get("min", 0)), float(d_gpa.get("max", 4)), d_gpa.get("direction", "higher_is_better"))
                add_component("academic_gpa", "Нишондиҳандаи таҳсил (GPA)", d_gpa, gpa_val, r_gpa, f"GPA: {gpa_val}" if gpa_val is not None else "GPA дар система нест")

            # 5. Course year
            d_course = weights.get("course_year", {})
            if d_course.get("enabled", True):
                c_str = str(a.get("course")) if a.get("course") is not None else None
                val_table = d_course.get("values", {})
                max_pts = float(d_course.get("max_points", 15))
                raw_pts = float(val_table.get(c_str, 0)) if c_str in val_table else (0.0 if c_str else None)
                r_course = None if raw_pts is None else (raw_pts / max_pts if max_pts > 0 else 0.0)
                add_component("course_year", "Курс", d_course, a.get("course"), r_course, f"Курси {c_str}" if c_str else "Курс маълум нест")

            tot_score = round(sum(c["points"] for c in components), 2)
            max_score = round(sum(c["max_points"] for c in components), 2)
            known_cnt = sum(1 for c in components if c["status"] == "OK")
            completeness = round(known_cnt / len(components), 2) if components else 0.0

            # Eligibility check
            elig_rules = rules.get("eligibility", {})
            failures = []
            if elig_rules.get("require_active_student", True) and a.get("student_status") != "active":
                failures.push("Донишҷӯ ҳолати фаъол надорад")
            if elig_rules.get("require_no_active_allocation", True) and a["student_id"] in allocated_students:
                failures.append("Донишҷӯ аллакай ҷойи фаъоли хобгоҳ дорад")
            if elig_rules.get("require_gender_known", True) and not a.get("gender"):
                failures.append("Ҷинс маълум нест (барои ҷудокунии биноҳо лозим)")
            eligible = len(failures) == 0

            rec_th = rules.get("recommend_thresholds", {})
            if not eligible:
                rec = "not_eligible"
            elif completeness < float(rules.get("min_data_completeness", 0.5)):
                rec = "insufficient_data"
            elif rec_th.get("allocate") is not None and tot_score >= float(rec_th["allocate"]):
                rec = "recommend_allocate"
            elif rec_th.get("waitlist") is not None and tot_score >= float(rec_th["waitlist"]):
                rec = "recommend_waitlist"
            else:
                rec = "recommend_review"

            name = f"{a.get('last_name') or ''} {a.get('first_name') or ''}".strip() or "Донишҷӯ"
            explanation = (
                f"{name} — холи умумӣ {tot_score} аз {max_score} (қоидаи v{policy.version}).\n"
                + "\n".join(f"• {c['label']}: {c['points']}/{c['max_points']} хол — {c['detail']}" for c in components)
                + f"\nМувофиқат: {'Мувофиқ аст' if eligible else '; '.join(failures)}."
            )

            results.append({
                "application_id": a["id"],
                "policy_id": policy.id,
                "policy_version": policy.version,
                "engine_version": ENGINE_VERSION,
                "total_score": Decimal(str(tot_score)),
                "max_score": Decimal(str(max_score)),
                "components": components,
                "eligibility": {"eligible": eligible, "failures": failures},
                "data_completeness": Decimal(str(completeness)),
                "unknown_fields": unknown_fields,
                "explanation": explanation,
                "recommendation": rec,
                "gender": a.get("gender"),
            })

        # Save scores and update applications
        for r in results:
            del_stmt = delete(DormApplicationScore).where(DormApplicationScore.application_id == r["application_id"])
            await db.execute(del_stmt)

            score_row = DormApplicationScore(
                id=uuid.uuid4(),
                application_id=r["application_id"],
                policy_id=r["policy_id"],
                policy_version=r["policy_version"],
                engine_version=r["engine_version"],
                total_score=r["total_score"],
                max_score=r["max_score"],
                components=r["components"],
                eligibility=r["eligibility"],
                data_completeness=r["data_completeness"],
                unknown_fields=r["unknown_fields"],
                explanation=r["explanation"],
                recommendation=r["recommendation"],
                fairness={},
                computed_at=now,
            )
            db.add(score_row)

            # Update priority_score on dorm_applications
            up_app = text("UPDATE dorm_applications SET priority_score = :pts, updated_at = :now WHERE id = :aid")
            await db.execute(up_app, {"pts": r["total_score"], "now": now, "aid": r["application_id"]})

        await db.commit()

        return DormPriorityScoreResponse(
            status="OK",
            policy_ready=True,
            scored=len(results),
            policy_version=policy.version,
            engine_version=ENGINE_VERSION,
            geospatial={"resolved": geo_ok_count, "unknown": geo_unknown_count},
            fairness={"deterministic": True, "scored_cohort": len(results)},
        )

    @staticmethod
    async def create_allocation(db: AsyncSession, payload: DormAllocationCreate) -> DormAllocation:
        bed_id = uuid.UUID(str(payload.bed_id))
        st_id = uuid.UUID(str(payload.student_id))
        app_id = uuid.UUID(str(payload.application_id))

        # Ensure bed is available
        bed_stmt = select(DormBed).where(DormBed.id == bed_id)
        bed = (await db.execute(bed_stmt)).scalars().first()
        if not bed or bed.status != "available":
            raise ConflictException("Ин кат холӣ нест")

        alloc = DormAllocation(
            id=uuid.uuid4(),
            application_id=app_id,
            student_id=st_id,
            bed_id=bed_id,
            start_date=payload.start_date,
            end_date=payload.end_date,
            is_active=True,
            notes=payload.notes,
        )
        db.add(alloc)

        # Mark bed occupied
        bed.status = "occupied"

        # Update application status
        up_app = text("UPDATE dorm_applications SET status = 'allocated', updated_at = now() WHERE id = :aid")
        await db.execute(up_app, {"aid": app_id})

        await db.commit()
        await db.refresh(alloc)
        return alloc
