import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Users, Clock, BarChart3, CalendarDays, FileSpreadsheet } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

// ─── Palettes ─────────────────────────────────────────────────────────────────

const STAT_PAL: Record<string, { bg: string; color: string }> = {
  blue:    { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  violet:  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  emerald: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  rose:    { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
};

const STATUS_PAL: Record<string, { bg: string; color: string }> = {
  confirmed: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  draft:     { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)" },
  archived:  { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};
const statusPal = (s: string) => STATUS_PAL[s] ?? { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
const statusLabel = (s: string) => s === "confirmed" ? "Тасдиқшуда" : s === "draft" ? "Лоиҳа" : s === "archived" ? "Бойгонӣ" : s;

export default function TeacherReportsPage() {
  const { user } = useAuth();

  const { data: semester } = useQuery({
    queryKey: ["active-semester-reports"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["teacher-reports-loads", user?.id, semester?.id],
    enabled: !!user && !!semester,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select("id, hours_per_week, lecture_hours, seminar_hours, lab_hours, status, subject:subjects(id, name_tg, name_ru, code), group:groups(id, name)")
        .eq("teacher_id", user!.id)
        .eq("semester_id", semester!.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const stats = useMemo(() => {
    const subjectIds = new Set((loads as any[]).map((l) => l.subject?.id));
    const groupIds = new Set((loads as any[]).map((l) => l.group?.id));
    const totalHours = (loads as any[]).reduce((acc, l) => acc + (l.hours_per_week ?? 0), 0);
    return { subjects: subjectIds.size, groups: groupIds.size, hours: totalHours, loads: loads.length };
  }, [loads]);

  const semesterLabel =
    semester?.type === "autumn" ? "Семестри тирамоҳ" :
    semester?.type === "spring" ? "Семестри баҳор" :
    "Семестри тобистон";

  const mainStats = [
    { label: "Фанҳо", value: stats.subjects, icon: BookOpen, color: "blue" },
    { label: "Гурӯҳҳо", value: stats.groups, icon: Users, color: "violet" },
    { label: "Соат/ҳафта", value: stats.hours, icon: Clock, color: "emerald" },
    { label: "Таъинотҳо", value: stats.loads, icon: CalendarDays, color: "rose" },
  ];

  const uniqueGroups = Array.from(
    new Map((loads as any[]).map((l) => [l.group?.id, l.group])).values()
  ).filter(Boolean);

  const handleExport = () => {
    if (!loads.length) {
      toast.error("Маълумот барои содирот нест");
      return;
    }
    try {
      const rows = (loads as any[]).map((l, i) => ({
        "№": i + 1,
        "Фан": l.subject?.name_tg ?? l.subject?.name_ru ?? "—",
        "Рамз": l.subject?.code ?? "—",
        "Гурӯҳ": l.group?.name ?? "—",
        "Соат/ҳафта": l.hours_per_week ?? 0,
        "Маъруза": l.lecture_hours ?? 0,
        "Семинар": l.seminar_hours ?? 0,
        "Амалӣ": l.lab_hours ?? 0,
        "Ҳолат": statusLabel(l.status),
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = [{ wch: 5 }, { wch: 32 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Сарбори омӯзгор");
      XLSX.writeFile(wb, `omuzgor_hisobot_${Date.now()}.xlsx`);
      toast.success("Файли Excel омода шуд");
    } catch (e) {
      console.error(e);
      toast.error("Хатогӣ ҳангоми содирот");
    }
  };

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              Гузоришҳои таълимӣ
            </h1>
            {semester && (
              <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                {semesterLabel}
              </span>
            )}
          </div>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Фанҳо ва гурӯҳҳои таълимии шумо дар семестри ҷорӣ
          </p>
        </div>
        <Button
          onClick={handleExport}
          disabled={isLoading || loads.length === 0}
          className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Содирот ба Excel
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => {
          const p = STAT_PAL[s.color];
          return (
            <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: p.bg }}>
                <s.icon style={{ width: 16, height: 16, color: p.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                  {isLoading ? "—" : s.value}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Loads Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="p-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <BarChart3 className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            Таъинотҳои дарсӣ
          </h3>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
            style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
            {loads.length}
          </span>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : loads.length === 0 ? (
          <div className="p-16 text-center">
            <BarChart3 className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.5)" }} />
            <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дар ин семестр таъинот нест</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
                  <th className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Фан</th>
                  <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Рамз</th>
                  <th className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ</th>
                  <th className="text-right px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Соат/ҳ</th>
                  <th className="text-right px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Маъруза</th>
                  <th className="text-right px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Семинар</th>
                  <th className="text-right px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Амалӣ</th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                </tr>
              </thead>
              <tbody>
                {(loads as any[]).map((load) => {
                  const sp = statusPal(load.status);
                  return (
                    <tr key={load.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                      <td className="px-4 py-3 font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                        {load.subject?.name_tg ?? load.subject?.name_ru ?? "—"}
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {load.subject?.code ?? "—"}
                      </td>
                      <td className="px-3 py-3 font-medium" style={{ color: "hsl(var(--foreground))" }}>{load.group?.name ?? "—"}</td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{load.hours_per_week}</td>
                      <td className="px-3 py-3 text-right tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{load.lecture_hours}</td>
                      <td className="px-3 py-3 text-right tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{load.seminar_hours}</td>
                      <td className="px-3 py-3 text-right tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{load.lab_hours}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                          style={{ background: sp.bg, color: sp.color }}>
                          {statusLabel(load.status)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Hours by Group */}
      {uniqueGroups.length > 0 && (
        <div>
          <h3 className="text-[14px] font-bold mb-3 flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
            Соатҳо аз рӯи гурӯҳ
          </h3>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {uniqueGroups.map((group: any) => {
              const groupLoads = (loads as any[]).filter((l) => l.group?.id === group.id);
              const totalH = groupLoads.reduce((acc: number, l: any) => acc + (l.hours_per_week ?? 0), 0);
              return (
                <div key={group.id} className="p-4 rounded-2xl"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{group.name}</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                      style={{ background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" }}>
                      {totalH} с/ҳ
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {groupLoads.map((l: any) => (
                      <div key={l.id} className="flex items-center justify-between text-[12px]">
                        <span className="truncate max-w-[160px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {l.subject?.name_tg ?? l.subject?.name_ru ?? "—"}
                        </span>
                        <span className="font-mono font-semibold shrink-0 ml-2" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {l.hours_per_week}с/ҳ
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
