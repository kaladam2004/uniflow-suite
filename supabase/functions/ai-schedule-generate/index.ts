// Smart Schedule Generator — Vice Dean tool
// Deterministic Greedy CSP scheduler (no AI primary generation)
// Input:  { group_id, semester_id, weekdays[], slot_ids[]?, shift?, mode? }
// Output: { lessons, conflicts, conflict_messages, summary, ai_summary? }
// Does NOT persist — Vice Dean reviews and saves manually.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { runSmartScheduler } from "../_shared/scheduler/_scheduler.ts";
import type { Classroom, ExistingLesson, SchedulingRules, Slot, TeacherLoad, Weekday } from "../_shared/scheduler/_types.ts";
import { logAiOperation } from "../_shared/aiLog.ts";
import { getConfiguredModel } from "../_shared/aiConfig.ts";

// Fallback used only if the DB has no scheduling_rules rows at all (should not
// happen after the seed migration, but keeps this function from hard-failing).
const HARDCODED_FALLBACK_RULES: SchedulingRules = {
  max_teacher_daily: 3,
  max_group_daily: 4,
  shift1_slot_ids: [],
  shift2_slot_ids: [],
  day_balance_weight: 20,
  subject_spread_penalty: 40,
  teacher_overload_penalty: 12,
  morning_preference_weight: 5,
  gap_penalty_weight: 10,
  exact_room_match_bonus: 15,
};

const CORS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const ALLOWED_ROLES = [
  "super_admin", "vice_dean", "dean",
  "head_of_department", "academic_council", "registrar",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    // ── Auth ──
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    // ── Parse request ──
    const {
      group_id,
      semester_id,
      weekdays = ["mon", "tue", "wed", "thu", "fri"] as Weekday[],
      slot_ids,
      shift = "shift1",
      mode = "overwrite",
    } = await req.json();

    if (!group_id || !semester_id) {
      return json({ error: "group_id ва semester_id лозиманд" }, 400);
    }
    if (!["overwrite", "incremental"].includes(mode)) {
      return json({ error: "mode: 'overwrite' ё 'incremental' бошад" }, 400);
    }

    // ── Role check ──
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .is("revoked_at", null);

    if (!(roles ?? []).some((r: { role: string }) => ALLOWED_ROLES.includes(r.role))) {
      return json({ error: "Forbidden" }, 403);
    }

    // ── Group's faculty (needed to scope classrooms and per-faculty rules) ──
    const { data: groupRow, error: groupErr } = await supabase
      .from("groups")
      .select("id, faculty_id")
      .eq("id", group_id)
      .maybeSingle();
    if (groupErr || !groupRow) {
      return json({ error: "Гурӯҳ ёфт нашуд", detail: groupErr?.message }, 404);
    }
    const facultyId = groupRow.faculty_id as string;

    // ── Fetch all data in parallel ──
    const [
      { data: allSlots,     error: slotsErr },
      { data: classroomsRaw, error: roomsErr },
      { data: loadsRaw,     error: loadsErr },
      { data: existingRaw,  error: existingErr },
      { data: rulesRows,    error: rulesErr },
    ] = await Promise.all([
      supabase
        .from("time_slots")
        .select("id, slot_number, start_time, end_time")
        .order("slot_number"),
      // Faculty-scoped: this group's own faculty's rooms, plus shared
      // (faculty_id IS NULL) rooms. Previously fetched with no faculty filter
      // at all, which could place a group's lessons in another faculty's room.
      supabase
        .from("classrooms")
        .select("id, building, number, type, capacity, faculty_id")
        .eq("is_active", true)
        .is("deleted_at", null)
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`),
      supabase
        .from("teacher_loads")
        .select("id, teacher_id, subject_id, lecture_hours, seminar_hours, lab_hours, hours_per_week, status")
        .eq("group_id", group_id)
        .eq("semester_id", semester_id)
        .is("deleted_at", null),
      supabase
        .from("schedule_lessons")
        .select("teacher_id, classroom_id, weekday, time_slot_id, group_id")
        .eq("semester_id", semester_id),
      // Per-faculty scheduling_rules row if one exists, else the global default (faculty_id IS NULL).
      supabase
        .from("scheduling_rules")
        .select("max_teacher_daily, max_group_daily, shift1_slot_ids, shift2_slot_ids, day_balance_weight, subject_spread_penalty, teacher_overload_penalty, morning_preference_weight, gap_penalty_weight, exact_room_match_bonus")
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`)
        .order("faculty_id", { ascending: false, nullsFirst: false }), // faculty-specific row (non-null) first, global (null) last
    ]);

    if (slotsErr || roomsErr || loadsErr || existingErr || rulesErr) {
      const msg = (slotsErr ?? roomsErr ?? loadsErr ?? existingErr ?? rulesErr)!.message;
      return json({ error: "Маълумоти зарурӣ хонда нашуд", detail: msg }, 500);
    }

    if (!loadsRaw || loadsRaw.length === 0) {
      return json(
        { error: "Барои ин гурӯҳ teacher_loads нест. Аввал бор тақсим кунед." },
        400,
      );
    }

    const rules: SchedulingRules = (rulesRows && rulesRows[0]) ?? HARDCODED_FALLBACK_RULES;
    const warnings: string[] = [];
    if (!rulesRows || rulesRows.length === 0) {
      warnings.push("scheduling_rules холӣ буд — қоидаҳои пешфарзи муваққатӣ истифода шуданд");
    }

    // ── Dynamic slot filtering (no hardcoded shift-cutoff time) ──
    // Priority: explicit slot_ids → configured shift1/shift2_slot_ids → time-based fallback (flagged as a warning)
    // shift: "both" keeps the whole day open and lets the compactness term
    // decide, instead of forcing every lesson into one half of the day.
    const allSlotList: Slot[] = (allSlots ?? []) as Slot[];
    const s1Ids = Array.isArray(rules.shift1_slot_ids) ? rules.shift1_slot_ids : [];
    const s2Ids = Array.isArray(rules.shift2_slot_ids) ? rules.shift2_slot_ids : [];
    const shiftConfigured = s1Ids.length > 0 || s2Ids.length > 0;
    const slotShift: Record<string, "shift1" | "shift2"> = {};
    for (const s of allSlotList) {
      slotShift[s.id] = shiftConfigured
        ? (s1Ids.includes(s.id) ? "shift1" : s2Ids.includes(s.id) ? "shift2" : (s.start_time < "13:00:00" ? "shift1" : "shift2"))
        : (s.start_time < "13:00:00" ? "shift1" : "shift2");
    }
    if (!shiftConfigured) {
      warnings.push("Слотҳои сменаҳо конфигур нашудаанд (Танзимот) — тақсимот аз рӯи вақт (то 13:00 = сменаи 1) истифода шуд");
    }

    let selectedSlots: Slot[] = allSlotList;
    if (Array.isArray(slot_ids) && slot_ids.length > 0) {
      selectedSlots = selectedSlots.filter((s) => slot_ids.includes(s.id));
    } else if (shift === "shift1" || shift === "shift2") {
      selectedSlots = selectedSlots.filter((s) => slotShift[s.id] === shift);
    }
    if (selectedSlots.length === 0) {
      return json({ error: "Барои баст слотҳои дастрас нест" }, 400);
    }


    // ── Enrich loads with subject and teacher names ──
    const subjectIds = [...new Set(loadsRaw.map((l: { subject_id: string }) => l.subject_id).filter(Boolean))];
    const teacherIds = [...new Set(loadsRaw.map((l: { teacher_id: string }) => l.teacher_id).filter(Boolean))];

    const [{ data: subjects }, { data: profilesRaw }, { data: availabilityRaw }] = await Promise.all([
      supabase.from("subjects").select("id, code, name_tg").in("id", subjectIds),
      supabase.from("profiles").select("user_id, first_name, last_name, middle_name").in("user_id", teacherIds),
      teacherIds.length
        ? supabase.from("teacher_availability").select("teacher_id, weekday, start_time, end_time").in("teacher_id", teacherIds)
        : Promise.resolve({ data: [] as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }> }),
    ]);

    // key = `${teacher_id}:${weekday}` — a teacher with no rows for a weekday is
    // unconstrained that day (see fitsAvailability in _scheduler.ts).
    const availability: Record<string, { start_time: string; end_time: string }[]> = {};
    for (const a of (availabilityRaw ?? []) as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }>) {
      const key = `${a.teacher_id}:${a.weekday}`;
      (availability[key] ??= []).push({ start_time: a.start_time, end_time: a.end_time });
    }

    // Service-role fallback for teacher profiles blocked by RLS
    let profiles = profilesRaw ?? [];
    if (profiles.length < teacherIds.length) {
      const svcKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (svcKey) {
        const admin = createClient(Deno.env.get("SUPABASE_URL")!, svcKey);
        const { data: extra } = await admin
          .from("profiles")
          .select("user_id, first_name, last_name, middle_name")
          .in("user_id", teacherIds);
        if ((extra?.length ?? 0) > profiles.length) profiles = extra ?? [];
      }
    }

    const subjectById = new Map((subjects ?? []).map((s: { id: string; code: string; name_tg: string }) => [s.id, s]));
    const profileById = new Map(profiles.map((p: { user_id: string; first_name: string | null; last_name: string | null; middle_name: string | null }) => [p.user_id, p]));

    const loads: TeacherLoad[] = loadsRaw.map((l: {
      id: string; teacher_id: string; subject_id: string;
      lecture_hours: number; seminar_hours: number; lab_hours: number; hours_per_week: number;
    }) => {
      const subj = subjectById.get(l.subject_id);
      const prof = profileById.get(l.teacher_id);
      return {
        load_id:       l.id,
        teacher_id:    l.teacher_id,
        subject_id:    l.subject_id,
        subject_name:  subj?.name_tg ?? null,
        subject_code:  subj?.code ?? null,
        teacher_name:  prof
          ? [prof.last_name, prof.first_name, prof.middle_name].filter(Boolean).join(" ")
          : null,
        lecture_hours: l.lecture_hours ?? 0,
        seminar_hours: l.seminar_hours ?? 0,
        lab_hours:     l.lab_hours ?? 0,
        hours_per_week: l.hours_per_week ?? 0,
      };
    });

    const classrooms: Classroom[] = (classroomsRaw ?? []).map((c: {
      id: string; building: string; number: string; type: string; capacity: number;
    }) => ({
      id:       c.id,
      label:    `${c.building ?? ""}-${c.number ?? ""}`.replace(/^-|-$/, ""),
      type:     c.type as Classroom["type"],
      capacity: c.capacity,
    }));

    // Split existing lessons: other groups vs this group
    const existing: ExistingLesson[] = [];
    const groupExisting: ExistingLesson[] = [];
    for (const ex of (existingRaw ?? []) as Array<{
      teacher_id: string; classroom_id: string | null;
      weekday: string; time_slot_id: string; group_id: string;
    }>) {
      const entry: ExistingLesson = {
        teacher_id:   ex.teacher_id,
        classroom_id: ex.classroom_id,
        weekday:      ex.weekday,
        time_slot_id: ex.time_slot_id,
      };
      if (ex.group_id === group_id) groupExisting.push(entry);
      else existing.push(entry);
    }

    // ── Run Smart Scheduler ──
    const result = runSmartScheduler({
      loads,
      slots: selectedSlots,
      classrooms,
      weekdays: weekdays as Weekday[],
      existing,
      groupExisting,
      mode,
      rules,
      availability,
      slotShift,
      preferredShift: shift === "shift1" || shift === "shift2" ? shift : null,
    });

    // ── Optional AI summary (fail-silent, only when conflicts exist) ──
    let ai_summary: string | undefined;
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (apiKey && result.conflicts.length > 0) {
      const tAi0 = Date.now();
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const model = await getConfiguredModel(admin, "lovable", "google/gemini-3.7-flash-lite");
      try {
        const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content:
                  "Ту ёрдамчии ҷадвалбандӣ ҳастӣ. Дар 2-3 ҷумлаи кӯтоҳ бо забони тоҷикӣ сабабҳои ҳазфи дарсҳоро шарҳ деҳ ва роҳи ислоҳро пешниҳод кун. Танҳо матн, без JSON.",
              },
              {
                role: "user",
                content: `Ҳазфшудаҳо: ${JSON.stringify(result.conflict_messages)}`,
              },
            ],
          }),
        });
        if (aiResp.ok) {
          const j = await aiResp.json();
          ai_summary = j?.choices?.[0]?.message?.content?.trim() ?? undefined;
          await logAiOperation(admin, {
            userId: user.id, actorEmail: user.email, operation: "ai_schedule_conflict_summary",
            model, tokensUsed: j.usage?.total_tokens, status: "success", durationMs: Date.now() - tAi0,
          });
        } else {
          await logAiOperation(admin, {
            userId: user.id, actorEmail: user.email, operation: "ai_schedule_conflict_summary",
            model, status: "failed", errorMsg: `provider_${aiResp.status}`, durationMs: Date.now() - tAi0,
          });
        }
      } catch (aiErr) {
        // AI optional — fail silent for the caller, but still record it happened
        await logAiOperation(admin, {
          userId: user.id, actorEmail: user.email, operation: "ai_schedule_conflict_summary",
          model, status: "failed", errorMsg: aiErr instanceof Error ? aiErr.message : "unknown", durationMs: Date.now() - tAi0,
        });
      }
    }

    return json({ ...result, ai_summary, warnings });
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      500,
    );
  }
});
