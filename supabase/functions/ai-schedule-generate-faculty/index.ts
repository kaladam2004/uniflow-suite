// Faculty-wide Smart Scheduler — Milestone 3.
// Runs the same CSP scheduler as ai-schedule-generate, but sequentially across
// EVERY active group in a faculty, sharing one growing busy-index (teacher/room)
// as it goes — so group 2 already knows about group 1's placements, group 3
// knows about 1+2, etc. This alone fixes most of the cross-group blindness a
// pure per-group loop has, ahead of the local-search optimizer (Milestone 4).
// Does NOT persist — the caller reviews per-group results and saves each one
// via the existing save_schedule_transaction RPC (same as the single-group flow).
// Input:  { faculty_id, semester_id, weekdays[], shift?, mode? }
// Output: { groups: PerGroupResult[], overall_summary, warnings }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { runSmartScheduler } from "../ai-schedule-generate/_scheduler.ts";
import type {
  Classroom, ExistingLesson, PlacedLesson, SchedulingRules, Slot, TeacherLoad, Weekday,
} from "../ai-schedule-generate/_types.ts";

const CORS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const ALLOWED_ROLES = [
  "super_admin", "vice_dean", "dean",
  "head_of_department", "academic_council", "registrar",
];

const HARDCODED_FALLBACK_RULES: SchedulingRules = {
  max_teacher_daily: 3, max_group_daily: 4, shift1_slot_ids: [], shift2_slot_ids: [],
  day_balance_weight: 20, subject_spread_penalty: 40, teacher_overload_penalty: 12,
  morning_preference_weight: 5, gap_penalty_weight: 10, exact_room_match_bonus: 15,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id).is("revoked_at", null);
    if (!(roles ?? []).some((r: { role: string }) => ALLOWED_ROLES.includes(r.role))) {
      return json({ error: "Forbidden" }, 403);
    }

    const {
      faculty_id, semester_id,
      weekdays = ["mon", "tue", "wed", "thu", "fri"] as Weekday[],
      shift = "shift1",
      mode = "overwrite",
    } = await req.json();
    if (!faculty_id || !semester_id) return json({ error: "faculty_id ва semester_id лозиманд" }, 400);
    if (!["overwrite", "incremental"].includes(mode)) return json({ error: "mode: 'overwrite' ё 'incremental' бошад" }, 400);
    if (!["shift1", "shift2", "both"].includes(shift)) return json({ error: "shift: 'shift1', 'shift2' ё 'both' бошад" }, 400);

    const { data: groupsRaw, error: groupsErr } = await supabase
      .from("groups").select("id, name, code").eq("faculty_id", faculty_id).eq("is_active", true).is("deleted_at", null);
    if (groupsErr) return json({ error: "Гурӯҳҳо хонда нашуданд", detail: groupsErr.message }, 500);
    const groups = groupsRaw ?? [];
    if (groups.length === 0) return json({ groups: [], overall_summary: { requested: 0, assigned: 0, dropped: 0 }, warnings: [] });
    const groupIds = groups.map((g: { id: string }) => g.id);

    const [
      { data: allSlots, error: slotsErr },
      { data: classroomsRaw, error: roomsErr },
      { data: allLoadsRaw, error: loadsErr },
      { data: existingRaw, error: existingErr },
      { data: rulesRows, error: rulesErr },
    ] = await Promise.all([
      supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number"),
      supabase.from("classrooms").select("id, building, number, type, capacity")
        .eq("is_active", true).is("deleted_at", null).or(`faculty_id.eq.${faculty_id},faculty_id.is.null`),
      supabase.from("teacher_loads")
        .select("id, teacher_id, subject_id, group_id, lecture_hours, seminar_hours, lab_hours, hours_per_week")
        .in("group_id", groupIds).eq("semester_id", semester_id).is("deleted_at", null),
      // Everyone ELSE's lessons this semester (other faculties + any group not in this run) — this
      // faculty's own groups are excluded since they're about to be regenerated fresh.
      supabase.from("schedule_lessons")
        .select("teacher_id, classroom_id, weekday, time_slot_id, group_id")
        .eq("semester_id", semester_id),
      supabase.from("scheduling_rules")
        .select("max_teacher_daily, max_group_daily, shift1_slot_ids, shift2_slot_ids, day_balance_weight, subject_spread_penalty, teacher_overload_penalty, morning_preference_weight, gap_penalty_weight, exact_room_match_bonus")
        .or(`faculty_id.eq.${faculty_id},faculty_id.is.null`)
        .order("faculty_id", { ascending: false, nullsFirst: false }),
    ]);
    if (slotsErr || roomsErr || loadsErr || existingErr || rulesErr) {
      const msg = (slotsErr ?? roomsErr ?? loadsErr ?? existingErr ?? rulesErr)!.message;
      return json({ error: "Маълумоти зарурӣ хонда нашуд", detail: msg }, 500);
    }

    const rules: SchedulingRules = (rulesRows && rulesRows[0]) ?? HARDCODED_FALLBACK_RULES;
    const warnings: string[] = [];
    if (!rulesRows || rulesRows.length === 0) warnings.push("scheduling_rules холӣ буд — қоидаҳои пешфарзи муваққатӣ истифода шуданд");

    // ── Two-shift slot model ─────────────────────────────────────────────
    // Every slot is classified into shift1 (morning) / shift2 (afternoon),
    // from scheduling_rules when configured and from the clock otherwise.
    // shift: "both" schedules across BOTH shifts and balances groups between
    // them, instead of dumping the whole university into one half-day.
    const allSlotList: Slot[] = (allSlots ?? []) as Slot[];
    const s1Ids = Array.isArray(rules.shift1_slot_ids) ? rules.shift1_slot_ids : [];
    const s2Ids = Array.isArray(rules.shift2_slot_ids) ? rules.shift2_slot_ids : [];
    const configured = s1Ids.length > 0 || s2Ids.length > 0;
    if (!configured) {
      warnings.push("Слотҳои сменаҳо конфигур нашудаанд — тақсимот аз рӯи вақт (то 13:00 = сменаи 1) истифода шуд");
    }
    const slotShift: Record<string, "shift1" | "shift2"> = {};
    for (const s of allSlotList) {
      slotShift[s.id] = configured
        ? (s1Ids.includes(s.id) ? "shift1" : s2Ids.includes(s.id) ? "shift2" : (s.start_time < "13:00:00" ? "shift1" : "shift2"))
        : (s.start_time < "13:00:00" ? "shift1" : "shift2");
    }
    const selectedSlots: Slot[] = shift === "both"
      ? allSlotList
      : allSlotList.filter((s) => slotShift[s.id] === shift);
    if (selectedSlots.length === 0) return json({ error: "Барои баст слотҳои дастрас нест" }, 400);

    const classrooms: Classroom[] = (classroomsRaw ?? []).map((c: { id: string; building: string; number: string; type: string; capacity: number }) => ({
      id: c.id, label: `${c.building ?? ""}-${c.number ?? ""}`.replace(/^-|-$/, ""), type: c.type as Classroom["type"], capacity: c.capacity,
    }));

    const allLoads = (allLoadsRaw ?? []) as Array<{ id: string; teacher_id: string; subject_id: string; group_id: string; lecture_hours: number; seminar_hours: number; lab_hours: number; hours_per_week: number }>;
    const teacherIds = [...new Set(allLoads.map((l) => l.teacher_id).filter(Boolean))];
    const subjectIds = [...new Set(allLoads.map((l) => l.subject_id).filter(Boolean))];

    const [{ data: subjects }, { data: profilesRaw }, { data: availabilityRaw }] = await Promise.all([
      subjectIds.length ? supabase.from("subjects").select("id, code, name_tg").in("id", subjectIds) : Promise.resolve({ data: [] as Array<{ id: string; code: string; name_tg: string }> }),
      teacherIds.length ? supabase.from("profiles").select("user_id, first_name, last_name, middle_name").in("user_id", teacherIds) : Promise.resolve({ data: [] as Array<{ user_id: string; first_name: string | null; last_name: string | null; middle_name: string | null }> }),
      teacherIds.length ? supabase.from("teacher_availability").select("teacher_id, weekday, start_time, end_time").in("teacher_id", teacherIds) : Promise.resolve({ data: [] as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }> }),
    ]);
    const subjectById = new Map((subjects ?? []).map((s: { id: string; code: string; name_tg: string }) => [s.id, s]));
    const profileById = new Map((profilesRaw ?? []).map((p: { user_id: string; first_name: string | null; last_name: string | null; middle_name: string | null }) => [p.user_id, p]));
    const availability: Record<string, { start_time: string; end_time: string }[]> = {};
    for (const a of (availabilityRaw ?? []) as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }>) {
      const key = `${a.teacher_id}:${a.weekday}`;
      (availability[key] ??= []).push({ start_time: a.start_time, end_time: a.end_time });
    }

    // Cross-faculty existing bookings (this faculty's own groups excluded — they're being regenerated).
    const groupIdSet = new Set(groupIds);
    const crossExisting: ExistingLesson[] = [];
    const groupExistingByGroup = new Map<string, ExistingLesson[]>();
    for (const ex of (existingRaw ?? []) as Array<{ teacher_id: string; classroom_id: string | null; weekday: string; time_slot_id: string; group_id: string }>) {
      const entry: ExistingLesson = { teacher_id: ex.teacher_id, classroom_id: ex.classroom_id, weekday: ex.weekday, time_slot_id: ex.time_slot_id };
      if (groupIdSet.has(ex.group_id)) {
        (groupExistingByGroup.get(ex.group_id) ?? groupExistingByGroup.set(ex.group_id, []).get(ex.group_id)!).push(entry);
      } else {
        crossExisting.push(entry);
      }
    }

    // Process most-constrained groups first (most teacher_loads rows = hardest to place later).
    const loadsByGroup = new Map<string, typeof allLoads>();
    for (const l of allLoads) (loadsByGroup.get(l.group_id) ?? loadsByGroup.set(l.group_id, []).get(l.group_id)!).push(l);
    const orderedGroups = [...groups].sort((a: { id: string }, b: { id: string }) =>
      (loadsByGroup.get(b.id)?.length ?? 0) - (loadsByGroup.get(a.id)?.length ?? 0));

    // Shared, growing busy-index across the whole faculty run.
    const sharedExisting: ExistingLesson[] = [...crossExisting];
    const perGroupResults: unknown[] = [];
    let totalRequested = 0, totalAssigned = 0, totalDropped = 0, totalGaps = 0;
    const shiftAssignedCount = { shift1: 0, shift2: 0 };
    const shiftLessonCount = { shift1: 0, shift2: 0 };

    for (const g of orderedGroups as Array<{ id: string; name: string; code: string }>) {
      const groupLoadsRaw = loadsByGroup.get(g.id) ?? [];
      if (groupLoadsRaw.length === 0) {
        perGroupResults.push({ group_id: g.id, group_name: g.name, skipped: true, reason: "no_teacher_loads", lessons: [], conflicts: [], summary: { requested: 0, assigned: 0, dropped: 0, coverage_pct: 0, by_kind: { lecture: 0, seminar: 0, lab: 0 } } });
        continue;
      }
      const loads: TeacherLoad[] = groupLoadsRaw.map((l) => {
        const subj = subjectById.get(l.subject_id);
        const prof = profileById.get(l.teacher_id);
        return {
          load_id: l.id, teacher_id: l.teacher_id, subject_id: l.subject_id,
          subject_name: subj?.name_tg ?? null, subject_code: subj?.code ?? null,
          teacher_name: prof ? [prof.last_name, prof.first_name, prof.middle_name].filter(Boolean).join(" ") : null,
          lecture_hours: l.lecture_hours ?? 0, seminar_hours: l.seminar_hours ?? 0, lab_hours: l.lab_hours ?? 0, hours_per_week: l.hours_per_week ?? 0,
        };
      });

      // Shift balancing: in "both" mode groups alternate between the morning
      // and afternoon shift (heaviest groups first), so neither shift is left
      // empty and room/teacher pressure is split across the whole day.
      const preferredShift: "shift1" | "shift2" | null = shift === "both"
        ? (shiftAssignedCount.shift1 <= shiftAssignedCount.shift2 ? "shift1" : "shift2")
        : shift as "shift1" | "shift2";
      if (shift === "both") shiftAssignedCount[preferredShift!]++;

      const result = runSmartScheduler({
        loads, slots: selectedSlots, classrooms, weekdays: weekdays as Weekday[],
        existing: sharedExisting, groupExisting: groupExistingByGroup.get(g.id) ?? [], mode, rules, availability,
        slotShift, preferredShift,
      });

      // Feed this group's placements into the shared index so the NEXT group already avoids them.
      for (const l of result.lessons as PlacedLesson[]) {
        sharedExisting.push({ teacher_id: l.teacher_id, classroom_id: l.classroom_id, weekday: l.weekday, time_slot_id: l.time_slot_id });
      }
      // Incremental mode: this group's KEPT pre-existing lessons must also become
      // visible to every later group in this run — otherwise group N+1 can double-book
      // a teacher/room against a lesson group N kept untouched (only newly placed
      // lessons were being propagated before this fix).
      if (mode === "incremental") {
        for (const l of groupExistingByGroup.get(g.id) ?? []) {
          sharedExisting.push(l);
        }
      }

      totalRequested += result.summary.requested;
      totalAssigned += result.summary.assigned;
      totalDropped += result.summary.dropped;
      totalGaps += result.summary.gap_total;
      shiftLessonCount.shift1 += result.summary.by_shift.shift1;
      shiftLessonCount.shift2 += result.summary.by_shift.shift2;
      perGroupResults.push({ group_id: g.id, group_name: g.name, group_code: g.code, skipped: false, assigned_shift: preferredShift, ...result });
    }

    return json({
      groups: perGroupResults,
      overall_summary: {
        requested: totalRequested, assigned: totalAssigned, dropped: totalDropped,
        coverage_pct: totalRequested > 0 ? Math.round((totalAssigned / totalRequested) * 100) : 0,
        groups_processed: orderedGroups.length,
        required_hours: totalRequested,
        scheduled_hours: totalAssigned,
        unscheduled: Math.max(0, totalRequested - totalAssigned),
        gap_total: totalGaps,
        by_shift: shiftLessonCount,
        shift_mode: shift,
        // Honest status: a greedy+compaction result is FEASIBLE / BEST FOUND —
        // never claimed optimal unless a solver proves optimality.
        solution_status: totalRequested > 0 && totalAssigned === totalRequested && totalGaps === 0
          ? "FEASIBLE_COMPLETE" : "BEST_FOUND",
      },
      warnings,
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
