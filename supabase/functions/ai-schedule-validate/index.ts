// AI Schedule Cell Validator
// Replaces a single schedule cell and checks correctness with Lovable AI.
// Input: {
//   semester_id, group_id, weekday, time_slot_id,
//   subject_id, teacher_id, classroom_id?, lesson_kind?,
//   week_type?, exclude_lesson_id?
// }
// Output: {
//   ok: boolean,
//   conflicts: string[],
//   warnings: string[],
//   ai_advice?: string
// }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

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

    // Fetch context for AI
    const [{ data: subj }, { data: tProf }, { data: room }, { data: slot }, { data: grp }] = await Promise.all([
      supabase.from("subjects").select("code, name_tg").eq("id", subject_id).maybeSingle(),
      supabase.from("profiles").select("first_name, last_name").eq("user_id", teacher_id).maybeSingle(),
      classroom_id
        ? supabase.from("classrooms").select("building, number, type, capacity").eq("id", classroom_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from("time_slots").select("slot_number, start_time, end_time").eq("id", time_slot_id).maybeSingle(),
      supabase.from("groups").select("name, code, course").eq("id", group_id).maybeSingle(),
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
      teacherProfile = teacherProfileRow?.profile ?? null;
    }

    if (!subj) warnings.push("Фан ёфт нашуд");
    if (!teacherProfile) warnings.push("Омӯзгор ёфт нашуд");

    // Optional AI sanity check
    let ai_advice: string | undefined;
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (apiKey && conflicts.length === 0) {
      try {
        const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash-lite",
            messages: [
              {
                role: "system",
                content:
                  "Ту ёрдамчии ҷадвалбандии донишгоҳ ҳастӣ. Дар як ҷумлаи кӯтоҳ (то 20 калима) бо забони тоҷикӣ маслиҳат деҳ ё бигӯ ки ҳама чиз дуруст аст. Танҳо матн.",
              },
              {
                role: "user",
                content: JSON.stringify({
                  group: grp,
                  weekday,
                  slot,
                  subject: subj,
                  teacher: tProf,
                  room,
                  lesson_kind,
                  week_type,
                }),
              },
            ],
          }),
        });
        if (aiResp.ok) {
          const j = await aiResp.json();
          ai_advice = j?.choices?.[0]?.message?.content?.trim();
        }
      } catch (_) {
        // AI optional — fail silent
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
