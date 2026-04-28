// AI Schedule Generator - Vice Dean tool
// Builds a constraint-aware weekly schedule preview using Lovable AI (gemini)
// Input: { group_id, semester_id, shift, weekdays[] }
// Output: { lessons: [...], notes, conflicts }
// Does NOT persist — Vice Dean reviews and saves manually.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
    if (!user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { group_id, semester_id, shift = "shift1", weekdays = ["mon","tue","wed","thu","fri"] } = await req.json();
    if (!group_id || !semester_id) {
      return new Response(JSON.stringify({ error: "group_id ва semester_id лозиманд" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Authorisation: only vice_dean / dean / head_of_department / super_admin / academic_council can use
    const { data: roles } = await supabase.from("user_roles").select("role").is("revoked_at", null);
    const allowed = ["super_admin","vice_dean","dean","head_of_department","academic_council","registrar"];
    if (!(roles ?? []).some((r: any) => allowed.includes(r.role))) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Pull constraints
    const slotNos = shift === "shift1" ? [1,2,3] : [4,5,6];
    const [{ data: slots, error: slotsError }, { data: classrooms, error: classroomsError }, { data: loadsRaw, error: loadsError }, { data: existing, error: existingError }] = await Promise.all([
      supabase.from("time_slots").select("id, slot_number, start_time, end_time").in("slot_number", slotNos).order("slot_number"),
      supabase.from("classrooms").select("id, building, number, type, capacity").eq("is_active", true).is("deleted_at", null),
      supabase.from("teacher_loads").select("id, teacher_id, subject_id, lecture_hours, seminar_hours, lab_hours, hours_per_week, status").eq("group_id", group_id).eq("semester_id", semester_id).is("deleted_at", null),
      supabase.from("schedule_lessons").select("teacher_id, classroom_id, weekday, time_slot_id").eq("semester_id", semester_id).neq("group_id", group_id),
    ]);

    const queryError = slotsError || classroomsError || loadsError || existingError;
    if (queryError) {
      return new Response(JSON.stringify({ error: "Маълумоти зарурӣ хонда нашуд", detail: queryError.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (!loadsRaw || loadsRaw.length === 0) {
      return new Response(JSON.stringify({ error: "Барои ин гурӯҳ teacher_loads нест. Аввал бор тақсим кунед." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const subjectIds = [...new Set(loadsRaw.map((l: any) => l.subject_id).filter(Boolean))];
    const teacherIds = [...new Set(loadsRaw.map((l: any) => l.teacher_id).filter(Boolean))];
    const [{ data: subjects, error: subjectsError }, { data: teacherProfiles, error: profilesError }] = await Promise.all([
      supabase.from("subjects").select("id, code, name_tg").in("id", subjectIds),
      supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds),
    ]);

    if (subjectsError || profilesError) {
      return new Response(JSON.stringify({ error: "Маълумоти фанҳо ё муаллимон хонда нашуд", detail: (subjectsError || profilesError)?.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const subjectsById = new Map((subjects ?? []).map((s: any) => [s.id, s]));
    const profilesByUserId = new Map((teacherProfiles ?? []).map((p: any) => [p.user_id, p]));
    const loads = loadsRaw.map((load: any) => ({
      ...load,
      subject: subjectsById.get(load.subject_id) ?? null,
      teacher: profilesByUserId.get(load.teacher_id) ?? null,
    }));

    const prompt = `Ту ҳамчун планировщики ҷадвали дарси донишгоҳ кор мекунӣ. Барои гурӯҳи ${group_id} ҷадвали ҳафтаина бо қоидаҳои зерин бисоз:
- Slots: ${JSON.stringify(slots)}
- Weekdays: ${JSON.stringify(weekdays)}
- Teacher loads (фан + муаллим): ${JSON.stringify(loads)}
- Synfхонaҳои фаъол: ${JSON.stringify(classrooms)}
- Ҷадвалҳои дигари ишғолшуда (teacher_id+classroom_id+weekday+time_slot_id): ${JSON.stringify(existing)}

Қоидаҳо:
1. Ҳар teacher_load бояд ҳадди ақал як маротиба истифода шавад.
2. Як муаллим/синфхона дар ҳамон вақт-рӯз набояд ишғол бошад (хам дохили ҷадвали нав ва ҳам бо мавҷудҳо).
3. Лексияҳо дар синфхонаҳои lecture, лабораторияҳо дар lab/computer.
4. Дарсҳоро дар weekdays ва slots баробар тақсим кун.

Ҷавоб танҳо JSON: { "lessons": [{ "weekday": "mon|tue|wed|thu|fri|sat", "time_slot_id": "uuid", "subject_id": "uuid", "teacher_id": "uuid", "classroom_id": "uuid", "lesson_kind": "lecture|seminar|lab" }], "notes": "матн", "conflicts": [] }`;

    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: "Ту планировщики ҷадвали донишгоҳ ҳастӣ. Ҷавоб қатъиян JSON-и тоза." },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (r.status === 429) return new Response(JSON.stringify({ error: "Лимит. Баъдтар кӯшиш кунед." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (r.status === 402) return new Response(JSON.stringify({ error: "Кредит тамом шуд." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!r.ok) {
      const t = await r.text();
      return new Response(JSON.stringify({ error: "AI error", detail: t }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await r.json();
    const txt = data.choices?.[0]?.message?.content ?? "{}";
    let parsed: any = {};
    try { parsed = JSON.parse(txt); } catch { parsed = { error: "Натиҷаи AI парс нашуд", raw: txt }; }

    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
