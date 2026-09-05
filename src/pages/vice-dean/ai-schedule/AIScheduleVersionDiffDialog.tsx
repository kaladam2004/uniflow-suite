import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Minus, RefreshCw, Equal } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

interface Props {
  versionId: string | null;
  groupId: string;
  semesterId: string;
  onOpenChange: (open: boolean) => void;
  isRu?: boolean;
}

const DAY_NAMES: Record<string, string> = { mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе", thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе" };
const DAY_NAMES_RU: Record<string, string> = { mon: "Понедельник", tue: "Вторник", wed: "Среда", thu: "Четверг", fri: "Пятница", sat: "Суббота" };

interface LessonLike {
  weekday: string; time_slot_id: string; week_type?: string; subgroup?: number | null;
  subject_id: string; teacher_id: string; classroom_id: string | null; lesson_kind?: string;
}
type DiffKind = "added" | "removed" | "changed" | "unchanged";
interface DiffRow {
  key: string; kind: DiffKind;
  before?: LessonLike; after?: LessonLike;
}

function naturalKey(l: LessonLike): string {
  return `${l.weekday}:${l.time_slot_id}:${l.week_type ?? "weekly"}:${l.subgroup ?? ""}`;
}

export function AIScheduleVersionDiffDialog({ versionId, groupId, semesterId, onOpenChange, isRu }: Props) {
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<DiffRow[] | null>(null);
  const [names, setNames] = useState<{ subjects: Map<string, string>; teachers: Map<string, string>; rooms: Map<string, string>; slots: Map<string, string> }>({ subjects: new Map(), teachers: new Map(), rooms: new Map(), slots: new Map() });

  useEffect(() => {
    if (!versionId) { setRows(null); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [{ data: versionRow }, { data: liveRaw }] = await Promise.all([
          supabase.from("schedule_versions").select("snapshot").eq("id", versionId).maybeSingle(),
          supabase.from("schedule_lessons").select("weekday, time_slot_id, week_type, subgroup, subject_id, teacher_id, classroom_id, lesson_kind").eq("group_id", groupId).eq("semester_id", semesterId),
        ]);
        const snapshot = ((versionRow?.snapshot as unknown) as LessonLike[]) ?? [];
        const live = (liveRaw ?? []) as LessonLike[];

        const liveByKey = new Map(live.map((l) => [naturalKey(l), l]));
        const snapByKey = new Map(snapshot.map((l) => [naturalKey(l), l]));
        const allKeys = new Set([...liveByKey.keys(), ...snapByKey.keys()]);

        const diff: DiffRow[] = [];
        for (const key of allKeys) {
          const before = liveByKey.get(key);
          const after = snapByKey.get(key);
          if (before && !after) diff.push({ key, kind: "removed", before });
          else if (!before && after) diff.push({ key, kind: "added", after });
          else if (before && after) {
            const changed = before.subject_id !== after.subject_id || before.teacher_id !== after.teacher_id || before.classroom_id !== after.classroom_id || (before.lesson_kind ?? "lecture") !== (after.lesson_kind ?? "lecture");
            diff.push({ key, kind: changed ? "changed" : "unchanged", before, after });
          }
        }
        diff.sort((a, b) => a.key.localeCompare(b.key));

        const subjectIds = new Set<string>(), teacherIds = new Set<string>(), roomIds = new Set<string>(), slotIds = new Set<string>();
        for (const l of [...live, ...snapshot]) {
          subjectIds.add(l.subject_id); teacherIds.add(l.teacher_id);
          if (l.classroom_id) roomIds.add(l.classroom_id);
          slotIds.add(l.time_slot_id);
        }
        const [{ data: subjects }, { data: profiles }, { data: rooms }, { data: slots }] = await Promise.all([
          subjectIds.size ? supabase.from("subjects").select("id, name_tg").in("id", [...subjectIds]) : Promise.resolve({ data: [] as any[] }),
          teacherIds.size ? supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", [...teacherIds]) : Promise.resolve({ data: [] as any[] }),
          roomIds.size ? supabase.from("classrooms").select("id, building, number").in("id", [...roomIds]) : Promise.resolve({ data: [] as any[] }),
          slotIds.size ? supabase.from("time_slots").select("id, start_time, end_time").in("id", [...slotIds]) : Promise.resolve({ data: [] as any[] }),
        ]);
        if (cancelled) return;
        setNames({
          subjects: new Map((subjects ?? []).map((s: any) => [s.id, s.name_tg])),
          teachers: new Map((profiles ?? []).map((p: any) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")])),
          rooms: new Map((rooms ?? []).map((r: any) => [r.id, `${r.building}-${r.number}`])),
          slots: new Map((slots ?? []).map((s: any) => [s.id, `${s.start_time?.slice(0, 5)}–${s.end_time?.slice(0, 5)}`])),
        });
        setRows(diff);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [versionId, groupId, semesterId]);

  const grouped = useMemo(() => {
    if (!rows) return [];
    const map = new Map<string, DiffRow[]>();
    for (const r of rows) {
      const day = r.key.split(":")[0];
      (map.get(day) ?? map.set(day, []).get(day)!).push(r);
    }
    return [...map.entries()];
  }, [rows]);

  const describe = (l?: LessonLike) => l ? `${names.subjects.get(l.subject_id) ?? l.subject_id} · ${names.teachers.get(l.teacher_id) ?? l.teacher_id} · ${l.classroom_id ? (names.rooms.get(l.classroom_id) ?? l.classroom_id) : "—"}` : "—";

  const KIND_META: Record<DiffKind, { icon: typeof Plus; bg: string; color: string; label: string; labelRu: string }> = {
    added:     { icon: Plus, bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 28%)", label: "Нав", labelRu: "Новое" },
    removed:   { icon: Minus, bg: "hsl(346 78% 52% / 0.1)", color: "hsl(346 76% 42%)", label: "Хориҷшуда", labelRu: "Удалено" },
    changed:   { icon: RefreshCw, bg: "hsl(38 92% 50% / 0.1)", color: "hsl(38 84% 36%)", label: "Тағйирёфта", labelRu: "Изменено" },
    unchanged: { icon: Equal, bg: "hsl(var(--muted)/0.4)", color: "hsl(var(--muted-foreground))", label: "Бетағйир", labelRu: "Без изменений" },
  };

  return (
    <Dialog open={!!versionId} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] max-w-2xl overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>{isRu ? "До / После" : "Пеш аз / Баъд аз"}</DialogTitle>
          <DialogDescription>
            {isRu ? "Что изменится в живом расписании при публикации этой версии." : "Чӣ дар ҷадвали зинда тағйир меёбад, агар ин версия нашр шавад."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
        ) : (
          <div className="space-y-3">
            {grouped.map(([day, dayRows]) => (
              <div key={day}>
                <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {isRu ? DAY_NAMES_RU[day] ?? day : DAY_NAMES[day] ?? day}
                </p>
                <div className="space-y-1">
                  {dayRows.filter((r) => r.kind !== "unchanged").map((r) => {
                    const meta = KIND_META[r.kind];
                    const Icon = meta.icon;
                    const slotLabel = names.slots.get(r.key.split(":")[1]) ?? "";
                    return (
                      <div key={r.key} className="rounded-xl px-3 py-2" style={{ background: meta.bg }}>
                        <div className="flex items-center gap-1.5 text-[10.5px] font-bold" style={{ color: meta.color }}>
                          <Icon className="h-3 w-3" /> {isRu ? meta.labelRu : meta.label} · {slotLabel}
                        </div>
                        {r.kind === "changed" ? (
                          <div className="mt-1 text-[11.5px]" style={{ color: meta.color }}>
                            <div className="line-through opacity-70">{describe(r.before)}</div>
                            <div>{describe(r.after)}</div>
                          </div>
                        ) : (
                          <div className="mt-1 text-[11.5px]" style={{ color: meta.color }}>{describe(r.after ?? r.before)}</div>
                        )}
                      </div>
                    );
                  })}
                  {dayRows.every((r) => r.kind === "unchanged") && (
                    <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Без изменений" : "Бетағйир"}</p>
                  )}
                </div>
              </div>
            ))}
            {grouped.length === 0 && (
              <p className="text-center text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Нет данных" : "Маълумот нест"}</p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
