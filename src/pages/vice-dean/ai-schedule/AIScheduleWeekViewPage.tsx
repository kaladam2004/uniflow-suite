import { useMemo, useState } from "react";
import {
  Loader2, TriangleAlert, X, Check, Undo2, GripVertical,
  CalendarIcon, CalendarDays, Users2, GraduationCap, Presentation,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { logAudit } from "@/lib/auditLog";
import { useScheduleDraftConflicts } from "@/hooks/useScheduleDraftConflicts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAIScheduleData, type AIScheduleLesson, WEEKDAYS, relevantSlots } from "./useAIScheduleData";
import { AIScheduleMiniGrid } from "./AIScheduleMiniGrid";

const ALL = "__all__";

// Same real-clock "current week" computation as AIScheduleOverviewPage.tsx —
// schedule_lessons is a recurring weekday template (no calendar date), so
// this is purely informational, never a hardcoded/fake date range.
function currentWeekDates(): string[] {
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  return WEEKDAYS.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}

export default function AIScheduleWeekViewPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading, error, groupNameById, facultyId, semester } = useAIScheduleData();
  const qc = useQueryClient();
  const dateLabels = useMemo(() => currentWeekDates(), []);
  const [groupFilter, setGroupFilter] = useState(ALL);
  const [teacherFilter, setTeacherFilter] = useState(ALL);
  const [roomFilter, setRoomFilter] = useState(ALL);
  const [dismissedDraftWarning, setDismissedDraftWarning] = useState(false);

  const groups = data?.groups ?? [];
  const teacherIds = data?.teacherIds ?? [];
  const rooms = data?.rooms ?? [];
  const allSlots = data?.slots ?? [];
  const allLessons = data?.lessons ?? [];

  // Never a single merged "all groups" table — groups run different shifts
  // and never share a real timetable, so (like AIScheduleOverviewPage) each
  // group always gets its own separate, editable grid. Teacher/room filters
  // narrow WHICH groups' sections appear (and which lessons show inside
  // them), they never merge distinct groups into one shared grid.
  const visibleLessons = useMemo(() => allLessons.filter((l) =>
    (groupFilter === ALL || l.group_id === groupFilter) &&
    (teacherFilter === ALL || l.teacher_id === teacherFilter) &&
    (roomFilter === ALL || l.classroom_id === roomFilter),
  ), [allLessons, groupFilter, teacherFilter, roomFilter]);

  const groupSections = useMemo(() => {
    const byGroup = new Map<string, AIScheduleLesson[]>();
    for (const l of visibleLessons) byGroup.set(l.group_id, [...(byGroup.get(l.group_id) ?? []), l]);
    return groups
      .filter((g) => byGroup.has(g.id))
      .map((g) => ({ group: g, lessons: byGroup.get(g.id)! }))
      .sort((a, b) => a.group.name.localeCompare(b.group.name));
  }, [visibleLessons, groups]);

  const visibleGroupIds = useMemo(() => groupSections.map((s) => s.group.id), [groupSections]);
  const { data: draftConflicts } = useScheduleDraftConflicts(visibleGroupIds, semester?.id);
  const groupsWithPendingDraft = useMemo(
    () => visibleGroupIds.filter((gid) => draftConflicts?.has(gid)),
    [visibleGroupIds, draftConflicts],
  );

  const queryKey = ["ai-schedule-shared-data", facultyId, semester?.id];

  // Manual Save/Cancel model: a drop only stages a move locally (optimistic
  // cache patch + marked pending) — nothing reaches the DB, and nobody gets
  // notified, until "Захира" is clicked. "original" is the lesson's position
  // the very first time it entered this pending batch, so re-dragging the
  // same card several times before saving still reverts cleanly to its real
  // starting position on Cancel (not just its immediately-previous position).
  const [pending, setPending] = useState<Map<string, { original: AIScheduleLesson }>>(new Map());
  const [saving, setSaving] = useState(false);

  const patchLesson = (lessonId: string, weekday: string, timeSlotId: string) => {
    qc.setQueryData(queryKey, (old: typeof data) => {
      if (!old) return old;
      return { ...old, lessons: old.lessons.map((l) => (l.id === lessonId ? { ...l, weekday, time_slot_id: timeSlotId } : l)) };
    });
  };

  // Client-side pre-check against ALL of the faculty's lessons (not just the
  // currently-filtered axis slice) — instant "reject a clearly conflicting
  // drop" feedback; the move_schedule_lesson RPC remains the authoritative
  // check (availability/workload/room-capacity/race conditions) at Save time.
  const wouldConflict = (lesson: AIScheduleLesson, weekday: string, timeSlotId: string) =>
    allLessons.some((l) =>
      l.id !== lesson.id && l.weekday === weekday && l.time_slot_id === timeSlotId &&
      (l.teacher_id === lesson.teacher_id ||
        (!!lesson.classroom_id && l.classroom_id === lesson.classroom_id) ||
        l.group_id === lesson.group_id),
    );

  const handleDrop = (lesson: AIScheduleLesson, weekday: string, timeSlotId: string) => {
    if (wouldConflict(lesson, weekday, timeSlotId)) {
      toast.error(isRu ? "Конфликт: время уже занято (преподаватель/аудитория/группа)" : "Ихтилоф: ин вақт аллакай банд аст (омӯзгор/утоқ/гурӯҳ)");
      return;
    }
    setPending((prev) => {
      const next = new Map(prev);
      if (!next.has(lesson.id)) next.set(lesson.id, { original: lesson });
      return next;
    });
    patchLesson(lesson.id, weekday, timeSlotId);
  };

  const handleCancel = () => {
    pending.forEach(({ original }, lessonId) => patchLesson(lessonId, original.weekday, original.time_slot_id));
    setPending(new Map());
  };

  const handleSave = async () => {
    const entries = [...pending.entries()];
    if (entries.length === 0) return;
    setSaving(true);
    const currentLessons = (qc.getQueryData(queryKey) as typeof data)?.lessons ?? [];
    const results = await Promise.allSettled(
      entries.map(async ([lessonId, { original }]) => {
        const current = currentLessons.find((l) => l.id === lessonId);
        if (!current) throw new Error(isRu ? "Занятие не найдено" : "Дарс ёфт нашуд");
        const { error } = await supabase.rpc("move_schedule_lesson" as any, {
          p_lesson_id: lessonId, p_weekday: current.weekday, p_time_slot_id: current.time_slot_id,
        });
        if (error) throw error;
        void logAudit({
          action: "schedule_lesson.moved", resource_type: "schedule_lesson", resource_id: lessonId,
          details: { from: { weekday: original.weekday, time_slot_id: original.time_slot_id }, to: { weekday: current.weekday, time_slot_id: current.time_slot_id } },
        });
      }),
    );
    let ok = 0;
    results.forEach((r, i) => {
      const [lessonId, { original }] = entries[i];
      if (r.status === "fulfilled") { ok++; return; }
      patchLesson(lessonId, original.weekday, original.time_slot_id); // revert just this one
      const reason = r.reason instanceof Error ? r.reason.message.replace(/^CONFLICT:\s*/, "") : String(r.reason);
      toast.error(reason);
    });
    if (ok > 0) toast.success(isRu ? `${ok} занятий сохранено` : `${ok} дарс захира шуд`);
    setPending(new Map());
    setSaving(false);
  };

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      {/* ── Header — same title/eyebrow rhythm as AIScheduleOverviewPage ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Вид недели" : "Намоиши ҳафта"}</h1>
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
              <GripVertical className="h-3 w-3" /> {isRu ? "Редактируемо" : "Таҳрирпазир"}
            </span>
          </div>
          <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu ? "Перетащите занятие на новый день/время — сохраняется только по кнопке «Сохранить»." : "Дарсро ба рӯз/вақти дигар кашола кунед — танҳо бо тугмаи «Захира кардан» сабт мешавад."}
          </p>
        </div>
      </div>

      {error ? null : isLoading ? null : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: CalendarDays, label: isRu ? "Занятий (текущий фильтр)" : "Дарсҳо (бо филтри ҷорӣ)", v: visibleLessons.length, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
            { icon: Users2, label: isRu ? "Группы" : "Гурӯҳҳо", v: groups.length, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
            { icon: GraduationCap, label: isRu ? "Преподаватели" : "Омӯзгорон", v: teacherIds.length, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
            { icon: Presentation, label: isRu ? "Аудитории" : "Аудиторияҳо", v: rooms.length, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: s.bg }}>
                <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[20px] font-bold leading-none tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{s.v}</p>
                <p className="mt-0.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Controls — same segmented-bar pattern as AIScheduleOverviewPage ── */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl p-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-1.5 rounded-xl px-3 py-2" style={{ background: "hsl(var(--muted)/0.5)" }}>
          <CalendarIcon className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            {isRu ? "Текущая неделя" : "Ҳафтаи ҷорӣ"}: {dateLabels[0]}–{dateLabels[5]}
          </span>
        </div>

        <div className="h-5 w-px flex-shrink-0" style={{ background: "hsl(var(--border))" }} />

        <div className="flex flex-1 flex-wrap items-center gap-2">
          <Select value={groupFilter} onValueChange={setGroupFilter}>
            <SelectTrigger className="h-9 w-[184px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{isRu ? "Все группы" : "Ҳамаи гурӯҳҳо"}</SelectItem>
              {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={teacherFilter} onValueChange={setTeacherFilter}>
            <SelectTrigger className="h-9 w-[190px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{isRu ? "Все преподаватели" : "Ҳамаи омӯзгорон"}</SelectItem>
              {teacherIds.map((tid) => <SelectItem key={tid} value={tid}>{data?.teacherById.get(tid) ?? tid}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={roomFilter} onValueChange={setRoomFilter}>
            <SelectTrigger className="h-9 w-[178px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{isRu ? "Все аудитории" : "Ҳамаи аудиторияҳо"}</SelectItem>
              {rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.building}-{r.number}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
          {visibleLessons.length} {isRu ? "занятий" : "дарс"}
        </span>
      </div>

      {pending.size > 0 && (
        <div className="sticky top-0 z-20 flex items-center gap-3 rounded-2xl p-3" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 91% 60% / 0.3)" }}>
          <span className="text-[12.5px] font-bold" style={{ color: "hsl(217 80% 42%)" }}>
            {pending.size} {isRu ? "несохранённых изменений" : "тағйироти захиранашуда"}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={handleCancel}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-bold disabled:opacity-50"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}
            >
              <Undo2 className="h-3.5 w-3.5" /> {isRu ? "Отменить всё" : "Бекор кардан"}
            </button>
            <button
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-50"
              style={{ background: "hsl(217 91% 60%)" }}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {isRu ? "Сохранить" : "Захира кардан"}
            </button>
          </div>
        </div>
      )}

      {groupsWithPendingDraft.length > 0 && !dismissedDraftWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl p-3" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.25)" }}>
          <TriangleAlert className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: "hsl(32 95% 44%)" }} />
          <p className="flex-1 text-[12px] font-medium" style={{ color: "hsl(32 95% 30%)" }}>
            {isRu
              ? `Для ${groupsWithPendingDraft.length} группы(групп) есть черновик AI-расписания, ожидающий утверждения — ручные изменения здесь могут быть перезаписаны при публикации.`
              : `Барои ${groupsWithPendingDraft.length} гурӯҳ лоиҳаи AI дар ҳолати тасдиқ ҳаст — тағйироти дастӣ дар ин ҷо ҳангоми нашри он метавонад бознависӣ шавад.`}
          </p>
          <button onClick={() => setDismissedDraftWarning(true)} className="flex-shrink-0" style={{ color: "hsl(32 95% 44%)" }}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : groupSections.length === 0 ? (
        <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu ? "По текущим фильтрам занятий не найдено" : "Аз рӯи филтрҳои ҷорӣ дарсе ёфт нашуд"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupSections.map(({ group, lessons }) => (
            <div key={group.id} className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{group.name}</h2>
                <span className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {lessons.length} {isRu ? "занятий/нед" : "дарс/ҳафта"}
                </span>
              </div>
              <AIScheduleMiniGrid
                lessons={lessons}
                slots={relevantSlots(lessons, allSlots)}
                subjectById={data?.subjectById ?? new Map()}
                teacherById={data?.teacherById ?? new Map()}
                roomById={data?.roomById ?? new Map()}
                groupNameById={groupNameById}
                axis="group"
                editable
                onMove={handleDrop}
                pendingIds={new Set(pending.keys())}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
