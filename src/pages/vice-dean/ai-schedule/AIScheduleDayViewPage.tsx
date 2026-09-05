import { useMemo, useState } from "react";
import { Loader2, Clock, Users2, GraduationCap, Presentation, CalendarClock } from "lucide-react";
import i18n from "@/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAIScheduleData, WEEKDAYS, KIND_STYLE, KIND_LABEL, type Weekday } from "./useAIScheduleData";

function todayWeekday(): Weekday {
  const jsDay = new Date().getDay(); // 0=Sun..6=Sat
  const map: Record<number, Weekday | undefined> = { 1: "mon", 2: "tue", 3: "wed", 4: "thu", 5: "fri", 6: "sat" };
  return map[jsDay] ?? "mon"; // Sunday (0) has no schedule day in this system — fall back to Monday
}

export default function AIScheduleDayViewPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading, error, groupNameById, facultyId } = useAIScheduleData();
  const [weekday, setWeekday] = useState<Weekday>(todayWeekday());

  const dayLessons = useMemo(
    () => (data?.lessons ?? []).filter((l) => l.weekday === weekday),
    [data?.lessons, weekday],
  );

  const bySlot = useMemo(() => {
    const slots = data?.slots ?? [];
    const map = new Map<string, typeof dayLessons>();
    for (const l of dayLessons) map.set(l.time_slot_id, [...(map.get(l.time_slot_id) ?? []), l]);
    return slots
      .map((s) => ({ slot: s, lessons: map.get(s.id) ?? [] }))
      .filter((row) => row.lessons.length > 0);
  }, [data?.slots, dayLessons]);

  const dayLabel = WEEKDAYS.find((w) => w.key === weekday);

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Вид дня" : "Намоиши рӯз"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Расписание одного дня со всеми занятиями, аудиториями и занятыми преподавателями." : "Ҷадвали як рӯз бо ҳамаи дарсҳо, аудиторияҳо ва омӯзгорони банду баст."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl p-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <Select value={weekday} onValueChange={(v) => setWeekday(v as Weekday)}>
          <SelectTrigger className="h-9 w-[170px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
          <SelectContent>{WEEKDAYS.map((d) => <SelectItem key={d.key} value={d.key}>{isRu ? d.ru : d.tg}</SelectItem>)}</SelectContent>
        </Select>
        <span className="ml-auto text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
          {dayLessons.length} {isRu ? "занятий" : "дарс"} · {isRu ? dayLabel?.ru : dayLabel?.tg}
        </span>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : bySlot.length === 0 ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "hsl(var(--muted))" }}>
            <CalendarClock className="h-6 w-6" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "В этот день занятий нет" : "Дар ин рӯз дарсе нест"}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {bySlot.map(({ slot, lessons }) => (
            <div key={slot.id} className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="mb-3 flex items-center gap-2">
                <Clock className="h-3.5 w-3.5" style={{ color: "hsl(217 80% 48%)" }} />
                <span className="text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
                  {slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}
                </span>
                <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>({lessons.length})</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.map((l) => {
                  const ks = KIND_STYLE[l.lesson_kind] ?? KIND_STYLE.lecture;
                  const kindLabel = KIND_LABEL[l.lesson_kind] ?? KIND_LABEL.lecture;
                  return (
                    <div key={l.id} className="rounded-xl px-3 py-2.5" style={{ background: ks.bg, border: `1px solid ${ks.border}` }}>
                      <span className="text-[8.5px] font-bold uppercase tracking-widest" style={{ color: ks.color }}>{isRu ? kindLabel.ru : kindLabel.tg}</span>
                      <p className="mt-0.5 truncate text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{data?.subjectById.get(l.subject_id) ?? l.subject_id}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <span className="flex items-center gap-1"><Users2 className="h-3 w-3" />{groupNameById.get(l.group_id) ?? l.group_id}</span>
                        <span className="flex items-center gap-1"><GraduationCap className="h-3 w-3" />{data?.teacherById.get(l.teacher_id) ?? l.teacher_id}</span>
                        <span className="flex items-center gap-1"><Presentation className="h-3 w-3" />{l.classroom_id ? (data?.roomById.get(l.classroom_id) ?? l.classroom_id) : "—"}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
