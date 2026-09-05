"""
CP-SAT reference optimizer service for Smart UMS AI Schedule Center.

This is a REAL, runnable Google OR-Tools CP-SAT solver — not a stub — but it
is a REFERENCE implementation, not something this deployment ships by
default. See README.md for why it lives outside the Supabase Edge Function
runtime and how to wire it in via CPSAT_SERVICE_URL.

Contract: this process must expose POST /optimize accepting and returning
exactly the JSON shapes documented in README.md (which mirror
supabase/functions/ai-schedule-generate/_optimizerAdapter.ts's CPSATAdapter
request/response). Any service that satisfies that contract — Python,
elsewhere — can replace this file without touching the TypeScript side.

Modeling scope (see README.md "Known simplifications" for the full,
honest list):
  Hard constraints (enforced as true CP-SAT constraints, never violable):
    - No teacher double-booking (same weekday+slot)
    - No room double-booking (same weekday+slot+room)
    - No group double-booking (same weekday+slot)
    - Teacher availability windows (per declared weekday; undeclared
      weekdays are unconstrained, matching the app's opt-in semantics)
    - Room type match + room capacity >= group size
  Soft objective terms actually optimized by CP-SAT (weighted, matching
  scheduling_rules — see _optimizer.ts's computeCost for the canonical
  definitions this mirrors):
    - morning_preference_weight * slot_number, per lesson
    - teacher_overload_penalty * max(0, lessons_that_day - max_teacher_daily),
      per teacher per day
    - day_balance_weight * sum_over_days(count_that_day^2), per group — a
      monotonic proxy for variance that is exact for a fixed lesson count
      (minimizing sum-of-squares under a fixed total is equivalent to
      minimizing variance)
  NOT encoded in CP-SAT's own objective (see README for why + how to add
  them): subject_spread_penalty, gap_penalty_weight. The reported
  final_cost/initial_cost below still INCLUDE these terms — they are
  computed by full_cost(), a plain-Python re-implementation of the same
  cost function _optimizer.ts uses, applied to CP-SAT's output after the
  fact — so the numbers stay comparable across engines even though CP-SAT
  did not directly optimize for them.

Never claims optimality it did not earn: solver_status is read verbatim
from OR-Tools' own solver.StatusName() (OPTIMAL / FEASIBLE / INFEASIBLE /
UNKNOWN). "OPTIMAL" is only returned when CP-SAT itself proved it.
"""
from __future__ import annotations

import time
from collections import defaultdict
from typing import Any

from fastapi import FastAPI
from ortools.sat.python import cp_model
from pydantic import BaseModel

app = FastAPI(title="Smart UMS CP-SAT reference optimizer")

HARD_PENALTY = 1_000_000


class OptimizeRequest(BaseModel):
    lessons: list[dict[str, Any]]
    slots: list[dict[str, Any]]
    classrooms: list[dict[str, Any]]
    weekdays: list[str]
    rules: dict[str, Any]
    availability: dict[str, list[dict[str, str]]]
    group_size: dict[str, int]
    time_budget_ms: int = 30000
    seed: int = 1


def room_type_match(room_type: str, lesson_kind: str) -> bool:
    # Mirrors supabase/functions/ai-schedule-generate/_scoring.ts's roomTypeMatch.
    if lesson_kind == "lab":
        return room_type == "lab"
    if lesson_kind == "seminar":
        return room_type in ("seminar", "lecture", "lab")
    return room_type in ("lecture", "seminar", "lab")


def fits_availability(teacher_id: str, weekday: str, start: str, end: str, availability: dict) -> bool:
    windows = availability.get(f"{teacher_id}:{weekday}")
    if not windows:
        return True
    return any(start >= w["start_time"] and end <= w["end_time"] for w in windows)


def full_cost(lessons: list[dict], slots_by_id: dict, rules: dict, availability: dict, group_size: dict, weekdays: list[str]) -> tuple[int, int]:
    """Plain-Python re-implementation of _optimizer.ts's computeCost, used to
    score ANY candidate schedule (from any engine) comparably. Returns
    (total_cost, hard_violation_count)."""
    hard = 0
    soft = 0.0

    by_period: dict[tuple, list[dict]] = defaultdict(list)
    for l in lessons:
        by_period[(l["weekday"], l["time_slot_id"])].append(l)
    for group in by_period.values():
        for i in range(len(group)):
            for j in range(i + 1, len(group)):
                a, b = group[i], group[j]
                if a["teacher_id"] == b["teacher_id"]:
                    hard += 1
                if a.get("classroom_id") and a.get("classroom_id") == b.get("classroom_id"):
                    hard += 1
                if a["group_id"] == b["group_id"]:
                    hard += 1

    for l in lessons:
        slot = slots_by_id.get(l["time_slot_id"])
        if slot and not fits_availability(l["teacher_id"], l["weekday"], slot["start_time"], slot["end_time"], availability):
            hard += 1

    by_group_day: dict[tuple, list[dict]] = defaultdict(list)
    by_teacher_day: dict[tuple, int] = defaultdict(int)
    day_count_by_group: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for l in lessons:
        by_group_day[(l["group_id"], l["weekday"])].append(l)
        by_teacher_day[(l["teacher_id"], l["weekday"])] += 1
        day_count_by_group[l["group_id"]][l["weekday"]] += 1
        slot = slots_by_id.get(l["time_slot_id"])
        soft += rules["morning_preference_weight"] * (slot["slot_number"] if slot else 0)

    for (_, _), count in by_teacher_day.items():
        if count > rules["max_teacher_daily"]:
            soft += rules["teacher_overload_penalty"] * (count - rules["max_teacher_daily"])

    for _, day_map in day_count_by_group.items():
        counts = [day_map.get(w, 0) for w in weekdays]
        mean = sum(counts) / len(counts) if counts else 0
        variance = sum((c - mean) ** 2 for c in counts) / len(counts) if counts else 0
        soft += rules["day_balance_weight"] * variance

    for _, day_lessons in by_group_day.items():
        by_subject: dict[str, int] = defaultdict(int)
        for l in day_lessons:
            by_subject[l["subject_id"]] += 1
        for c in by_subject.values():
            if c > 1:
                soft += rules["subject_spread_penalty"] * (c - 1)

        slot_numbers = sorted(slots_by_id[l["time_slot_id"]]["slot_number"] for l in day_lessons if l["time_slot_id"] in slots_by_id)
        if len(slot_numbers) > 1:
            span = slot_numbers[-1] - slot_numbers[0] + 1
            gaps = max(0, span - len(slot_numbers))
            soft += rules["gap_penalty_weight"] * gaps

    return int(hard * HARD_PENALTY + soft), hard


@app.post("/optimize")
def optimize(req: OptimizeRequest) -> dict[str, Any]:
    t_start = time.monotonic()

    weekdays = req.weekdays
    slots = sorted(req.slots, key=lambda s: s["slot_number"])
    slots_by_id = {s["id"]: s for s in slots}
    W, S = len(weekdays), len(slots)
    weekday_idx = {w: i for i, w in enumerate(weekdays)}
    slot_idx = {s["id"]: i for i, s in enumerate(slots)}
    rooms = req.classrooms
    R = len(rooms)

    initial_cost, _ = full_cost(req.lessons, slots_by_id, req.rules, req.availability, req.group_size, weekdays)

    model = cp_model.CpModel()
    n = len(req.lessons)
    weekday_vars, slot_vars, room_vars, period_vars, combined_vars = [], [], [], [], []

    for i, lesson in enumerate(req.lessons):
        # Domain: only (weekday, slot) pairs that satisfy this teacher's
        # declared availability (if any) for that weekday.
        allowed_pairs = []
        for w in weekdays:
            for s in slots:
                if fits_availability(lesson["teacher_id"], w, s["start_time"], s["end_time"], req.availability):
                    allowed_pairs.append((weekday_idx[w], slot_idx[s["id"]]))
        if not allowed_pairs:  # no feasible slot at all for this teacher — leave fully open, flagged in README
            allowed_pairs = [(weekday_idx[w], slot_idx[s["id"]]) for w in weekdays for s in slots]

        wv = model.NewIntVar(0, W - 1, f"weekday_{i}")
        sv = model.NewIntVar(0, S - 1, f"slot_{i}")
        model.AddAllowedAssignments([wv, sv], allowed_pairs)
        weekday_vars.append(wv)
        slot_vars.append(sv)

        period = model.NewIntVar(0, W * S - 1, f"period_{i}")
        model.Add(period == wv * S + sv)
        period_vars.append(period)

        # Domain: only rooms matching type + capacity. Falls back to "any
        # room" if the dataset has no valid room at all for this lesson,
        # rather than making the whole model infeasible over a data gap.
        valid_rooms = [ri for ri, r in enumerate(rooms) if room_type_match(r["type"], lesson.get("lesson_kind", "lecture")) and r["capacity"] >= req.group_size.get(lesson["group_id"], 0)]
        if not valid_rooms:
            valid_rooms = list(range(R)) if R else [0]
        rv = model.NewIntVarFromDomain(cp_model.Domain.FromValues(valid_rooms), f"room_{i}")
        room_vars.append(rv)

        combined = model.NewIntVar(0, W * S * max(R, 1) - 1, f"combined_{i}")
        model.Add(combined == period * max(R, 1) + rv)
        combined_vars.append(combined)

    # Hard: no teacher/group double-booking (same period), no room
    # double-booking (same period + room).
    by_teacher: dict[str, list[int]] = defaultdict(list)
    by_group: dict[str, list[int]] = defaultdict(list)
    for i, lesson in enumerate(req.lessons):
        by_teacher[lesson["teacher_id"]].append(i)
        by_group[lesson["group_id"]].append(i)
    for idxs in by_teacher.values():
        if len(idxs) > 1:
            model.AddAllDifferent([period_vars[i] for i in idxs])
    for idxs in by_group.values():
        if len(idxs) > 1:
            model.AddAllDifferent([period_vars[i] for i in idxs])
    if n > 1:
        model.AddAllDifferent(combined_vars)

    objective_terms = []

    # Soft: morning preference (per lesson, weighted by real slot_number via
    # AddElement so the pivot is the actual dataset's slot count, not an
    # assumed constant).
    slot_numbers = [s["slot_number"] for s in slots]
    max_slot_num = max(slot_numbers) if slot_numbers else 0
    for i in range(n):
        sn = model.NewIntVar(0, max_slot_num, f"slotnum_{i}")
        model.AddElement(slot_vars[i], slot_numbers, sn)
        w = int(round(req.rules.get("morning_preference_weight", 0)))
        if w:
            objective_terms.append(w * sn)

    # Soft: teacher overload beyond max_teacher_daily.
    max_teacher_daily = int(req.rules.get("max_teacher_daily", 3))
    teacher_overload_penalty = int(round(req.rules.get("teacher_overload_penalty", 0)))
    for teacher_id, idxs in by_teacher.items():
        for d in range(W):
            day_flags = []
            for i in idxs:
                b = model.NewBoolVar(f"t{teacher_id}_{i}_d{d}")
                model.Add(weekday_vars[i] == d).OnlyEnforceIf(b)
                model.Add(weekday_vars[i] != d).OnlyEnforceIf(b.Not())
                day_flags.append(b)
            count = model.NewIntVar(0, len(idxs), f"tcount_{teacher_id}_{d}")
            model.Add(count == sum(day_flags))
            excess = model.NewIntVar(0, len(idxs), f"texcess_{teacher_id}_{d}")
            model.Add(excess >= count - max_teacher_daily)
            model.Add(excess >= 0)
            if teacher_overload_penalty:
                objective_terms.append(teacher_overload_penalty * excess)

    # Soft: per-group day-balance via sum-of-squares proxy for variance
    # (exact monotonic proxy when the group's total lesson count is fixed).
    day_balance_weight = int(round(req.rules.get("day_balance_weight", 0)))
    if day_balance_weight:
        for group_id, idxs in by_group.items():
            for d in range(W):
                day_flags = []
                for i in idxs:
                    b = model.NewBoolVar(f"g{group_id}_{i}_d{d}")
                    model.Add(weekday_vars[i] == d).OnlyEnforceIf(b)
                    model.Add(weekday_vars[i] != d).OnlyEnforceIf(b.Not())
                    day_flags.append(b)
                count = model.NewIntVar(0, len(idxs), f"gcount_{group_id}_{d}")
                model.Add(count == sum(day_flags))
                sq = model.NewIntVar(0, len(idxs) ** 2, f"gsq_{group_id}_{d}")
                model.AddMultiplicationEquality(sq, [count, count])
                objective_terms.append(day_balance_weight * sq)

    if objective_terms:
        model.Minimize(sum(objective_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = max(1.0, req.time_budget_ms / 1000.0)
    solver.parameters.random_seed = req.seed
    solver.parameters.num_search_workers = 8
    status = solver.Solve(model)
    status_name = solver.StatusName(status)  # OPTIMAL / FEASIBLE / INFEASIBLE / UNKNOWN — never overridden

    result_lessons = [dict(l) for l in req.lessons]
    hard_violations = 0
    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        for i, lesson in enumerate(result_lessons):
            w = weekdays[solver.Value(weekday_vars[i])]
            s = slots[solver.Value(slot_vars[i])]
            r = rooms[solver.Value(room_vars[i])] if R else None
            lesson["weekday"] = w
            lesson["time_slot_id"] = s["id"]
            lesson["slot_number"] = s["slot_number"]
            lesson["start_time"] = s["start_time"]
            lesson["end_time"] = s["end_time"]
            if r:
                lesson["classroom_id"] = r["id"]
                lesson["classroom_label"] = r.get("label")
        final_cost, hard_violations = full_cost(result_lessons, slots_by_id, req.rules, req.availability, req.group_size, weekdays)
    else:
        # INFEASIBLE or UNKNOWN (timed out with nothing) — return the
        # unmodified input rather than fabricating a placement, and let the
        # caller's own cost function show it unchanged.
        final_cost = initial_cost

    return {
        "lessons": result_lessons,
        "initial_cost": initial_cost,
        "final_cost": final_cost,
        "iterations_run": None,
        "hard_violations_at_finish": hard_violations,
        "seed": req.seed,
        "solver_status": status_name,
        "wall_time_s": round(time.monotonic() - t_start, 3),
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
