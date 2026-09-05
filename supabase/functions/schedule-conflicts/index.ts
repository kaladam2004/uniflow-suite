// Real faculty-wide Conflict Center — computed from the live schedule_lessons
// table (not a demo/mock list). Surfaces every kind of conflict a vice_dean
// can actually act on: teacher/room/group double-booking, teacher_availability
// violations, room-type mismatches, and room-capacity overflows.
// Input:  { faculty_id, semester_id }
// Output: { conflicts: Conflict[], summary: { hard: number, warning: number } }
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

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

type Kind = "lecture" | "seminar" | "lab";
type RoomType = "lecture" | "seminar" | "laboratory" | "computer" | "sport" | "other";

function roomTypeMatch(roomType: RoomType, kind: string): boolean {
  switch (kind) {
    case "lecture": return roomType === "lecture";
    case "lab":     return roomType === "laboratory" || roomType === "computer";
    case "seminar": return roomType === "lecture" || roomType === "seminar";
    default: return true;
  }
}

interface LessonRow {
  id: string; group_id: string; teacher_id: string; classroom_id: string | null;
  subject_id: string; weekday: string; time_slot_id: string; week_type: string; lesson_kind: string;
}

interface Conflict {
  type: "teacher_double_booking" | "room_double_booking" | "group_double_booking"
      | "availability_violation" | "room_type_mismatch" | "room_capacity_exceeded";
  severity: "hard" | "warning";
  lesson_ids: string[];
  weekday: string;
  message_tg: string;
}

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

    const { faculty_id, semester_id } = await req.json();
    if (!faculty_id || !semester_id) return json({ error: "faculty_id ва semester_id лозиманд" }, 400);

    const { data: facultyGroupsRaw, error: fgErr } = await supabase
      .from("groups").select("id, name").eq("faculty_id", faculty_id).eq("is_active", true).is("deleted_at", null);
    if (fgErr) return json({ error: "Гурӯҳҳо хонда нашуданд", detail: fgErr.message }, 500);
    const facultyGroupIds = new Set((facultyGroupsRaw ?? []).map((g: { id: string }) => g.id));
    const groupNameById = new Map((facultyGroupsRaw ?? []).map((g: { id: string; name: string }) => [g.id, g.name]));
    if (facultyGroupIds.size === 0) return json({ conflicts: [], summary: { hard: 0, warning: 0 } });

    // ── Everyone's teachers who teach into this faculty this semester ──
    const { data: facultyLoads } = await supabase
      .from("teacher_loads").select("teacher_id").in("group_id", [...facultyGroupIds]).eq("semester_id", semester_id).is("deleted_at", null);
    const facultyTeacherIds = new Set((facultyLoads ?? []).map((l: { teacher_id: string }) => l.teacher_id));

    // ── All live lessons this semester (teacher/room can be double-booked across
    //    faculties, so we can't scope this query to just this faculty's groups) ──
    const { data: lessonsRaw, error: lessonsErr } = await supabase
      .from("schedule_lessons")
      .select("id, group_id, teacher_id, classroom_id, subject_id, weekday, time_slot_id, week_type, lesson_kind")
      .eq("semester_id", semester_id);
    if (lessonsErr) return json({ error: "Дарсҳо хонда нашуданд", detail: lessonsErr.message }, 500);
    const lessons = (lessonsRaw ?? []) as LessonRow[];

    // Only report a conflict if at least one side touches this faculty's groups or teachers.
    const touchesFaculty = (a: LessonRow, b?: LessonRow) =>
      facultyGroupIds.has(a.group_id) || facultyTeacherIds.has(a.teacher_id) ||
      (b ? facultyGroupIds.has(b.group_id) || facultyTeacherIds.has(b.teacher_id) : false);

    const conflicts: Conflict[] = [];
    const byKey = new Map<string, LessonRow[]>(); // "weekday:time_slot_id:week_type" -> lessons
    for (const l of lessons) {
      const key = `${l.weekday}:${l.time_slot_id}:${l.week_type}`;
      (byKey.get(key) ?? byKey.set(key, []).get(key)!).push(l);
    }

    for (const [, group] of byKey) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const a = group[i], b = group[j];
          if (!touchesFaculty(a, b)) continue;
          if (a.teacher_id === b.teacher_id) {
            conflicts.push({
              type: "teacher_double_booking", severity: "hard", lesson_ids: [a.id, b.id], weekday: a.weekday,
              message_tg: `Омӯзгор дар як вақт дар ду гурӯҳ (${groupNameById.get(a.group_id) ?? a.group_id} / ${groupNameById.get(b.group_id) ?? b.group_id})`,
            });
          }
          if (a.classroom_id && a.classroom_id === b.classroom_id) {
            conflicts.push({
              type: "room_double_booking", severity: "hard", lesson_ids: [a.id, b.id], weekday: a.weekday,
              message_tg: `Синфхона дар як вақт барои ду гурӯҳ (${groupNameById.get(a.group_id) ?? a.group_id} / ${groupNameById.get(b.group_id) ?? b.group_id})`,
            });
          }
          if (a.group_id === b.group_id) {
            conflicts.push({
              type: "group_double_booking", severity: "hard", lesson_ids: [a.id, b.id], weekday: a.weekday,
              message_tg: `Гурӯҳи ${groupNameById.get(a.group_id) ?? a.group_id} дар як вақт ду дарс дорад`,
            });
          }
        }
      }
    }

    // ── Room type + capacity checks (only for this faculty's own lessons) ──
    const facultyLessons = lessons.filter((l) => facultyGroupIds.has(l.group_id));
    const classroomIds = [...new Set(facultyLessons.map((l) => l.classroom_id).filter(Boolean))] as string[];
    const { data: classroomsRaw } = classroomIds.length
      ? await supabase.from("classrooms").select("id, building, number, type, capacity").in("id", classroomIds)
      : { data: [] as Array<{ id: string; building: string; number: string; type: RoomType; capacity: number }> };
    const classroomById = new Map((classroomsRaw ?? []).map((c) => [c.id, c]));

    const { data: studentsCountRaw } = await supabase
      .from("students").select("group_id").in("group_id", [...facultyGroupIds]).eq("status", "active").is("deleted_at", null);
    const groupSize = new Map<string, number>();
    for (const s of (studentsCountRaw ?? []) as Array<{ group_id: string }>) {
      groupSize.set(s.group_id, (groupSize.get(s.group_id) ?? 0) + 1);
    }

    for (const l of facultyLessons) {
      if (!l.classroom_id) continue;
      const room = classroomById.get(l.classroom_id);
      if (!room) continue;
      if (!roomTypeMatch(room.type, l.lesson_kind)) {
        conflicts.push({
          type: "room_type_mismatch", severity: "warning", lesson_ids: [l.id], weekday: l.weekday,
          message_tg: `Синфхона ${room.building}-${room.number} (${room.type}) барои дарси навъи "${l.lesson_kind}" мутобиқ нест`,
        });
      }
      const size = groupSize.get(l.group_id) ?? 0;
      if (size > room.capacity) {
        conflicts.push({
          type: "room_capacity_exceeded", severity: "warning", lesson_ids: [l.id], weekday: l.weekday,
          message_tg: `Синфхона ${room.building}-${room.number} (гунҷоиш ${room.capacity}) барои гурӯҳи ${groupNameById.get(l.group_id) ?? l.group_id} (${size} нафар) хурд аст`,
        });
      }
    }

    // ── teacher_availability hard-constraint check (only if the teacher declared any windows) ──
    const teacherIds = [...new Set(facultyLessons.map((l) => l.teacher_id))];
    const { data: availRaw } = teacherIds.length
      ? await supabase.from("teacher_availability").select("teacher_id, weekday, start_time, end_time").in("teacher_id", teacherIds)
      : { data: [] as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }> };
    const { data: slotsRaw } = await supabase.from("time_slots").select("id, start_time, end_time");
    const slotById = new Map((slotsRaw ?? []).map((s: { id: string; start_time: string; end_time: string }) => [s.id, s]));

    const availByTeacherDay = new Map<string, Array<{ start_time: string; end_time: string }>>();
    for (const a of (availRaw ?? []) as Array<{ teacher_id: string; weekday: string; start_time: string; end_time: string }>) {
      const key = `${a.teacher_id}:${a.weekday}`;
      (availByTeacherDay.get(key) ?? availByTeacherDay.set(key, []).get(key)!).push({ start_time: a.start_time, end_time: a.end_time });
    }

    const { data: profilesRaw } = teacherIds.length
      ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds)
      : { data: [] as Array<{ user_id: string; first_name: string | null; last_name: string | null }> };
    const teacherNameById = new Map((profilesRaw ?? []).map((p: { user_id: string; first_name: string | null; last_name: string | null }) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")]));

    for (const l of facultyLessons) {
      const windows = availByTeacherDay.get(`${l.teacher_id}:${l.weekday}`);
      if (!windows || windows.length === 0) continue; // no declared availability that day = unconstrained
      const slot = slotById.get(l.time_slot_id);
      if (!slot) continue;
      const fits = windows.some((w) => slot.start_time >= w.start_time && slot.end_time <= w.end_time);
      if (!fits) {
        conflicts.push({
          type: "availability_violation", severity: "hard", lesson_ids: [l.id], weekday: l.weekday,
          message_tg: `${teacherNameById.get(l.teacher_id) ?? l.teacher_id} дар ин вақт дастрасии эъломшуда надорад`,
        });
      }
    }

    const summary = {
      hard: conflicts.filter((c) => c.severity === "hard").length,
      warning: conflicts.filter((c) => c.severity === "warning").length,
    };

    return json({ conflicts, summary });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
