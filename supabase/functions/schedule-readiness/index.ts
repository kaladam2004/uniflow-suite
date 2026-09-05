// Schedule Readiness Check — real curriculum coverage + teacher workload diagnostics.
// Never fabricates a number: every figure here is computed from teacher_loads,
// curriculum_subjects (via the group's EXPLICITLY configured curriculum_plan_id +
// curriculum_semester_number on group_schedule_configs — never guessed), and
// teacher_profiles.weekly_hours_limit / teacher_availability.
// Input:  { faculty_id, semester_id, group_id? }  (group_id narrows to one group)
// Output: { groups: GroupReadiness[], teacher_workload: TeacherWorkload[],
//           teachers_without_availability: {teacher_id, teacher_name}[] }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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

interface SubjectHours { lecture_hours: number; seminar_hours: number; lab_hours: number }

interface CoverageRow extends SubjectHours {
  subject_id: string;
  subject_name: string | null;
  required: SubjectHours | null; // null = subject not found in the curriculum at all
  status: "ok" | "under" | "over" | "misallocated" | "not_in_curriculum";
}

interface GroupReadiness {
  group_id: string;
  group_name: string;
  curriculum_configured: boolean;
  curriculum_plan_id: string | null;
  curriculum_semester_number: number | null;
  coverage: CoverageRow[];
  coverage_ok: boolean;
}

interface TeacherWorkload {
  teacher_id: string;
  teacher_name: string | null;
  assigned_hours_per_week: number;
  weekly_hours_limit: number | null;
  status: "ok" | "over" | "no_limit_configured";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id).is("revoked_at", null);
    if (!(roles ?? []).some((r: { role: string }) => ALLOWED_ROLES.includes(r.role))) {
      return json({ error: "Forbidden" }, 403);
    }

    const { faculty_id, semester_id, group_id } = await req.json();
    if (!faculty_id || !semester_id) {
      return json({ error: "faculty_id ва semester_id лозиманд" }, 400);
    }

    // ── Groups in scope ──
    let groupsQuery = supabase
      .from("groups")
      .select("id, name, faculty_id")
      .eq("faculty_id", faculty_id)
      .eq("is_active", true)
      .is("deleted_at", null);
    if (group_id) groupsQuery = groupsQuery.eq("id", group_id);
    const { data: groupsRaw, error: groupsErr } = await groupsQuery;
    if (groupsErr) return json({ error: "Гурӯҳҳо хонда нашуданд", detail: groupsErr.message }, 500);
    const groups = groupsRaw ?? [];
    if (groups.length === 0) return json({ groups: [], teacher_workload: [], teachers_without_availability: [] });
    const groupIds = groups.map((g: { id: string }) => g.id);

    // ── Per-group curriculum configuration (explicit, never inferred) ──
    const { data: configsRaw, error: configsErr } = await supabase
      .from("group_schedule_configs")
      .select("group_id, curriculum_plan_id, curriculum_semester_number")
      .eq("semester_id", semester_id)
      .in("group_id", groupIds);
    if (configsErr) return json({ error: "Танзимоти гурӯҳ хонда нашуд", detail: configsErr.message }, 500);
    const configByGroup = new Map((configsRaw ?? []).map((c: { group_id: string; curriculum_plan_id: string | null; curriculum_semester_number: number | null }) => [c.group_id, c]));

    // ── This faculty's teacher_loads for the semester (what's actually assigned) ──
    const { data: loadsRaw, error: loadsErr } = await supabase
      .from("teacher_loads")
      .select("id, teacher_id, subject_id, group_id, lecture_hours, seminar_hours, lab_hours, hours_per_week")
      .eq("semester_id", semester_id)
      .in("group_id", groupIds)
      .is("deleted_at", null);
    if (loadsErr) return json({ error: "Сарбории омӯзгорон хонда нашуд", detail: loadsErr.message }, 500);
    const loads = loadsRaw ?? [];

    // ── Curriculum requirements, fetched only for the plans actually configured ──
    const planIds = [...new Set(Array.from(configByGroup.values()).map((c) => c.curriculum_plan_id).filter(Boolean))] as string[];
    let curriculumSubjects: Array<{ curriculum_plan_id: string; subject_id: string; semester_number: number; lecture_hours: number; seminar_hours: number; lab_hours: number }> = [];
    if (planIds.length > 0) {
      const { data: csRaw, error: csErr } = await supabase
        .from("curriculum_subjects")
        .select("curriculum_plan_id, subject_id, semester_number, lecture_hours, seminar_hours, lab_hours")
        .in("curriculum_plan_id", planIds);
      if (csErr) return json({ error: "Нақшаи таълимӣ хонда нашуд", detail: csErr.message }, 500);
      curriculumSubjects = csRaw ?? [];
    }

    // ── Names ──
    const subjectIds = [...new Set([
      ...loads.map((l: { subject_id: string }) => l.subject_id),
      ...curriculumSubjects.map((c) => c.subject_id),
    ])];
    const teacherIds = [...new Set(loads.map((l: { teacher_id: string }) => l.teacher_id))];

    const [{ data: subjectsRaw }, { data: profilesRaw }] = await Promise.all([
      subjectIds.length ? supabase.from("subjects").select("id, name_tg").in("id", subjectIds) : Promise.resolve({ data: [] as { id: string; name_tg: string }[] }),
      teacherIds.length ? supabase.from("profiles").select("user_id, first_name, last_name, middle_name").in("user_id", teacherIds) : Promise.resolve({ data: [] as { user_id: string; first_name: string | null; last_name: string | null; middle_name: string | null }[] }),
    ]);
    const subjectNameById = new Map((subjectsRaw ?? []).map((s: { id: string; name_tg: string }) => [s.id, s.name_tg]));
    const teacherNameById = new Map((profilesRaw ?? []).map((p: { user_id: string; first_name: string | null; last_name: string | null; middle_name: string | null }) =>
      [p.user_id, [p.last_name, p.first_name, p.middle_name].filter(Boolean).join(" ") || null]));

    // ── Coverage per group ──
    const groupsOut: GroupReadiness[] = groups.map((g: { id: string; name: string }) => {
      const cfg = configByGroup.get(g.id);
      const configured = !!(cfg?.curriculum_plan_id && cfg?.curriculum_semester_number);
      const groupLoads = loads.filter((l: { group_id: string }) => l.group_id === g.id);

      const assignedBySubject = new Map<string, SubjectHours>();
      for (const l of groupLoads as Array<{ subject_id: string; lecture_hours: number; seminar_hours: number; lab_hours: number }>) {
        const cur = assignedBySubject.get(l.subject_id) ?? { lecture_hours: 0, seminar_hours: 0, lab_hours: 0 };
        cur.lecture_hours += l.lecture_hours ?? 0;
        cur.seminar_hours += l.seminar_hours ?? 0;
        cur.lab_hours += l.lab_hours ?? 0;
        assignedBySubject.set(l.subject_id, cur);
      }

      const requiredBySubject = new Map<string, SubjectHours>();
      if (configured) {
        for (const cs of curriculumSubjects) {
          if (cs.curriculum_plan_id === cfg!.curriculum_plan_id && cs.semester_number === cfg!.curriculum_semester_number) {
            requiredBySubject.set(cs.subject_id, {
              lecture_hours: cs.lecture_hours ?? 0,
              seminar_hours: cs.seminar_hours ?? 0,
              lab_hours: cs.lab_hours ?? 0,
            });
          }
        }
      }

      const subjectIdsForGroup = new Set([...assignedBySubject.keys(), ...requiredBySubject.keys()]);
      const coverage: CoverageRow[] = [...subjectIdsForGroup].map((subjectId) => {
        const assigned = assignedBySubject.get(subjectId) ?? { lecture_hours: 0, seminar_hours: 0, lab_hours: 0 };
        const required = requiredBySubject.get(subjectId) ?? null;
        let status: CoverageRow["status"] = "not_in_curriculum";
        if (required) {
          const exact = assigned.lecture_hours === required.lecture_hours
            && assigned.seminar_hours === required.seminar_hours
            && assigned.lab_hours === required.lab_hours;
          const totalAssigned = assigned.lecture_hours + assigned.seminar_hours + assigned.lab_hours;
          const totalRequired = required.lecture_hours + required.seminar_hours + required.lab_hours;
          // Equal totals but a different lecture/seminar/lab split is neither
          // "under" nor "over" — it's misallocated (e.g. an hour assigned as
          // lab that the curriculum actually calls for as lecture). Labeling
          // that "over" would tell a vice-dean to remove a lesson when the
          // real fix is to reassign an hour between kinds.
          status = exact
            ? "ok"
            : totalAssigned === totalRequired
              ? "misallocated"
              : totalAssigned < totalRequired
                ? "under"
                : "over";
        }
        return { subject_id: subjectId, subject_name: subjectNameById.get(subjectId) ?? null, ...assigned, required, status };
      });

      // Also surface curriculum subjects with ZERO teacher_loads at all (missing assignment).
      for (const [subjectId, required] of requiredBySubject) {
        if (!assignedBySubject.has(subjectId)) {
          coverage.push({
            subject_id: subjectId, subject_name: subjectNameById.get(subjectId) ?? null,
            lecture_hours: 0, seminar_hours: 0, lab_hours: 0, required, status: "under",
          });
        }
      }

      return {
        group_id: g.id,
        group_name: g.name,
        curriculum_configured: configured,
        curriculum_plan_id: cfg?.curriculum_plan_id ?? null,
        curriculum_semester_number: cfg?.curriculum_semester_number ?? null,
        coverage,
        coverage_ok: configured && coverage.every((c) => c.status === "ok"),
      };
    });

    // ── Teacher workload: ALL of that teacher's teacher_loads this semester,
    //    across every faculty/group — not just this one — vs their real limit. ──
    let teacherWorkload: TeacherWorkload[] = [];
    let teachersWithoutAvailability: Array<{ teacher_id: string; teacher_name: string | null }> = [];
    if (teacherIds.length > 0) {
      const { data: allLoadsForTeachers, error: allLoadsErr } = await supabase
        .from("teacher_loads")
        .select("teacher_id, hours_per_week")
        .eq("semester_id", semester_id)
        .in("teacher_id", teacherIds)
        .is("deleted_at", null);
      if (allLoadsErr) return json({ error: "Сарбории умумии омӯзгорон хонда нашуд", detail: allLoadsErr.message }, 500);

      const totalByTeacher = new Map<string, number>();
      for (const l of (allLoadsForTeachers ?? []) as Array<{ teacher_id: string; hours_per_week: number }>) {
        totalByTeacher.set(l.teacher_id, (totalByTeacher.get(l.teacher_id) ?? 0) + (l.hours_per_week ?? 0));
      }

      const { data: teacherProfiles, error: tpErr } = await supabase
        .from("teacher_profiles")
        .select("user_id, weekly_hours_limit")
        .in("user_id", teacherIds);
      if (tpErr) return json({ error: "Маълумоти омӯзгор хонда нашуд", detail: tpErr.message }, 500);
      const limitByTeacher = new Map((teacherProfiles ?? []).map((t: { user_id: string; weekly_hours_limit: number | null }) => [t.user_id, t.weekly_hours_limit]));

      teacherWorkload = teacherIds.map((tid) => {
        const assigned = totalByTeacher.get(tid) ?? 0;
        const limit = limitByTeacher.get(tid) ?? null;
        const status: TeacherWorkload["status"] = limit == null ? "no_limit_configured" : assigned > limit ? "over" : "ok";
        return { teacher_id: tid, teacher_name: teacherNameById.get(tid) ?? null, assigned_hours_per_week: assigned, weekly_hours_limit: limit, status };
      });

      // ── Informational only: teachers with zero declared availability windows ──
      const { data: availRows, error: availErr } = await supabase
        .from("teacher_availability")
        .select("teacher_id")
        .in("teacher_id", teacherIds);
      if (availErr) return json({ error: "Дастрасии омӯзгорон хонда нашуд", detail: availErr.message }, 500);
      const teachersWithAvailability = new Set((availRows ?? []).map((r: { teacher_id: string }) => r.teacher_id));
      teachersWithoutAvailability = teacherIds
        .filter((tid) => !teachersWithAvailability.has(tid))
        .map((tid) => ({ teacher_id: tid, teacher_name: teacherNameById.get(tid) ?? null }));
    }

    return json({ groups: groupsOut, teacher_workload: teacherWorkload, teachers_without_availability: teachersWithoutAvailability });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
