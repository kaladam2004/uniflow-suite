import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALL_ROLES = [
  "super_admin", "rector", "academic_council", "dean", "vice_dean",
  "head_of_department", "teacher", "curator", "student", "parent",
  "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin",
];

const TEMP_PASSWORD = "Demo1234!";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    // Seeding is always a privileged action: the caller must be signed in and
    // hold super_admin. There is no anonymous bootstrap branch — that allowed
    // anyone to mint a super_admin account.
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: roleCheck } = await admin
      .from("user_roles").select("role").eq("user_id", user.id).is("revoked_at", null);
    if (!(roleCheck ?? []).some((r) => r.role === "super_admin")) {
      return new Response(JSON.stringify({ error: "Only super_admin can seed demo data" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerUid: string = user.id;

    const log: string[] = [];
    const credentials: Array<{ role: string; email: string; password: string }> = [];

    // ---------- 1. FACULTY / DEPARTMENT / GROUP / CLASSROOM ----------
    const { data: faculty } = await admin.from("faculties").insert({
      code: "FCT", name_tg: "Факултети технологияи компютерӣ",
      name_ru: "Факультет компьютерных технологий",
      description: "Демо факултет",
    }).select().single();
    log.push(`Faculty: ${faculty?.id}`);

    const { data: dept } = await admin.from("departments").insert({
      code: "DEP-PROG", faculty_id: faculty!.id,
      name_tg: "Кафедраи барномасозӣ", name_ru: "Кафедра программирования",
    }).select().single();
    log.push(`Department: ${dept?.id}`);

    const { data: group } = await admin.from("groups").insert({
      code: "PR-101", name: "ПР-101", faculty_id: faculty!.id,
      course: 1, enrollment_year: 2024,
    }).select().single();
    log.push(`Group: ${group?.id}`);

    const { data: classroom } = await admin.from("classrooms").insert({
      building: "Корпуси 1", number: "201", type: "lecture",
      capacity: 60, faculty_id: faculty!.id,
    }).select().single();
    log.push(`Classroom: ${classroom?.id}`);

    // ---------- 2. ACADEMIC YEAR + SEMESTER ----------
    const { data: ay } = await admin.from("academic_years").insert({
      name: "2024-2025", start_date: "2024-09-01", end_date: "2025-06-30", is_current: true,
    }).select().single();
    log.push(`Academic year: ${ay?.id}`);

    const { data: sem } = await admin.from("semesters").insert({
      academic_year_id: ay!.id, type: "autumn",
      start_date: "2024-09-01", end_date: "2025-01-31", is_current: true,
      r1_start: "2024-10-15", r1_end: "2024-10-25",
      r2_start: "2024-12-01", r2_end: "2024-12-10",
      exam_start: "2025-01-10", exam_end: "2025-01-30",
    }).select().single();
    log.push(`Semester: ${sem?.id}`);

    // ---------- 3. SUBJECT ----------
    const { data: subject } = await admin.from("subjects").insert({
      code: "MATH-101", name_tg: "Математикаи олӣ", name_ru: "Высшая математика",
      department_id: dept!.id,
    }).select().single();
    log.push(`Subject: ${subject?.id}`);

    // ---------- 4. CREATE 15 USERS — ONE PER ROLE ----------
    const usersByRole: Record<string, string> = {};
    for (const role of ALL_ROLES) {
      const email = `${role.replace(/_/g, "")}@demo.uni`;
      // try to fetch existing
      const { data: existing } = await admin.auth.admin.listUsers();
      let uid = existing.users.find((u) => u.email === email)?.id;
      if (!uid) {
        const { data: created, error: ce } = await admin.auth.admin.createUser({
          email, password: TEMP_PASSWORD, email_confirm: true,
          user_metadata: { first_name: role, last_name: "Demo", locale: "tg" },
        });
        if (ce) { log.push(`createUser ${role} err: ${ce.message}`); continue; }
        uid = created.user!.id;
      }
      usersByRole[role] = uid;

      // ensure profile present
      await admin.from("profiles").upsert({
        user_id: uid, email, first_name: role, last_name: "Demo",
        locale: "tg", must_change_password: false,
      }, { onConflict: "user_id" });

      // ensure role
      const { data: rExists } = await admin.from("user_roles")
        .select("id").eq("user_id", uid).eq("role", role).is("revoked_at", null).maybeSingle();
      if (!rExists) {
        const scoped = ["dean", "vice_dean", "head_of_department", "curator", "teacher"].includes(role)
          ? { faculty_id: faculty!.id } : {};
        await admin.from("user_roles").insert({
          user_id: uid, role, granted_by: callerUid, ...scoped,
        });
      }

      credentials.push({ role, email, password: TEMP_PASSWORD });
    }
    log.push(`Created/verified ${ALL_ROLES.length} users`);

    // ---------- 5. CREATE STUDENT RECORD ----------
    const studentUid = usersByRole["student"];
    const { data: existingStud } = await admin.from("students")
      .select("id").eq("user_id", studentUid).maybeSingle();
    let studentId = existingStud?.id;
    if (!studentId) {
      const { data: stud } = await admin.from("students").insert({
        user_id: studentUid, student_id_number: "STU-2024-001",
        group_id: group!.id, faculty_id: faculty!.id, course: 1,
        study_form: "full_time", funding_type: "budget", admission_year: 2024,
      }).select().single();
      studentId = stud!.id;
    }
    log.push(`Student: ${studentId}`);

    // ---------- 6. SCHEDULE LESSON ----------
    const { data: timeSlot } = await admin.from("time_slots")
      .select("id").eq("slot_number", 1).single();
    const teacherUid = usersByRole["teacher"];

    const { data: existingLesson } = await admin.from("schedule_lessons")
      .select("id").eq("group_id", group!.id).eq("subject_id", subject!.id)
      .eq("teacher_id", teacherUid).maybeSingle();
    let lessonId = existingLesson?.id;
    if (!lessonId) {
      const { data: lesson } = await admin.from("schedule_lessons").insert({
        group_id: group!.id, subject_id: subject!.id, teacher_id: teacherUid,
        classroom_id: classroom!.id, semester_id: sem!.id,
        time_slot_id: timeSlot!.id, weekday: "mon",
        week_type: "weekly", lesson_kind: "lecture",
      }).select().single();
      lessonId = lesson!.id;
    }
    log.push(`Schedule lesson: ${lessonId}`);

    // ---------- 7. LESSON INSTANCE + ATTENDANCE + GRADE ----------
    const { data: existingInst } = await admin.from("lesson_instances")
      .select("id").eq("schedule_lesson_id", lessonId)
      .eq("lesson_date", "2024-10-07").maybeSingle();
    let instanceId = existingInst?.id;
    if (!instanceId) {
      const { data: inst } = await admin.from("lesson_instances").insert({
        schedule_lesson_id: lessonId, lesson_date: "2024-10-07",
        topic: "Лимит ва бефосилагӣ", is_held: true,
      }).select().single();
      instanceId = inst!.id;
    }

    await admin.from("attendance").upsert({
      lesson_instance_id: instanceId, student_id: studentId,
      status: "present", recorded_by: teacherUid,
    }, { onConflict: "lesson_instance_id,student_id" });

    await admin.from("current_grades").insert({
      lesson_instance_id: instanceId, student_id: studentId,
      grade: 85, kind: "oral", weight: 1.0, recorded_by: teacherUid,
    });
    log.push(`Lesson instance + attendance + grade saved`);

    // ---------- 8. R1 + R2 RATINGS ----------
    for (const [kind, score] of [["R1", 85], ["R2", 88]] as const) {
      await admin.from("ratings").upsert({
        student_id: studentId, subject_id: subject!.id, semester_id: sem!.id,
        group_id: group!.id, teacher_id: teacherUid,
        kind, score,
      }, { onConflict: "student_id,subject_id,semester_id,kind" });
    }
    log.push(`R1=85, R2=88 saved`);

    // ---------- 9. EXAM + RESULT ----------
    const examinerUid = usersByRole["teacher"];
    const { data: existingExam } = await admin.from("exams")
      .select("id").eq("subject_id", subject!.id).eq("group_id", group!.id)
      .eq("semester_id", sem!.id).eq("session", "regular").maybeSingle();
    let examId = existingExam?.id;
    if (!examId) {
      const { data: exam } = await admin.from("exams").insert({
        subject_id: subject!.id, group_id: group!.id, semester_id: sem!.id,
        examiner_id: examinerUid, classroom_id: classroom!.id,
        exam_date: "2025-01-15T10:00:00Z", duration_minutes: 90,
        session: "regular", is_published: true,
      }).select().single();
      examId = exam!.id;
    }

    await admin.from("exam_results").upsert({
      exam_id: examId, student_id: studentId, score: 92,
      is_absent: false, recorded_by: examinerUid,
    }, { onConflict: "exam_id,student_id" });
    log.push(`Exam score = 92 saved`);

    // ---------- 10. VERIFY FINAL RESULT ----------
    const { data: finalRow } = await admin.from("final_results")
      .select("r1_score, r2_score, exam_score, final_score, letter_grade, is_passed")
      .eq("student_id", studentId).eq("subject_id", subject!.id)
      .eq("semester_id", sem!.id).maybeSingle();
    log.push(`FINAL RESULT: ${JSON.stringify(finalRow)}`);
    // Expected: ((85+88)/4 - 1) + (92/2 + 1) = 42.25 + 47 = 89.25 → letter B

    return new Response(JSON.stringify({
      ok: true, log, credentials,
      final_result: finalRow,
      formula: "((85+88)/4 - 1) + (92/2 + 1) = 42.25 + 47 = 89.25 → B",
    }, null, 2), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    // Internal detail stays in the server log only.
    console.error("seed-demo error:", e);
    return new Response(JSON.stringify({ error: "Амалиёт иҷро нашуд" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
