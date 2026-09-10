import { useMemo, useState } from "react";
import { Loader2, TriangleAlert, X, Check, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { logAudit } from "@/lib/auditLog";
import { useScheduleDraftConflicts } from "@/hooks/useScheduleDraftConflicts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAIScheduleData, type AIScheduleLesson } from "./useAIScheduleData";
import { AIScheduleMiniGrid } from "./AIScheduleMiniGrid";

type Axis = "all" | "group" | "teacher" | "room";

export default function AIScheduleWeekViewPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading, error, groupNameById, facultyId, semester } = useAIScheduleData();
  const qc = useQueryClient();
  const [axis, setAxis] = useState<Axis>("all");
  const [entityId, setEntityId] = useState<string>("");
  const [dismissedDraftWarning, setDismissedDraftWarning] = useState(false);

  const groups = data?.groups ?? [];
  const teacherIds = data?.teacherIds ?? [];
  const rooms = data?.rooms ?? [];
  const allLessons = data?.lessons ?? [];

  const visibleLessons = useMemo(() => {
    if (axis === "all" || !entityId) return allLessons;
    if (axis === "group") return allLessons.filter((l) => l.group_id === entityId);
    if (axis === "teacher") return allLessons.filter((l) => l.teacher_id === entityId);
    return allLessons.filter((l) => l.classroom_id === entityId);
  }, [allLessons, axis, entityId]);

  const visibleGroupIds = useMemo(() => [...new Set(visibleLessons.map((l) => l.group_id))], [visibleLessons]);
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
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Вид недели" : "Намоиши ҳафта"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Полное недельное расписание для всех групп, преподавателей и аудиторий в одном виде." : "Ҷадвали пурраи ҳафтаина барои ҳамаи гурӯҳҳо, омӯзгорон ва аудиторияҳо дар як назар."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl p-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <Select value={axis} onValueChange={(v) => { setAxis(v as Axis); setEntityId(""); }}>
          <SelectTrigger className="h-9 w-[170px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{isRu ? "Все вместе" : "Ҳама якҷоя"}</SelectItem>
            <SelectItem value="group">{isRu ? "По группе" : "Аз рӯи гурӯҳ"}</SelectItem>
            <SelectItem value="teacher">{isRu ? "По преподавателю" : "Аз рӯи омӯзгор"}</SelectItem>
            <SelectItem value="room">{isRu ? "По аудитории" : "Аз рӯи аудитория"}</SelectItem>
          </SelectContent>
        </Select>

        {axis === "group" && (
          <Select value={entityId} onValueChange={setEntityId}>
            <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]"><SelectValue placeholder={isRu ? "Выберите группу" : "Гурӯҳро интихоб кунед"} /></SelectTrigger>
            <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>)}</SelectContent>
          </Select>
        )}
        {axis === "teacher" && (
          <Select value={entityId} onValueChange={setEntityId}>
            <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]"><SelectValue placeholder={isRu ? "Выберите преподавателя" : "Омӯзгорро интихоб кунед"} /></SelectTrigger>
            <SelectContent>{teacherIds.map((tid) => <SelectItem key={tid} value={tid}>{data?.teacherById.get(tid) ?? tid}</SelectItem>)}</SelectContent>
          </Select>
        )}
        {axis === "room" && (
          <Select value={entityId} onValueChange={setEntityId}>
            <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]"><SelectValue placeholder={isRu ? "Выберите аудиторию" : "Аудиторияро интихоб кунед"} /></SelectTrigger>
            <SelectContent>{rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.building}-{r.number}</SelectItem>)}</SelectContent>
          </Select>
        )}

        <span className="ml-auto text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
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
      ) : (
        <AIScheduleMiniGrid
          lessons={visibleLessons}
          slots={data?.slots ?? []}
          subjectById={data?.subjectById ?? new Map()}
          teacherById={data?.teacherById ?? new Map()}
          roomById={data?.roomById ?? new Map()}
          groupNameById={groupNameById}
          axis={axis === "all" ? undefined : axis}
          editable
          onMove={handleDrop}
          pendingIds={new Set(pending.keys())}
        />
      )}
    </div>
  );
}
