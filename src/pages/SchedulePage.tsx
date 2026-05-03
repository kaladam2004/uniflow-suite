import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2, Wand2, Save, RotateCcw, GripVertical, AlertTriangle, History, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { LESSON_KINDS, WEEK_TYPES, useEnumLabels } from "@/lib/enums";
import { PremiumCard } from "@/components/ui/PremiumCard";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

type Weekday = Database["public"]["Enums"]["weekday"];
type WeekType = Database["public"]["Enums"]["week_type"];
type StudyShift = Database["public"]["Enums"]["study_shift"];
type LessonInsert = Database["public"]["Tables"]["schedule_lessons"]["Insert"];
type ScheduleConfigRow = Database["public"]["Tables"]["group_schedule_configs"]["Row"];
type ScheduleVersionRow = Database["public"]["Tables"]["schedule_versions"]["Row"];

type Slot = Database["public"]["Tables"]["time_slots"]["Row"];
type Group = Pick<Database["public"]["Tables"]["groups"]["Row"], "id" | "name" | "code" | "faculty_id">;
type Subject = Pick<Database["public"]["Tables"]["subjects"]["Row"], "id" | "code" | "name_tg" | "name_ru">;
type Classroom = Pick<Database["public"]["Tables"]["classrooms"]["Row"], "id" | "building" | "number">;
type Semester = Pick<Database["public"]["Tables"]["semesters"]["Row"], "id" | "type" | "is_current">;
type TeacherLoad = Pick<Database["public"]["Tables"]["teacher_loads"]["Row"], "teacher_id" | "subject_id" | "group_id" | "semester_id" | "lecture_hours" | "seminar_hours" | "lab_hours" | "hours_per_week">;
type LessonRow = Database["public"]["Tables"]["schedule_lessons"]["Row"];

interface TeacherProfile {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
}

interface ExistingLesson {
  id: string;
  weekday: Weekday;
  time_slot_id: string;
  week_type: WeekType;
  teacher_id: string;
  classroom_id: string | null;
  group_id: string;
}

interface GeneratedLesson {
  id: string;
  weekday: Weekday;
  time_slot_id: string;
  slot_number: number;
  start_time: string;
  end_time: string;
  subject_id: string;
  subject_label: string;
  teacher_id: string;
  teacher_label: string;
  classroom_id: string | null;
  classroom_label: string;
  lesson_kind: typeof LESSON_KINDS[number];
  week_type: WeekType;
  subgroup: number | null;
  notes: string;
  status: "ok" | "conflict";
  conflicts: string[];
}

interface StudentBrief {
  id: string;
  group_id: string;
}

const WEEKDAY_ORDER: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat"];
const SHIFT_TEXT: Record<StudyShift, string> = {
  shift1: "Басти 1 · 08:00–14:00",
  shift2: "Басти 2 · 13:00–19:00",
};
const LESSON_KIND_SLOT_KEY: Array<typeof LESSON_KINDS[number]> = ["lecture", "seminar", "lab", "lecture", "seminar", "lab"];

// Shift 1: slots that START before 14:00 (08:00–13:xx)
// Shift 2: slots that START at 13:00 or later (13:00–18:xx)
function getShiftSlots(slots: Slot[], shift: StudyShift | "") {
  if (!shift) return [...slots].sort((a, b) => a.slot_number - b.slot_number);
  return slots
    .filter((slot) => {
      const h = parseInt(slot.start_time.slice(0, 2), 10);
      const m = parseInt(slot.start_time.slice(3, 5), 10);
      const minutes = h * 60 + m;
      if (shift === "shift1") return minutes < 14 * 60; // before 14:00
      if (shift === "shift2") return minutes >= 13 * 60; // 13:00 and later
      return true;
    })
    .sort((a, b) => a.slot_number - b.slot_number);
}

function formatTime(time: string) {
  return time.slice(0, 5);
}

function buildTeacherName(teacher?: TeacherProfile | null) {
  if (!teacher) return "Омӯзгор таъин нашудааст";
  return `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() || "Омӯзгор";
}

function hasTimeOverlap(start1: string, end1: string, start2: string, end2: string) {
  const toMinutes = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };
  const s1 = toMinutes(start1);
  const e1 = toMinutes(end1);
  const s2 = toMinutes(start2);
  const e2 = toMinutes(end2);
  return !(e1 <= s2 || e2 <= s1);
}

const KIND_COLORS: Record<string, { bg: string; border: string; badge: string; dot: string }> = {
  lecture:  { bg: "bg-blue-50",   border: "border-blue-200",  badge: "bg-blue-100 text-blue-700",    dot: "bg-blue-500" },
  seminar:  { bg: "bg-violet-50", border: "border-violet-200",badge: "bg-violet-100 text-violet-700", dot: "bg-violet-500" },
  lab:      { bg: "bg-emerald-50",border: "border-emerald-200",badge: "bg-emerald-100 text-emerald-700",dot: "bg-emerald-500" },
  practice: { bg: "bg-amber-50",  border: "border-amber-200", badge: "bg-amber-100 text-amber-700",   dot: "bg-amber-500" },
};
const kindColor = (k: string) => KIND_COLORS[k] ?? { bg: "bg-gray-50", border: "border-gray-200", badge: "bg-gray-100 text-gray-600", dot: "bg-gray-400" };

function SortableLessonCard({ lesson, onEdit }: { lesson: GeneratedLesson; onEdit: (lesson: GeneratedLesson) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: lesson.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const c = lesson.status === "conflict"
    ? { bg: "bg-red-50", border: "border-red-300", badge: "bg-red-100 text-red-700", dot: "bg-red-500" }
    : kindColor(lesson.lesson_kind);

  return (
    <button
      ref={setNodeRef}
      style={style}
      type="button"
      onClick={() => onEdit(lesson)}
      className={`w-full rounded-2xl border-2 ${c.border} ${c.bg} p-2.5 text-left transition-all hover:shadow-md hover:-translate-y-0.5 ${isDragging ? "opacity-40 shadow-xl scale-95" : ""}`}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0 flex items-start gap-2">
          <div className={`mt-0.5 shrink-0 h-2 w-2 rounded-full ${c.dot}`} />
          <div className="min-w-0">
            <div className="truncate text-[11px] font-bold text-gray-800 leading-tight">{lesson.subject_label}</div>
            <div className="truncate text-[10px] text-gray-500 mt-0.5">{lesson.teacher_label}</div>
            <div className="truncate text-[10px] text-gray-400">{lesson.classroom_label || "Ҳуҷра нест"}</div>
          </div>
        </div>
        <span {...attributes} {...listeners} onClick={(e) => e.stopPropagation()}
          className="shrink-0 p-0.5 text-gray-300 hover:text-gray-500 cursor-grab" aria-label="Move lesson">
          <GripVertical className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${c.badge}`}>{lesson.lesson_kind}</span>
        {lesson.week_type !== "weekly" && <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">{lesson.week_type}</span>}
        {lesson.status === "conflict" && <span className="text-[10px] bg-red-100 text-red-600 font-bold px-1.5 py-0.5 rounded-full">⚠ Конфликт</span>}
      </div>
      {lesson.conflicts.length > 0 && (
        <div className="mt-1 text-[10px] text-red-500 leading-tight">{lesson.conflicts[0]}</div>
      )}
    </button>
  );
}

export default function SchedulePage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, roles, hasAnyRole } = useAuth();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const canEdit = hasAnyRole(["super_admin", "dean", "vice_dean", "registrar"]);
  const isStudent = hasAnyRole(["student"]);
  const isParent = hasAnyRole(["parent"]);

  const [slots, setSlots] = useState<Slot[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [teacherLoads, setTeacherLoads] = useState<TeacherLoad[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [studentProfile, setStudentProfile] = useState<StudentBrief | null>(null);
  const [loading, setLoading] = useState(true);

  const [groupId, setGroupId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [shift, setShift] = useState<StudyShift | "">("");
  const [selectedWeekdays, setSelectedWeekdays] = useState<Record<Weekday, boolean>>({ mon: true, tue: true, wed: true, thu: true, fri: true, sat: false });
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [previewLessons, setPreviewLessons] = useState<GeneratedLesson[]>([]);
  const [previewErrors, setPreviewErrors] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [configRow, setConfigRow] = useState<ScheduleConfigRow | null>(null);
  const [versions, setVersions] = useState<ScheduleVersionRow[]>([]);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LessonRow | GeneratedLesson | null>(null);
  const [form, setForm] = useState({
    weekday: "mon" as Weekday,
    week_type: "weekly" as WeekType,
    time_slot_id: "",
    subject_id: "",
    teacher_id: "",
    classroom_id: "none",
    lesson_kind: "lecture",
    subgroup: "",
    notes: "",
  });

  const viceDeanFacultyIds = useMemo(
    () => roles.filter((role) => role.role === "vice_dean").map((role) => role.faculty_id).filter(Boolean),
    [roles],
  );

  const deanFacultyIds = useMemo(
    () => roles.filter((role) => role.role === "dean").map((role) => role.faculty_id).filter(Boolean),
    [roles],
  );

  const selectedDays = useMemo(() => WEEKDAY_ORDER.filter((day) => selectedWeekdays[day]), [selectedWeekdays]);
  const shiftSlots = useMemo(() => getShiftSlots(slots, shift), [slots, shift]);
  const todayKey = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()];

  // Slots shown in the grid: if shift selected use time-filtered slots,
  // otherwise show only slots that have at least one saved lesson (for student/parent view)
  const displaySlots = useMemo(() => {
    if (shift) return shiftSlots;
    if (lessons.length > 0) {
      const usedSlotIds = new Set(lessons.map((l) => l.time_slot_id));
      const used = slots.filter((s) => usedSlotIds.has(s.id));
      return used.length > 0 ? used.sort((a, b) => a.slot_number - b.slot_number) : slots.sort((a, b) => a.slot_number - b.slot_number);
    }
    return slots.sort((a, b) => a.slot_number - b.slot_number);
  }, [shift, shiftSlots, slots, lessons]);

  const subjectMap = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects]);
  const teacherMap = useMemo(() => new Map(teachers.map((teacher) => [teacher.user_id, teacher])), [teachers]);
  const classroomMap = useMemo(() => new Map(classrooms.map((classroom) => [classroom.id, classroom])), [classrooms]);
  const groupMap = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);

  const loadBase = async () => {
    setLoading(true);
    const groupQuery = supabase
      .from("groups")
      .select("id, name, code, faculty_id")
      .is("deleted_at", null)
      .eq("is_active", true)
      .order("name");

    // Faculty-scoped filtering: vice_dean sees their faculty, dean sees their faculty
    const isSuperUser = hasAnyRole(["super_admin", "rector", "registrar"]);
    const facultyFilter = !isSuperUser
      ? [...viceDeanFacultyIds, ...deanFacultyIds].filter(Boolean)
      : [];

    const filteredGroupQuery = facultyFilter.length > 0
      ? groupQuery.in("faculty_id", facultyFilter as string[])
      : groupQuery;

    const [slotsRes, groupsRes, subjectsRes, classroomsRes, semestersRes, profilesRes, roleRes, loadsRes, studentRes] = await Promise.all([
      supabase.from("time_slots").select("*").order("slot_number"),
      filteredGroupQuery,
      supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
      supabase.from("classrooms").select("id, building, number").is("deleted_at", null).eq("is_active", true).order("building"),
      supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }),
      supabase.from("profiles").select("user_id, first_name, last_name").is("deleted_at", null),
      supabase.from("user_roles").select("user_id, role").in("role", ["teacher", "head_of_department"]).is("revoked_at", null),
      supabase.from("teacher_loads").select("teacher_id, subject_id, group_id, semester_id, lecture_hours, seminar_hours, lab_hours, hours_per_week").is("deleted_at", null),
      isStudent ? supabase.from("students").select("id, group_id").eq("user_id", user!.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    ]);

    if (slotsRes.error || groupsRes.error || subjectsRes.error || classroomsRes.error || semestersRes.error || profilesRes.error || roleRes.error || loadsRes.error) {
      toast.error("Маълумот барои генератор пурра бор нашуд.");
    }

    const roleTeacherIds = new Set((roleRes.data ?? []).map((row) => row.user_id));
    setSlots((slotsRes.data ?? []) as Slot[]);
    setGroups((groupsRes.data ?? []) as Group[]);
    setSubjects((subjectsRes.data ?? []) as Subject[]);
    setClassrooms((classroomsRes.data ?? []) as Classroom[]);
    setSemesters((semestersRes.data ?? []) as Semester[]);
    setTeachers(((profilesRes.data ?? []) as TeacherProfile[]).filter((teacher) => roleTeacherIds.has(teacher.user_id)));
    setTeacherLoads((loadsRes.data ?? []) as TeacherLoad[]);

    const sems = (semestersRes.data ?? []) as Semester[];
    const currentSemester = sems.find((semester) => semester.is_current) ?? sems[0];
    if (currentSemester) setSemesterId((prev) => prev || currentSemester.id);

    if (studentRes.data) {
      setStudentProfile(studentRes.data as StudentBrief);
      setGroupId(studentRes.data.group_id);
    } else {
      const nextGroup = (groupsRes.data ?? [])[0] as Group | undefined;
      if (nextGroup) setGroupId((prev) => prev || nextGroup.id);
    }
    setLoading(false);
  };

  const loadLessons = async () => {
    if (!groupId || !semesterId) {
      setLessons([]);
      return;
    }
    const { data, error } = await supabase
      .from("schedule_lessons")
      .select("*")
      .eq("group_id", groupId)
      .eq("semester_id", semesterId)
      .order("weekday")
      .order("time_slot_id");
    if (error) toast.error(error.message);
    setLessons((data ?? []) as LessonRow[]);
  };

  const loadConfigAndVersions = async () => {
    if (!groupId || !semesterId) {
      setConfigRow(null);
      setVersions([]);
      return;
    }
    const [{ data: configData }, { data: versionData }] = await Promise.all([
      supabase.from("group_schedule_configs").select("*").eq("group_id", groupId).eq("semester_id", semesterId).maybeSingle(),
      supabase.from("schedule_versions").select("*").eq("group_id", groupId).eq("semester_id", semesterId).order("version_no", { ascending: false }),
    ]);
    setConfigRow(configData ?? null);
    setVersions((versionData ?? []) as ScheduleVersionRow[]);
    if (configData) {
      setShift(configData.shift);
      const initial: Record<Weekday, boolean> = { mon: false, tue: false, wed: false, thu: false, fri: false, sat: false };
      for (const weekday of configData.selected_weekdays ?? []) initial[weekday] = true;
      setSelectedWeekdays(initial);
    }
  };

  useEffect(() => {
    void loadBase();
  }, []);

  useEffect(() => {
    void loadLessons();
    void loadConfigAndVersions();
  }, [groupId, semesterId]);

  const teacherLoadsForContext = useMemo(() => {
    return teacherLoads.filter((load) => load.group_id === groupId && load.semester_id === semesterId);
  }, [teacherLoads, groupId, semesterId]);

  const existingLessons: ExistingLesson[] = useMemo(
    () => lessons.map((lesson) => ({
      id: lesson.id,
      weekday: lesson.weekday,
      time_slot_id: lesson.time_slot_id,
      week_type: lesson.week_type,
      teacher_id: lesson.teacher_id,
      classroom_id: lesson.classroom_id,
      group_id: lesson.group_id,
    })),
    [lessons],
  );

  const enrichLesson = (base: Omit<GeneratedLesson, "status" | "conflicts">): GeneratedLesson => ({
    ...base,
    status: "ok",
    conflicts: [],
  });

  const validateGeneratedLessons = (candidateLessons: GeneratedLesson[]): { lessons: GeneratedLesson[]; errors: string[] } => {
    const errors: string[] = [];
    const keyMap = new Set<string>();
    const teacherMapLocal = new Map<string, Set<string>>();
    const roomMapLocal = new Map<string, Set<string>>();

    for (const lesson of candidateLessons) {
      const lessonKey = `${lesson.weekday}_${lesson.time_slot_id}_${lesson.week_type}`;
      if (keyMap.has(lessonKey)) errors.push(`Дупликат: ${labels.weekday(lesson.weekday)} слот ${lesson.slot_number}`);
      keyMap.add(lessonKey);

      const teacherKeys = teacherMapLocal.get(lesson.teacher_id) ?? new Set<string>();
      if (teacherKeys.has(lessonKey)) errors.push(`Конфликти омӯзгор: ${lesson.teacher_label} · ${labels.weekday(lesson.weekday)} · ${lesson.slot_number}`);
      teacherKeys.add(lessonKey);
      teacherMapLocal.set(lesson.teacher_id, teacherKeys);

      if (lesson.classroom_id) {
        const roomKeys = roomMapLocal.get(lesson.classroom_id) ?? new Set<string>();
        if (roomKeys.has(lessonKey)) errors.push(`Конфликти синфхона: ${lesson.classroom_label} · ${labels.weekday(lesson.weekday)} · ${lesson.slot_number}`);
        roomKeys.add(lessonKey);
        roomMapLocal.set(lesson.classroom_id, roomKeys);
      }

      for (const existing of existingLessons) {
        if (overwriteExisting && existing.group_id === groupId) continue;
        const sameSlot = existing.weekday === lesson.weekday && existing.time_slot_id === lesson.time_slot_id && existing.week_type === lesson.week_type;
        if (!sameSlot) continue;
        if (existing.group_id === groupId) errors.push(`Ин гурӯҳ аллакай дар ${labels.weekday(lesson.weekday)} слот ${lesson.slot_number} ҷадвал дорад.`);
        if (existing.teacher_id === lesson.teacher_id) errors.push(`Омӯзгор ${lesson.teacher_label} аллакай дар ин вақт банд аст.`);
        if (existing.classroom_id && lesson.classroom_id && existing.classroom_id === lesson.classroom_id) errors.push(`Синфхона ${lesson.classroom_label} аллакай ишғол шудааст.`);
      }
    }

    for (let i = 0; i < candidateLessons.length; i += 1) {
      for (let j = i + 1; j < candidateLessons.length; j += 1) {
        const a = candidateLessons[i];
        const b = candidateLessons[j];
        if (a.classroom_id && b.classroom_id && a.classroom_id === b.classroom_id && a.weekday === b.weekday && a.week_type === b.week_type) {
          if (hasTimeOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) {
            errors.push(`Бархӯрди вақт дар ${a.classroom_label}: ${formatTime(a.start_time)} ва ${formatTime(b.start_time)}`);
          }
        }
      }
    }

    const decorated: GeneratedLesson[] = candidateLessons.map((lesson) => {
      const lessonErrors = errors.filter((error) => error.includes(lesson.teacher_label) || error.includes(lesson.classroom_label) || error.includes(`${labels.weekday(lesson.weekday)} слот ${lesson.slot_number}`));
      return {
        ...lesson,
        status: (lessonErrors.length > 0 ? "conflict" : "ok") as "conflict" | "ok",
        conflicts: lessonErrors,
      };
    });

    return { lessons: decorated, errors };
  };

  const buildPreview = () => {
    const configErrors: string[] = [];
    if (!groupId) configErrors.push("Гурӯҳ интихоб нашудааст.");
    if (!semesterId) configErrors.push("Семестр интихоб нашудааст.");
    if (!shift) configErrors.push("Баст интихоб нашудааст.");
    if (selectedDays.length === 0) configErrors.push("Ҳадди ақал 1 рӯз интихоб кунед.");
    if (selectedDays.length > 6) configErrors.push("Ҳадди аксар 6 рӯз иҷозат аст.");
    if (shiftSlots.length === 0) configErrors.push("Слотҳои баст ёфт нашуданд.");
    if (teacherLoadsForContext.length === 0) configErrors.push("Барои ин гурӯҳ/семестр teacher load ёфт нашуд.");
    if (subjects.length === 0 || teachers.length === 0 || classrooms.length === 0) configErrors.push("Маълумоти фан/омӯзгор/синфхона нопурра аст.");
    if (configErrors.length > 0) {
      setPreviewErrors(configErrors);
      setPreviewLessons([]);
      return;
    }

    const candidateLessons: GeneratedLesson[] = [];
    const availableRooms = classrooms.length > 0 ? classrooms : [];
    let roomCursor = 0;

    for (const weekday of selectedDays) {
      shiftSlots.forEach((slot, slotIndex) => {
        const load = teacherLoadsForContext[(slotIndex + candidateLessons.length) % teacherLoadsForContext.length];
        const subject = subjectMap.get(load.subject_id);
        const teacher = teacherMap.get(load.teacher_id);
        const room = availableRooms[roomCursor % availableRooms.length];
        roomCursor += 1;

        if (!subject || !teacher || !room) return;

        candidateLessons.push(
          enrichLesson({
            id: `${weekday}_${slot.id}_${load.subject_id}_${slotIndex}`,
            weekday,
            time_slot_id: slot.id,
            slot_number: slot.slot_number,
            start_time: slot.start_time,
            end_time: slot.end_time,
            subject_id: subject.id,
            subject_label: `${subject.code} — ${i18n.language === "ru" ? subject.name_ru : subject.name_tg}`,
            teacher_id: teacher.user_id,
            teacher_label: buildTeacherName(teacher),
            classroom_id: room.id,
            classroom_label: `${room.building}-${room.number}`,
            lesson_kind: LESSON_KIND_SLOT_KEY[slotIndex % LESSON_KIND_SLOT_KEY.length],
            week_type: "weekly",
            subgroup: null,
            notes: `Автогенератсия · ${SHIFT_TEXT[shift]}`,
          }),
        );
      });
    }

    const validated = validateGeneratedLessons(candidateLessons);
    setPreviewLessons(validated.lessons);
    setPreviewErrors(validated.errors);
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      buildPreview();
    } finally {
      setIsGenerating(false);
    }
  };

  const resetGenerator = () => {
    setPreviewLessons([]);
    setPreviewErrors([]);
    setOverwriteExisting(false);
    if (configRow) {
      setShift(configRow.shift);
      const initial: Record<Weekday, boolean> = { mon: false, tue: false, wed: false, thu: false, fri: false, sat: false };
      for (const day of configRow.selected_weekdays) initial[day] = true;
      setSelectedWeekdays(initial);
    } else {
      setShift("");
      setSelectedWeekdays({ mon: true, tue: true, wed: true, thu: true, fri: true, sat: false });
    }
  };

  const saveConfiguration = async () => {
    if (!groupId || !semesterId || !shift || selectedDays.length === 0) return;
    const payload: Database["public"]["Tables"]["group_schedule_configs"]["Insert"] = {
      group_id: groupId,
      semester_id: semesterId,
      shift,
      selected_weekdays: selectedDays,
      max_days: 6,
      lesson_duration_minutes: 50,
      break_duration_minutes: 10,
      created_by: configRow?.created_by ?? user?.id ?? null,
      updated_by: user?.id ?? null,
    };
    const { data, error } = await supabase.from("group_schedule_configs").upsert(payload, { onConflict: "group_id,semester_id" }).select().single();
    if (error) {
      toast.error(error.message);
      return null;
    }
    setConfigRow(data as ScheduleConfigRow);
    return data as ScheduleConfigRow;
  };

  const saveGeneratedSchedule = async () => {
    if (!previewLessons.length) {
      toast.error("Аввал ҷадвалро generate кунед.");
      return;
    }
    if (previewErrors.length > 0) {
      toast.error("Конфликтҳоро ҳал кунед, баъд save кунед.");
      return;
    }

    setIsSaving(true);
    try {
      const savedConfig = await saveConfiguration();
      if (!savedConfig) return;

      if (overwriteExisting) {
        const { error: deleteError } = await supabase.from("schedule_lessons").delete().eq("group_id", groupId).eq("semester_id", semesterId);
        if (deleteError) throw deleteError;
      }

      const payload: LessonInsert[] = previewLessons.map((lesson) => ({
        semester_id: semesterId,
        group_id: groupId,
        subject_id: lesson.subject_id,
        teacher_id: lesson.teacher_id,
        classroom_id: lesson.classroom_id,
        time_slot_id: lesson.time_slot_id,
        weekday: lesson.weekday,
        week_type: lesson.week_type,
        lesson_kind: lesson.lesson_kind,
        subgroup: lesson.subgroup,
        notes: lesson.notes,
      }));

      const { error: insertError } = await supabase.from("schedule_lessons").insert(payload);
      if (insertError) throw insertError;

      const versionNo = (versions[0]?.version_no ?? 0) + 1;
      const snapshot = previewLessons.map((lesson) => ({
        weekday: lesson.weekday,
        time_slot_id: lesson.time_slot_id,
        slot_number: lesson.slot_number,
        start_time: lesson.start_time,
        end_time: lesson.end_time,
        subject_id: lesson.subject_id,
        subject_label: lesson.subject_label,
        teacher_id: lesson.teacher_id,
        teacher_label: lesson.teacher_label,
        classroom_id: lesson.classroom_id,
        classroom_label: lesson.classroom_label,
        lesson_kind: lesson.lesson_kind,
        week_type: lesson.week_type,
        subgroup: lesson.subgroup,
        notes: lesson.notes,
      }));

      const versionPayload: Database["public"]["Tables"]["schedule_versions"]["Insert"] = {
        group_id: groupId,
        semester_id: semesterId,
        config_id: savedConfig.id,
        version_no: versionNo,
        shift: shift || null,
        selected_weekdays: selectedDays,
        generated_by: user?.id ?? null,
        save_mode: overwriteExisting ? "overwrite" : "append",
        snapshot,
        is_active: true,
      };

      const { data: versionData, error: versionError } = await supabase.from("schedule_versions").insert(versionPayload).select().single();
      if (versionError) throw versionError;

      await supabase.rpc("set_schedule_version_active", {
        p_group_id: groupId,
        p_semester_id: semesterId,
        p_version_id: versionData.id,
      });

      toast.success("Ҷадвал бомуваффақият сабт шуд.");
      setPreviewLessons([]);
      setPreviewErrors([]);
      await Promise.all([loadLessons(), loadConfigAndVersions()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Хатои номаълум";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const lessonCells = useMemo(() => {
    const map = new Map<string, LessonRow[]>();
    for (const lesson of lessons) {
      const key = `${lesson.weekday}_${lesson.time_slot_id}`;
      const list = map.get(key) ?? [];
      list.push(lesson);
      map.set(key, list);
    }
    return map;
  }, [lessons]);

  const previewCells = useMemo(() => {
    const map = new Map<string, GeneratedLesson[]>();
    for (const lesson of previewLessons) {
      const key = `${lesson.weekday}_${lesson.time_slot_id}`;
      const list = map.get(key) ?? [];
      list.push(lesson);
      map.set(key, list);
    }
    return map;
  }, [previewLessons]);

  const openCreate = (weekday: Weekday, timeSlotId: string) => {
    setEditing(null);
    setForm({
      weekday,
      week_type: "weekly",
      time_slot_id: timeSlotId,
      subject_id: subjects[0]?.id ?? "",
      teacher_id: teachers[0]?.user_id ?? "",
      classroom_id: classrooms[0]?.id ?? "none",
      lesson_kind: "lecture",
      subgroup: "",
      notes: "",
    });
    setOpen(true);
  };

  const openEdit = (lesson: LessonRow | GeneratedLesson) => {
    setEditing(lesson);
    setForm({
      weekday: lesson.weekday,
      week_type: lesson.week_type,
      time_slot_id: lesson.time_slot_id,
      subject_id: lesson.subject_id,
      teacher_id: lesson.teacher_id,
      classroom_id: lesson.classroom_id ?? "none",
      lesson_kind: lesson.lesson_kind,
      subgroup: lesson.subgroup?.toString() ?? "",
      notes: lesson.notes ?? "",
    });
    setOpen(true);
  };

  const persistManualLesson = async () => {
    if (!groupId || !semesterId) return;
    const payload: LessonInsert = {
      semester_id: semesterId,
      group_id: groupId,
      subject_id: form.subject_id,
      teacher_id: form.teacher_id,
      classroom_id: form.classroom_id === "none" ? null : form.classroom_id,
      time_slot_id: form.time_slot_id,
      weekday: form.weekday,
      week_type: form.week_type,
      lesson_kind: form.lesson_kind,
      subgroup: form.subgroup ? Number(form.subgroup) : null,
      notes: form.notes || null,
    };

    if (!payload.subject_id || !payload.teacher_id || !payload.time_slot_id) {
      toast.error("Фан, омӯзгор ва слот ҳатмӣ аст.");
      return;
    }

    const { error } = "status" in (editing ?? {})
      ? null as never
      : editing && "id" in editing
        ? await supabase.from("schedule_lessons").update(payload).eq("id", editing.id)
        : await supabase.from("schedule_lessons").insert(payload);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Дарс сабт шуд.");
    setOpen(false);
    await loadLessons();
  };

  const removeLesson = async (lessonId: string) => {
    const { error } = await supabase.from("schedule_lessons").delete().eq("id", lessonId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Дарс нест карда шуд.");
    await loadLessons();
  };

  const handlePreviewFormSave = () => {
    if (!editing || !("status" in editing)) {
      void persistManualLesson();
      return;
    }
    const updated = previewLessons.map((lesson) => lesson.id === editing.id ? {
      ...lesson,
      weekday: form.weekday,
      time_slot_id: form.time_slot_id,
      slot_number: slots.find((slot) => slot.id === form.time_slot_id)?.slot_number ?? lesson.slot_number,
      start_time: slots.find((slot) => slot.id === form.time_slot_id)?.start_time ?? lesson.start_time,
      end_time: slots.find((slot) => slot.id === form.time_slot_id)?.end_time ?? lesson.end_time,
      subject_id: form.subject_id,
      subject_label: (() => {
        const subject = subjectMap.get(form.subject_id);
        return subject ? `${subject.code} — ${i18n.language === "ru" ? subject.name_ru : subject.name_tg}` : lesson.subject_label;
      })(),
      teacher_id: form.teacher_id,
      teacher_label: buildTeacherName(teacherMap.get(form.teacher_id)),
      classroom_id: form.classroom_id === "none" ? null : form.classroom_id,
      classroom_label: form.classroom_id === "none" ? "" : `${classroomMap.get(form.classroom_id)?.building ?? ""}-${classroomMap.get(form.classroom_id)?.number ?? ""}`,
      lesson_kind: form.lesson_kind as typeof LESSON_KINDS[number],
      week_type: form.week_type,
      subgroup: form.subgroup ? Number(form.subgroup) : null,
      notes: form.notes,
    } : lesson);
    const validated = validateGeneratedLessons(updated);
    setPreviewLessons(validated.lessons);
    setPreviewErrors(validated.errors);
    setOpen(false);
  };

  const toggleAllWeekdays = () => {
    const allSelected = WEEKDAY_ORDER.every((weekday) => selectedWeekdays[weekday]);
    setSelectedWeekdays({ mon: !allSelected, tue: !allSelected, wed: !allSelected, thu: !allSelected, fri: !allSelected, sat: !allSelected });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const source = previewLessons.find((lesson) => lesson.id === active.id);
    const target = previewLessons.find((lesson) => lesson.id === over.id);
    if (!source || !target) return;

    const updated = previewLessons.map((lesson) => {
      if (lesson.id === source.id) {
        return {
          ...lesson,
          weekday: target.weekday,
          time_slot_id: target.time_slot_id,
          slot_number: target.slot_number,
          start_time: target.start_time,
          end_time: target.end_time,
        };
      }
      if (lesson.id === target.id) {
        return {
          ...lesson,
          weekday: source.weekday,
          time_slot_id: source.time_slot_id,
          slot_number: source.slot_number,
          start_time: source.start_time,
          end_time: source.end_time,
        };
      }
      return lesson;
    });

    const validated = validateGeneratedLessons(updated);
    setPreviewLessons(validated.lessons);
    setPreviewErrors(validated.errors);
  };

  const stats = useMemo(() => ({
    total: lessons.length,
    preview: previewLessons.length,
    conflicts: previewLessons.filter((lesson) => lesson.status === "conflict").length,
    selectedDays: selectedDays.length,
  }), [lessons.length, previewLessons, selectedDays.length]);

  const pageDescription = canEdit
    ? "Гурӯҳро интихоб кунед, баст ва рӯзҳоро таъин намоед, preview-ро бубинед ва баъд save кунед."
    : "Ҷадвали дарсии гурӯҳро дар формати равшан ва хонданӣ бинед.";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="smart-page-h1">Ҷадвали дарсӣ</h1>
          <p className="smart-page-subtitle">{pageDescription}</p>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={resetGenerator}
              className="flex items-center gap-2 border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors shadow-sm">
              <RotateCcw className="h-4 w-4" /> Аз нав
            </button>
            <button onClick={handleGenerate}
              disabled={isGenerating || !groupId || !semesterId || !shift || selectedDays.length === 0}
              className="flex items-center gap-2 border-2 border-[#1e3a8a] bg-white hover:bg-blue-50 text-[#1e3a8a] text-sm font-semibold px-4 py-2.5 rounded-2xl transition-colors disabled:opacity-40 shadow-sm">
              <Wand2 className="h-4 w-4" /> {isGenerating ? "Тайёр карда истодааст…" : "AI Тайёр кардан"}
            </button>
            <button onClick={saveGeneratedSchedule}
              disabled={isSaving || previewLessons.length === 0 || previewErrors.length > 0}
              className="flex items-center gap-2 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6] hover:opacity-90 text-white text-sm font-semibold px-5 py-2.5 rounded-2xl transition-all disabled:opacity-40 shadow-lg shadow-blue-900/20">
              <Save className="h-4 w-4" /> {isSaving ? "Сабт…" : "Захира кардан"}
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)] items-start">
        {/* Left: config sidebar */}
        <div className="space-y-6">
          <PremiumCard className="space-y-4">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Танзимот</p>

            {!isStudent && !isParent && (
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Гурӯҳ</Label>
                <Select value={groupId} onValueChange={setGroupId}>
                  <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue placeholder="Гурӯҳро интихоб кунед" /></SelectTrigger>
                  <SelectContent>
                    {groups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>{group.name} ({group.code})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(isStudent || isParent) && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-xs text-gray-400">Гурӯҳ</p>
                <p className="text-sm font-semibold text-gray-700 mt-0.5">{groupMap.get(groupId)?.name ?? "—"}</p>
              </div>
            )}

            <div>
              <Label className="text-xs text-gray-500 mb-1 block">Семестр</Label>
              <Select value={semesterId} onValueChange={setSemesterId}>
                <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue placeholder="Семестр" /></SelectTrigger>
                <SelectContent>
                  {semesters.map((semester) => (
                    <SelectItem key={semester.id} value={semester.id}>
                      {labels.semesterType(semester.type as never)} {semester.is_current ? "★" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {canEdit && (
              <>
                <div>
                  <Label className="text-xs text-gray-500 mb-1 block">Баст</Label>
                  <div className="grid gap-2 grid-cols-2">
                    {(["shift1", "shift2"] as StudyShift[]).map((shiftValue) => (
                      <button
                        key={shiftValue}
                        type="button"
                        onClick={() => setShift(shiftValue)}
                        className={`rounded-lg border p-2.5 text-left transition-colors ${shift === shiftValue ? "border-[#1e3a8a] bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}
                      >
                        <div className="text-sm font-semibold text-gray-700">{shiftValue === "shift1" ? "Басти 1" : "Басти 2"}</div>
                        <div className="mt-0.5 text-[10px] text-gray-400">
                          {shiftValue === "shift1" ? "08:00 – 14:00" : "13:00 – 19:00"}
                        </div>
                        <div className="mt-0.5 text-[9px] text-gray-300">
                          {shiftValue === "shift1" ? "Слотҳо то соати 14" : "Слотҳо аз соати 13"}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-xs text-gray-500">Рӯзҳои дарсӣ</Label>
                    <button onClick={toggleAllWeekdays} className="text-xs text-[#1e3a8a] hover:underline">Ҳама</button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {WEEKDAY_ORDER.map((weekday) => (
                      <label key={weekday} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${selectedWeekdays[weekday] ? "border-[#1e3a8a] bg-blue-50 text-[#1e3a8a] font-medium" : "border-gray-200 text-gray-600"}`}>
                        <Checkbox checked={selectedWeekdays[weekday]} onCheckedChange={(value) => setSelectedWeekdays((current) => ({ ...current, [weekday]: !!value }))} />
                        {labels.weekday(weekday)}
                      </label>
                    ))}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1.5">Интихоб: {selectedDays.length}/6</p>
                </div>

                <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                  <Checkbox checked={overwriteExisting} onCheckedChange={(value) => setOverwriteExisting(!!value)} />
                  <span>Ҷадвали мавҷударо иваз кун</span>
                </label>
              </>
            )}
          </PremiumCard>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: "Ҷорӣ", value: stats.total, color: "text-foreground" },
              { label: "Пешнамоиш", value: stats.preview, color: "text-primary" },
              { label: "Конфликт", value: stats.conflicts, color: stats.conflicts > 0 ? "text-destructive" : "text-foreground" },
              { label: "Рӯзҳо", value: stats.selectedDays, color: "text-foreground" },
            ].map((stat) => (
              <PremiumCard key={stat.label} className="p-4">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{stat.label}</p>
                <p className={`text-2xl font-black mt-1 ${stat.color}`}>{stat.value}</p>
              </PremiumCard>
            ))}
          </div>

          {canEdit && versions.length > 0 && (
            <PremiumCard className="p-0 overflow-hidden">
              <div className="px-5 py-4 border-b border-border bg-muted/30 flex items-center gap-2">
                <History className="h-3.5 w-3.5 text-gray-400" />
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Таърих</span>
              </div>
              <ScrollArea className="h-52">
                <div className="divide-y divide-gray-100">
                  {versions.map((version) => (
                    <div key={version.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-gray-700">v{version.version_no}</span>
                        {version.is_active && <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Фаъол</span>}
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">{version.shift ? SHIFT_TEXT[version.shift as StudyShift] : "—"}</p>
                      <p className="text-xs text-gray-400">{new Date(version.created_at).toLocaleString("ru-RU")}</p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </PremiumCard>
          )}
        </div>

        {/* Right: schedule grid */}
        <PremiumCard className="p-0 overflow-hidden h-full flex flex-col">
          <div className="px-6 py-4 border-b border-border bg-muted/30 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-gray-800">Ҷадвали дарсӣ</span>
              {groupId && <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-1 rounded-lg">{groupMap.get(groupId)?.name ?? ""}</span>}
            </div>
            <div className="flex items-center gap-4">
              {[
                { label: "Маъруза", cls: "bg-blue-100 text-blue-700" },
                { label: "Семинар", cls: "bg-violet-100 text-violet-700" },
                { label: "Лаборатория", cls: "bg-emerald-100 text-emerald-700" },
              ].map((l) => <span key={l.label} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${l.cls}`}>{l.label}</span>)}
              {shift && (
                <span className="text-xs text-gray-400 flex items-center gap-1 ml-2">
                  <Clock3 className="h-3 w-3" /> {SHIFT_TEXT[shift as StudyShift]}
                </span>
              )}
            </div>
          </div>

          {!groupId || !semesterId ? (
            <div className="flex flex-col items-center justify-center py-20">
              <AlertTriangle className="h-10 w-10 text-gray-200 mb-3" />
              <p className="text-sm text-gray-400">Гурӯҳ ва семестрро интихоб кунед</p>
            </div>
          ) : loading ? (
            <div className="py-20 text-center text-sm text-gray-400">Боркунӣ…</div>
          ) : (
            <div>
              {previewErrors.length > 0 && (
                <div className="mx-4 my-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <div className="mb-1.5 flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4" /> Конфликтҳо
                  </div>
                  <ul className="space-y-0.5 text-xs">
                    {previewErrors.map((error, index) => <li key={`${error}-${index}`}>• {error}</li>)}
                  </ul>
                </div>
              )}

              <div className="overflow-x-auto">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <table className="w-full min-w-[860px] text-sm border-separate border-spacing-0">
                    <thead>
                      <tr className="border-b-2 border-gray-100">
                        <th className="w-[100px] px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest bg-gray-50/80">Вақт</th>
                        {WEEKDAY_ORDER.map((weekday) => (
                          <th key={weekday} className={`px-3 py-3 text-center text-xs font-bold uppercase tracking-wide border-l border-gray-50 ${todayKey === weekday ? "bg-blue-600 text-white" : "bg-gray-50/80 text-gray-400"}`}>
                            {labels.weekday(weekday)}
                            {todayKey === weekday && <div className="text-[9px] font-normal opacity-80 mt-0.5">Имрӯз</div>}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {displaySlots.map((slot, si) => (
                        <tr key={slot.id} className={`${si % 2 === 0 ? "" : "bg-gray-50/30"}`}>
                          <td className="px-4 py-3 bg-gray-50/60 border-b border-r border-gray-100 align-middle">
                            <div className="flex items-center gap-2">
                              <div className="h-6 w-6 rounded-full bg-[#1e3a8a]/10 flex items-center justify-center text-[10px] font-black text-[#1e3a8a]">{slot.slot_number}</div>
                              <div>
                                <div className="text-[10px] font-bold text-gray-600">{formatTime(slot.start_time)}</div>
                                <div className="text-[9px] text-gray-400">{formatTime(slot.end_time)}</div>
                              </div>
                            </div>
                          </td>
                          {WEEKDAY_ORDER.map((weekday) => {
                            const previewKey = `${weekday}_${slot.id}`;
                            const previewCell = previewCells.get(previewKey) ?? [];
                            const savedCell = lessonCells.get(previewKey) ?? [];
                            return (
                              <td key={previewKey} className={`px-2 py-2 align-top border-b border-l border-gray-100 min-w-[130px] ${todayKey === weekday ? "bg-blue-50/30" : ""}`}>
                                <div className="space-y-1.5">
                                  {previewCell.length > 0 ? (
                                    <SortableContext items={previewCell.map((lesson) => lesson.id)} strategy={verticalListSortingStrategy}>
                                      {previewCell.map((lesson) => (
                                        <SortableLessonCard key={lesson.id} lesson={lesson} onEdit={openEdit} />
                                      ))}
                                    </SortableContext>
                                  ) : savedCell.length > 0 ? (
                                    savedCell.map((lesson) => {
                                      const subject = subjectMap.get(lesson.subject_id);
                                      const teacher = teacherMap.get(lesson.teacher_id);
                                      const classroom = lesson.classroom_id ? classroomMap.get(lesson.classroom_id) : null;
                                      const c = kindColor((lesson as any).lesson_kind ?? "lecture");
                                      return (
                                        <button key={lesson.id} type="button"
                                          onClick={() => canEdit && openEdit(lesson)}
                                          className={`w-full rounded-2xl border-2 ${c.border} ${c.bg} p-2.5 text-left transition-all hover:shadow-md hover:-translate-y-0.5`}>
                                          <div className="flex items-start gap-2">
                                            <div className={`mt-0.5 shrink-0 h-2 w-2 rounded-full ${c.dot}`} />
                                            <div className="min-w-0">
                                              <div className="truncate text-[11px] font-bold text-gray-800 leading-tight">
                                                {subject ? `${subject.code}` : lesson.subject_id}
                                              </div>
                                              <div className="truncate text-[10px] text-gray-500 mt-0.5">
                                                {subject ? (i18n.language === "ru" ? subject.name_ru : subject.name_tg) : ""}
                                              </div>
                                              <div className="truncate text-[10px] text-gray-400 mt-0.5">{buildTeacherName(teacher)}</div>
                                              <div className="truncate text-[10px] text-gray-400">{classroom ? `${classroom.building}-${classroom.number}` : "Ҳуҷра нест"}</div>
                                            </div>
                                          </div>
                                          {(lesson as any).lesson_kind && (
                                            <span className={`inline-block mt-2 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${c.badge}`}>
                                              {(lesson as any).lesson_kind}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })
                                  ) : canEdit ? (
                                    <button type="button" onClick={() => openCreate(weekday, slot.id)}
                                      className="flex min-h-[72px] w-full items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 text-[11px] text-gray-300 transition-all hover:border-[#1e3a8a]/50 hover:text-[#1e3a8a] hover:bg-blue-50/30">
                                      <Plus className="mr-1 h-3.5 w-3.5" /> Илова
                                    </button>
                                  ) : (
                                    <div className="min-h-[72px] rounded-2xl border-2 border-dashed border-gray-100" />
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </DndContext>
              </div>
            </div>
          )}
        </PremiumCard>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-gray-800">
              {editing && "status" in editing ? "Пешнамоиши дарс" : editing ? "Таҳрири дарс" : "Дарси нав"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Рӯз</Label>
                <Select value={form.weekday} onValueChange={(value) => setForm((current) => ({ ...current, weekday: value as Weekday }))}>
                  <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {WEEKDAY_ORDER.map((weekday) => <SelectItem key={weekday} value={weekday}>{labels.weekday(weekday)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Слот</Label>
                <Select value={form.time_slot_id} onValueChange={(value) => setForm((current) => ({ ...current, time_slot_id: value }))}>
                  <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {displaySlots.map((slot) => <SelectItem key={slot.id} value={slot.id}>{slot.slot_number} · {formatTime(slot.start_time)}–{formatTime(slot.end_time)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-gray-500 mb-1 block">Фан</Label>
              <Select value={form.subject_id} onValueChange={(value) => setForm((current) => ({ ...current, subject_id: value }))}>
                <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.code} — {i18n.language === "ru" ? subject.name_ru : subject.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-gray-500 mb-1 block">Омӯзгор</Label>
              <Select value={form.teacher_id} onValueChange={(value) => setForm((current) => ({ ...current, teacher_id: value }))}>
                <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {teachers.map((teacher) => <SelectItem key={teacher.user_id} value={teacher.user_id}>{buildTeacherName(teacher)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Синфхона</Label>
                <Select value={form.classroom_id} onValueChange={(value) => setForm((current) => ({ ...current, classroom_id: value }))}>
                  <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {classrooms.map((classroom) => <SelectItem key={classroom.id} value={classroom.id}>{classroom.building}-{classroom.number}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Намуд</Label>
                <Select value={form.lesson_kind} onValueChange={(value) => setForm((current) => ({ ...current, lesson_kind: value }))}>
                  <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LESSON_KINDS.map((kind) => <SelectItem key={kind} value={kind}>{labels.lessonKind(kind)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Ҳафта</Label>
                <Select value={form.week_type} onValueChange={(value) => setForm((current) => ({ ...current, week_type: value as WeekType }))}>
                  <SelectTrigger className="rounded-lg border-gray-200 h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {WEEK_TYPES.map((weekType) => <SelectItem key={weekType} value={weekType}>{labels.weekType(weekType)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Зергурӯҳ</Label>
                <Input type="number" min={1} value={form.subgroup} onChange={(event) => setForm((current) => ({ ...current, subgroup: event.target.value }))} className="rounded-lg border-gray-200 h-9 text-sm" />
              </div>
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Эзоҳ</Label>
                <Input value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} className="rounded-lg border-gray-200 h-9 text-sm" />
              </div>
            </div>
            {editing && "status" in editing && editing.conflicts.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {editing.conflicts.map((conflict, index) => <div key={`${conflict}-${index}`}>• {conflict}</div>)}
              </div>
            )}
          </div>
          <DialogFooter className="flex-row-reverse sm:flex-row gap-2">
            {editing && !("status" in editing) && (
              <button
                className="mr-auto flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 font-medium"
                onClick={async () => { if (await confirmDialog("Дарсро нест кунем?")) { void removeLesson(editing.id); setOpen(false); } }}
              >
                <Trash2 className="h-4 w-4" /> Нест кардан
              </button>
            )}
            <Button variant="outline" onClick={() => setOpen(false)} className="rounded-lg">Бекор</Button>
            <Button onClick={handlePreviewFormSave} className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-lg">Захира</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
