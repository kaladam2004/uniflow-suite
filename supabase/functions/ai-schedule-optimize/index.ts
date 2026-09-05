// Optimizer entry point — Milestone 4 (local search) + hardening pass
// (pluggable engine via _optimizerAdapter.ts).
// Takes a baseline set of already-placed lessons (from ai-schedule-generate
// or ai-schedule-generate-faculty) and improves it in place. Default engine
// is in-process simulated annealing (see ../ai-schedule-generate/_optimizer.ts
// for the full design rationale, including why this is not literal Google
// OR-Tools). Optionally, engine: "cpsat" routes the same request to a real
// external CP-SAT service (see services/cpsat-optimizer/README.md) if
// CPSAT_SERVICE_URL is configured — fails loudly, never silently, if it
// isn't. Does NOT persist to schedule_lessons — the caller reviews and
// saves via the existing save_schedule_transaction RPC, same as every other
// generate flow.
// Input:  { faculty_id, semester_id, shift?, lessons: OptimizableLesson[],
//           engine?: "local_search" | "cpsat" | "auto" }  (default: local_search)
// Output: { lessons, initial_cost, final_cost, iterations_run,
//           hard_violations_at_finish, move_log, seed, engine, solver_status?,
//           ai_summary?, warnings }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type { OptimizableLesson } from "../ai-schedule-generate/_optimizer.ts";
import { resolveOptimizerAdapter, type OptimizerEngine } from "../ai-schedule-generate/_optimizerAdapter.ts";
import type { Classroom, Slot, SchedulingRules, OptimizerHyperparams, Weekday } from "../ai-schedule-generate/_types.ts";
import { logAiOperation } from "../_shared/aiLog.ts";
import { getConfiguredModel } from "../_shared/aiConfig.ts";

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

    const { faculty_id, semester_id, shift = "shift1", lessons, engine } = await req.json();
    const requestedEngine = (engine ?? "local_search") as OptimizerEngine | "auto";
    if (!faculty_id || !semester_id) return json({ error: "faculty_id ва semester_id лозиманд" }, 400);
    if (!Array.isArray(lessons) || lessons.length === 0) return json({ error: "lessons холӣ аст — аввал ҷадвали ибтидоӣ созед" }, 400);

    const groupIds = [...new Set((lessons as OptimizableLesson[]).map((l) => l.group_id))];
    const teacherIds = [...new Set((lessons as OptimizableLesson[]).map((l) => l.teacher_id))];

    const [
      { data: allSlots, error: slotsErr },
      { data: classroomsRaw, error: roomsErr },
      { data: rulesRows, error: rulesErr },
      { data: availabilityRaw, error: availErr },
      { data: studentsRaw, error: studentsErr },
    ] = await Promise.all([
      supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number"),
      supabase.from("classrooms").select("id, building, number, type, capacity")
        .eq("is_active", true).is("deleted_at", null).or(`faculty_id.eq.${faculty_id},faculty_id.is.null`),
      supabase.from("scheduling_rules")
        .select("max_teacher_daily, max_group_daily, shift1_slot_ids, shift2_slot_ids, day_balance_weight, subject_spread_penalty, teacher_overload_penalty, morning_preference_weight, gap_penalty_weight, exact_room_match_bonus, optimizer_time_budget_ms, optimizer_max_iterations, optimizer_initial_temp_factor, optimizer_cooling_rate")
        .or(`faculty_id.eq.${faculty_id},faculty_id.is.null`)
        .order("faculty_id", { ascending: false, nullsFirst: false }),
      teacherIds.length ? supabase.from("teacher_availability").select("teacher_id, weekday, start_time, end_time").in("teacher_id", teacherIds) : Promise.resolve({ data: [] as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }>, error: null }),
      groupIds.length ? supabase.from("students").select("group_id").in("group_id", groupIds).eq("status", "active").is("deleted_at", null) : Promise.resolve({ data: [] as Array<{ group_id: string }>, error: null }),
    ]);
    if (slotsErr || roomsErr || rulesErr || availErr || studentsErr) {
      const msg = (slotsErr ?? roomsErr ?? rulesErr ?? availErr ?? studentsErr)!.message;
      return json({ error: "Маълумоти зарурӣ хонда нашуд", detail: msg }, 500);
    }

    type RulesWithOptimizer = SchedulingRules & OptimizerHyperparams;
    const warnings: string[] = [];
    const rules: RulesWithOptimizer = (rulesRows && rulesRows[0]) ?? {
      ...HARDCODED_FALLBACK_RULES,
      optimizer_time_budget_ms: 20000, optimizer_max_iterations: 5000,
      optimizer_initial_temp_factor: 0.05, optimizer_cooling_rate: 0.995,
    };
    if (!rulesRows || rulesRows.length === 0) {
      warnings.push("scheduling_rules холӣ буд — қоидаҳои пешфарзи муваққатӣ истифода шуданд");
    }

    let selectedSlots: Slot[] = (allSlots ?? []) as Slot[];
    const configuredShiftIds = shift === "shift1" ? rules.shift1_slot_ids : rules.shift2_slot_ids;
    if (Array.isArray(configuredShiftIds) && configuredShiftIds.length > 0) {
      selectedSlots = selectedSlots.filter((s) => configuredShiftIds.includes(s.id));
    } else {
      warnings.push(`Слот-ҳои ${shift === "shift1" ? "сменаи 1" : "сменаи 2"} ҳанӯз конфигур нашудаанд — тақсимоти муваққатӣ аз рӯи вақт истифода шуд`);
      selectedSlots = selectedSlots.filter((s) => shift === "shift1" ? s.start_time < "13:00:00" : s.start_time >= "13:00:00");
    }
    if (selectedSlots.length === 0) {
      return json({ error: "Барои сменаи интихобшуда ягон слот дастрас нест — оптимизатсия иҷро нашуд" }, 400);
    }

    const classrooms: Classroom[] = (classroomsRaw ?? []).map((c: { id: string; building: string; number: string; type: string; capacity: number }) => ({
      id: c.id, label: `${c.building ?? ""}-${c.number ?? ""}`.replace(/^-|-$/, ""), type: c.type as Classroom["type"], capacity: c.capacity,
    }));

    const availability: Record<string, { start_time: string; end_time: string }[]> = {};
    for (const a of (availabilityRaw ?? []) as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }>) {
      const key = `${a.teacher_id}:${a.weekday}`;
      (availability[key] ??= []).push({ start_time: a.start_time, end_time: a.end_time });
    }

    const groupSize: Record<string, number> = {};
    for (const s of (studentsRaw ?? []) as Array<{ group_id: string }>) groupSize[s.group_id] = (groupSize[s.group_id] ?? 0) + 1;

    const weekdays = [...new Set((lessons as OptimizableLesson[]).map((l) => l.weekday))] as Weekday[];
    const seed = Math.floor(Math.random() * 2 ** 31); // fresh seed per run, stored below for reproducibility

    let adapter;
    try {
      adapter = resolveOptimizerAdapter(requestedEngine, warnings);
    } catch (adapterErr) {
      return json({ error: adapterErr instanceof Error ? adapterErr.message : "Optimizer adapter error" }, 400);
    }

    const result = await adapter.run({
      lessons: lessons as OptimizableLesson[],
      slots: selectedSlots, classrooms, weekdays, rules, availability, groupSize,
      seed, timeBudgetMs: rules.optimizer_time_budget_ms, maxIterations: rules.optimizer_max_iterations,
      initialTempFactor: rules.optimizer_initial_temp_factor, coolingRate: rules.optimizer_cooling_rate,
    });

    const startedAt = Date.now();
    const { error: insertErr } = await supabase.from("schedule_optimizer_runs").insert({
      faculty_id, semester_id, seed: result.seed, rules_snapshot: rules,
      iterations_run: result.iterations_run, initial_cost: result.initial_cost, final_cost: result.final_cost,
      hard_violations_at_finish: result.hard_violations_at_finish, move_log: result.move_log,
      duration_ms: Date.now() - startedAt, created_by: user.id,
      engine: result.engine, solver_status: result.solver_status ?? null,
    });
    if (insertErr) console.error("Failed to record optimizer run:", insertErr.message);

    // ── Optional AI narrative of the move log — never chooses placements ──
    let ai_summary: string | undefined;
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (apiKey && result.move_log.length > 0) {
      const t0 = Date.now();
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const model = await getConfiguredModel(admin, "lovable", "google/gemini-2.5-flash-lite");
      try {
        const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: "Ту ёрдамчии ҷадвалбандӣ ҳастӣ. Рӯи натиҷаи optimizer (на худат ҳал накун) дар 2-3 ҷумлаи кӯтоҳи тоҷикӣ шарҳ деҳ, ки чӣ беҳтар шуд. Танҳо матн." },
              { role: "user", content: `Арзиши ибтидоӣ: ${result.initial_cost}, арзиши ниҳоӣ: ${result.final_cost}, такрор: ${result.iterations_run}, ихтилофи ҷиддӣ дар охир: ${result.hard_violations_at_finish}` },
            ],
          }),
        });
        if (aiResp.ok) {
          const j = await aiResp.json();
          ai_summary = j?.choices?.[0]?.message?.content?.trim() ?? undefined;
          await logAiOperation(admin, { userId: user.id, actorEmail: user.email, operation: "ai_schedule_optimizer_summary", model, tokensUsed: j.usage?.total_tokens, status: "success", durationMs: Date.now() - t0 });
        }
      } catch (aiErr) {
        await logAiOperation(admin, { userId: user.id, actorEmail: user.email, operation: "ai_schedule_optimizer_summary", model, status: "failed", errorMsg: aiErr instanceof Error ? aiErr.message : "unknown", durationMs: Date.now() - t0 });
      }
    }

    return json({ ...result, ai_summary, warnings });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
