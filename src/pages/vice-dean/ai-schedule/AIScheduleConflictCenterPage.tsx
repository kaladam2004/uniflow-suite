import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ShieldAlert, ShieldX, TriangleAlert, RefreshCw, Loader2, CheckCircle2,
  Users2, DoorOpen, UserX, Ruler, GraduationCap,
} from "lucide-react";
import { toast } from "sonner";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

type ConflictType =
  | "teacher_double_booking" | "room_double_booking" | "group_double_booking"
  | "availability_violation" | "room_type_mismatch" | "room_capacity_exceeded";

interface Conflict {
  type: ConflictType;
  severity: "hard" | "warning";
  lesson_ids: string[];
  weekday: string;
  message_tg: string;
}

const DAY_NAMES: Record<string, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};
const DAY_NAMES_RU: Record<string, string> = {
  mon: "Понедельник", tue: "Вторник", wed: "Среда",
  thu: "Четверг", fri: "Пятница", sat: "Суббота",
};

const TYPE_ICON: Record<ConflictType, typeof ShieldX> = {
  teacher_double_booking: UserX,
  room_double_booking: DoorOpen,
  group_double_booking: Users2,
  availability_violation: ShieldX,
  room_type_mismatch: Ruler,
  room_capacity_exceeded: GraduationCap,
};

export default function AIScheduleConflictCenterPage() {
  const isRu = i18n.language === "ru";
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id ?? null;

  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<{ conflicts: Conflict[]; summary: { hard: number; warning: number } } | null>(null);
  const [checkedOnce, setCheckedOnce] = useState(false);

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current-conflicts"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });
  const semester = semesters[0] ?? null;

  const runCheck = async () => {
    if (!facultyId || !semester) return;
    setChecking(true);
    try {
      const { data, error } = await supabase.functions.invoke("schedule-conflicts", {
        body: { faculty_id: facultyId, semester_id: semester.id },
      });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setResult(data);
      setCheckedOnce(true);
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Хатои санҷиш" : "Хатои санҷиш"));
    } finally {
      setChecking(false);
    }
  };

  const grouped = useMemo(() => {
    if (!result) return [];
    const map = new Map<string, Conflict[]>();
    for (const c of result.conflicts) {
      (map.get(c.weekday) ?? map.set(c.weekday, []).get(c.weekday)!).push(c);
    }
    return [...map.entries()];
  }, [result]);

  if (!facultyId) {
    return (
      <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {isRu ? "Центр конфликтов" : "Маркази ихтилофҳо"}
          </h1>
          <p className="mt-0.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu
              ? "Реальная проверка всего расписания факультета — не демо-данные."
              : "Санҷиши воқеии тамоми ҷадвали факултет — на mock."}
          </p>
        </div>
        <Button onClick={runCheck} disabled={checking || !semester} className="gap-1.5 rounded-xl">
          {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          {isRu ? "Проверить" : "Санҷидан"}
        </Button>
      </div>

      {result && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl p-4" style={{ background: "hsl(346 78% 52% / 0.1)", border: "1px solid hsl(346 78% 52% / 0.25)" }}>
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: "hsl(346 78% 52% / 0.15)" }}>
              <ShieldX className="h-4 w-4" style={{ color: "hsl(346 76% 42%)" }} />
            </div>
            <div>
              <p className="text-[20px] font-bold leading-none tabular-nums" style={{ color: "hsl(346 76% 42%)" }}>{result.summary.hard}</p>
              <p className="mt-0.5 text-[11px]" style={{ color: "hsl(346 76% 42%)" }}>{isRu ? "Критичные" : "Ҷиддӣ"}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl p-4" style={{ background: "hsl(38 92% 50% / 0.1)", border: "1px solid hsl(38 92% 50% / 0.25)" }}>
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: "hsl(38 92% 50% / 0.15)" }}>
              <TriangleAlert className="h-4 w-4" style={{ color: "hsl(38 84% 36%)" }} />
            </div>
            <div>
              <p className="text-[20px] font-bold leading-none tabular-nums" style={{ color: "hsl(38 84% 36%)" }}>{result.summary.warning}</p>
              <p className="mt-0.5 text-[11px]" style={{ color: "hsl(38 84% 36%)" }}>{isRu ? "Предупреждения" : "Огоҳиномаҳо"}</p>
            </div>
          </div>
        </div>
      )}

      {!checkedOnce ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "2px dashed hsl(var(--border))" }}>
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
            <ShieldAlert className="h-7 w-7" style={{ color: "hsl(217 80% 48%)" }} />
          </div>
          <p className="mb-1.5 text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            {isRu ? "Проверка ещё не запускалась" : "Санҷиш ҳанӯз оғоз нашудааст"}
          </p>
          <p className="max-w-md text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu ? "Нажмите «Проверить» — проверяет всё расписание факультета." : "Тугмаи «Санҷидан»-ро пахш кунед — тамоми ҷадвали факултет тафтиш мешавад."}
          </p>
        </div>
      ) : grouped.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <CheckCircle2 className="mb-3 h-10 w-10" style={{ color: "hsl(160 68% 36%)" }} />
          <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            {isRu ? "Конфликтов не найдено" : "Ҳеҷ ихтилофе ёфт нашуд"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {grouped.map(([weekday, items]) => (
            <div key={weekday} className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <p className="mb-2 text-[12px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                {isRu ? DAY_NAMES_RU[weekday] ?? weekday : DAY_NAMES[weekday] ?? weekday}
              </p>
              <div className="space-y-1.5">
                {items.map((c, i) => {
                  const Icon = TYPE_ICON[c.type];
                  const hard = c.severity === "hard";
                  return (
                    <div key={i} className="flex items-center gap-2.5 rounded-xl px-3 py-2" style={{ background: hard ? "hsl(346 78% 52% / 0.08)" : "hsl(38 92% 50% / 0.08)" }}>
                      <Icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: hard ? "hsl(346 76% 42%)" : "hsl(38 84% 36%)" }} />
                      <span className="text-[12px]" style={{ color: hard ? "hsl(346 76% 42%)" : "hsl(38 84% 36%)" }}>{c.message_tg}</span>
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
