// Schedule Cell Validator
// Checks a single schedule cell for conflicts deterministically.
// Input: {
//   semester_id, group_id, weekday, time_slot_id,
//   subject_id, teacher_id, classroom_id?, lesson_kind?,
//   week_type?, exclude_lesson_id?
// }
// Output: {
//   ok: boolean,
//   conflicts: string[],
//   warnings: string[],
//   ai_advice?: string   -- optional, LLM-generated, only when conflicts exist
// }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiOperation } from "../_shared/aiLog.ts";
import { getConfiguredModel } from "../_shared/aiConfig.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// Same allowlist as ai-schedule-generate — anyone who may edit a schedule may validate a cell in it.
const ALLOWED_ROLES = [
  "super_admin", "vice_dean", "dean",
  "head_of_department", "academic_council", "registrar",
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .is("revoked_at", null);

    if (!(roles ?? []).some((r: { role: string }) => ALLOWED_ROLES.includes(r.role))) {
      return json({ error: "Forbidden" }, 403);
    }

    const body = await req.json();
    const {
      semester_id, group_id, weekday, time_slot_id,
      subject_id, teacher_id, classroom_id,
      lesson_kind = "lecture", week_type = "weekly",
      exclude_lesson_id,
    } = body ?? {};

    if (!semester_id || !group_id || !weekday || !time_slot_id) {
      return json({ ok: false, conflicts: ["Маълумоти заруриро пур кунед (рӯз, соат, гурӯҳ)"] }, 400);
    }
    if (!subject_id || !teacher_id) {
      return json({ ok: false, conflicts: ["Фан ва омӯзгор бояд интихоб шаванд"] });
    }

    // Existing lessons in same slot (other groups)
    let q = supabase
      .from("schedule_lessons")
      .select("id, group_id, teacher_id, classroom_id, subject_id")
      .eq("semester_id", semester_id)
      .eq("weekday", weekday)
      .eq("time_slot_id", time_slot_id)
      .eq("week_type", week_type);
    if (exclude_lesson_id) q = q.neq("id", exclude_lesson_id);
    const { data: clash, error: clashErr } = await q;
    if (clashErr) return json({ ok: false, conflicts: [clashErr.message] }, 500);

    const conflicts: string[] = [];
    const warnings: string[] = [];

    for (const c of clash ?? []) {
      if (c.teacher_id === teacher_id) {
        conflicts.push("Омӯзгор дар ҳамин рӯз ва соат бо гурӯҳи дигар банд аст");
      }
      if (classroom_id && c.classroom_id === classroom_id) {
        conflicts.push("Синфхона дар ҳамин рӯз ва соат банд аст");
      }
      if (c.group_id === group_id) {
        conflicts.push("Ин гурӯҳ дар ҳамин соат аллакай дарси дигар дорад");
      }
    }

    // Fetch subject and teacher for warnings
    const [{ data: subj }, { data: tProf }] = await Promise.all([
      supabase.from("subjects").select("code, name_tg").eq("id", subject_id).maybeSingle(),
      supabase.from("profiles").select("first_name, last_name").eq("user_id", teacher_id).maybeSingle(),
    ]);

    let teacherProfile = tProf;
    if (!teacherProfile) {
      const { data: teacherProfileRow, error: teacherProfileError } = await supabase
        .from("teacher_profiles")
        .select("profile:profiles(first_name, last_name)")
        .eq("user_id", teacher_id)
        .maybeSingle();
      if (teacherProfileError) {
        console.error("Failed to resolve teacher profile fallback:", teacherProfileError);
      }
      const rawProfile = teacherProfileRow?.profile as
        | { first_name: string | null; last_name: string | null }
        | { first_name: string | null; last_name: string | null }[]
        | null
        | undefined;
      teacherProfile = (Array.isArray(rawProfile) ? rawProfile[0] : rawProfile) ?? null;
    }

    if (!subj) warnings.push("Фан ёфт нашуд");
    if (!teacherProfile) warnings.push("Омӯзгор ёфт нашуд");

    // Optional AI advice (fail-silent, only when there's a real conflict to explain) —
    // same pattern already used and audited in ai-schedule-generate's ai_summary.
    let ai_advice: string | undefined;
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (apiKey && conflicts.length > 0) {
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
              {
                role: "system",
                content:
                  "Ту ёрдамчии ҷадвалбандӣ ҳастӣ. Дар 1-2 ҷумлаи кӯтоҳ бо забони тоҷикӣ роҳи ҳалли конфликтро пешниҳод кун (масалан вақт/ҳуҷра/омӯзгори дигар). Танҳо матн, без JSON.",
              },
              { role: "user", content: `Конфликтҳо: ${JSON.stringify(conflicts)}` },
            ],
          }),
        });
        if (aiResp.ok) {
          const j = await aiResp.json();
          ai_advice = j?.choices?.[0]?.message?.content?.trim() ?? undefined;
          await logAiOperation(admin, {
            userId: user.id, actorEmail: user.email, operation: "ai_schedule_cell_advice",
            model, tokensUsed: j.usage?.total_tokens, status: "success", durationMs: Date.now() - t0,
          });
        } else {
          await logAiOperation(admin, {
            userId: user.id, actorEmail: user.email, operation: "ai_schedule_cell_advice",
            model, status: "failed", errorMsg: `provider_${aiResp.status}`, durationMs: Date.now() - t0,
          });
        }
      } catch (aiErr) {
        await logAiOperation(admin, {
          userId: user.id, actorEmail: user.email, operation: "ai_schedule_cell_advice",
          model, status: "failed", errorMsg: aiErr instanceof Error ? aiErr.message : "unknown", durationMs: Date.now() - t0,
        });
      }
    }

    return json({
      ok: conflicts.length === 0,
      conflicts,
      warnings,
      ai_advice,
    });
  } catch (e) {
    return json({ ok: false, conflicts: [(e as Error).message] }, 500);
  }
});
