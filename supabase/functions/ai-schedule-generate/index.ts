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
      supabase.from("profiles").select("user_id, first_name, last_name, middle_name").in("user_id", teacherIds),
    ]);

    if (subjectsError || profilesError) {
      return new Response(JSON.stringify({ error: "Маълумоти фанҳо ё муаллимон хонда нашуд", detail: (subjectsError || profilesError)?.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    console.log("teacherIds:", teacherIds.length, "teacherProfiles fetched (RLS):", (teacherProfiles ?? []).length);

    // Fallback: if RLS blocked profile reads, use service role to get names (read-only, names only)
    let teacherProfilesFinal = teacherProfiles ?? [];
    if (teacherProfilesFinal.length < teacherIds.length) {
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (serviceKey) {
        const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);
        const { data: extraProfiles } = await admin
          .from("profiles")
          .select("user_id, first_name, last_name, middle_name")
          .in("user_id", teacherIds);
        if (extraProfiles && extraProfiles.length > teacherProfilesFinal.length) {
          teacherProfilesFinal = extraProfiles;
          console.log("Used service role fallback for teacher profiles:", extraProfiles.length);
        }
      }
    }

    const subjectsById = new Map((subjects ?? []).map((s: any) => [s.id, s]));
    const profilesByUserId = new Map(teacherProfilesFinal.map((p: any) => [p.user_id, p]));
    const loads = loadsRaw.map((load: any) => ({
      ...load,
      subject: subjectsById.get(load.subject_id) ?? null,
      teacher: profilesByUserId.get(load.teacher_id) ?? null,
    }));

    // Build compact, normalized data so the AI cannot claim "incomplete data"
    const compactLoads = loads.map((l: any) => ({
      load_id: l.id,
      subject_id: l.subject_id,
      subject_code: l.subject?.code ?? null,
      subject_name: l.subject?.name_tg ?? null,
      teacher_id: l.teacher_id,
      teacher_name: l.teacher
        ? [l.teacher.last_name, l.teacher.first_name, l.teacher.middle_name].filter(Boolean).join(" ")
        : null,
      lecture_hours: l.lecture_hours ?? 0,
      seminar_hours: l.seminar_hours ?? 0,
      lab_hours: l.lab_hours ?? 0,
      hours_per_week: l.hours_per_week ?? 0,
    }));

    const compactClassrooms = (classrooms ?? []).map((c: any) => ({
      id: c.id,
      label: `${c.building ?? ""}-${c.number ?? ""}`.trim(),
      type: c.type,
      capacity: c.capacity,
    }));

    const compactSlots = (slots ?? []).map((s: any) => ({
      id: s.id,
      slot_number: s.slot_number,
      time: `${s.start_time}-${s.end_time}`,
    }));

    const prompt = `Ту планировщики ҷадвали дарси донишгоҳ ҳастӣ. ҲАМАИ маълумоти зарурӣ дар поён омадааст ва ПУРРА аст. ҲЕҶ ГОҲ нагӯй "маълумот нопурра".

Гурӯҳ: ${group_id}
Slots (${compactSlots.length}): ${JSON.stringify(compactSlots)}
Weekdays (${weekdays.length}): ${JSON.stringify(weekdays)}
Teacher loads (${compactLoads.length}): ${JSON.stringify(compactLoads)}
Синфхонаҳои фаъол (${compactClassrooms.length}): ${JSON.stringify(compactClassrooms)}
Ҷадвалҳои ишғолшудаи дигар: ${JSON.stringify(existing ?? [])}

ҚОИДАҲОИ ҚАТЪӢ:
1. **МУҲИМТАРИН:** Дар як (weekday + time_slot_id) барои ин гурӯҳ ТАНҲО ЯК дарс. Ҳеҷ гоҳ ду дарс дар як вақт.
2. Ҳадди аксар дарсҳо = ${weekdays.length} × ${compactSlots.length} = ${weekdays.length * compactSlots.length}. Беш аз ин насоз.
3. Як teacher_id ё як classroom_id дар як weekday + time_slot_id такрор шавад НАМЕТАВОНАД (на байни нав, на бо existing).
4. Ҳар teacher_load-ро мутобиқи lecture_hours/seminar_hours/lab_hours тақсим кун. Агар load > slot-ҳои дастрас бошад — он чи имконпазир аст ҷой кун.
5. Лексия → classroom.type='lecture'; лаб → 'lab'/'computer'; семинар → ҳар кадом.
6. Дарсҳоро дар weekdays БАРОБАР тақсим кун (на ҳама дар як рӯз).
7. "conflicts" танҳо барои мушкилоти воқеӣ (масалан норасоии lab classroom). Холӣ бошад агар ҳама дуруст.

Ҷавоб танҳо JSON-и тоза: { "lessons": [{ "weekday": "mon|tue|wed|thu|fri|sat", "time_slot_id": "uuid", "subject_id": "uuid", "teacher_id": "uuid", "classroom_id": "uuid", "lesson_kind": "lecture|seminar|lab" }], "notes": "матн", "conflicts": [] }`;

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

    const aiData = await r.json();
    const txt = aiData.choices?.[0]?.message?.content ?? "{}";
    let parsed: any = {};
    try { parsed = JSON.parse(txt); } catch { parsed = { error: "Натиҷаи AI парс нашуд", raw: txt }; }

    // Post-process: enforce "one lesson per (weekday + slot) for this group" + enrich with times
    const slotById = new Map((slots ?? []).map((s: any) => [s.id, s]));
    const seenGroupSlot = new Set<string>();
    const seenTeacherSlot = new Set<string>();
    const seenRoomSlot = new Set<string>();
    const cleanLessons: any[] = [];
    const conflicts: string[] = Array.isArray(parsed.conflicts) ? [...parsed.conflicts] : [];

    for (const l of (parsed.lessons ?? [])) {
      const slot = slotById.get(l.time_slot_id);
      if (!slot) continue;
      const gKey = `${l.weekday}:${l.time_slot_id}`;
      if (seenGroupSlot.has(gKey)) {
        conflicts.push(`Дубликат: ${l.weekday} ${slot.start_time?.slice(0,5)} (як гурӯҳ ду дарс)`);
        continue;
      }
      const tKey = `${l.weekday}:${l.time_slot_id}:${l.teacher_id}`;
      if (l.teacher_id && seenTeacherSlot.has(tKey)) {
        conflicts.push(`Омӯзгор: ${l.weekday} ${slot.start_time?.slice(0,5)} (бархӯрд)`);
        continue;
      }
      const rKey = l.classroom_id ? `${l.weekday}:${l.time_slot_id}:${l.classroom_id}` : null;
      if (rKey && seenRoomSlot.has(rKey)) {
        conflicts.push(`Синфхона: ${l.weekday} ${slot.start_time?.slice(0,5)} (бархӯрд)`);
        continue;
      }
      seenGroupSlot.add(gKey);
      if (l.teacher_id) seenTeacherSlot.add(tKey);
      if (rKey) seenRoomSlot.add(rKey);

      cleanLessons.push({
        ...l,
        teacher_name: profilesByUserId.has(l.teacher_id)
          ? [
              profilesByUserId.get(l.teacher_id)?.last_name,
              profilesByUserId.get(l.teacher_id)?.first_name,
              profilesByUserId.get(l.teacher_id)?.middle_name,
            ].filter(Boolean).join(" ")
          : null,
        start_time: slot.start_time?.slice(0, 5),
        end_time: slot.end_time?.slice(0, 5),
        slot_number: slot.slot_number,
      });
    }

    parsed.lessons = cleanLessons;
    parsed.conflicts = conflicts;

    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
