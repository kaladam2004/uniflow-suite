import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Users, Clock, BarChart3, CalendarDays, ArrowUpRight, FileSpreadsheet } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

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

  const statusStyle = (s: string) => {
    if (s === "active") return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    if (s === "pending") return "bg-amber-50 text-amber-700 border border-amber-200";
    return "bg-slate-100 text-slate-600 border border-slate-200";
  };
  const statusLabel = (s: string) => s === "active" ? "Фаъол" : s === "pending" ? "Интизорӣ" : s;

  const mainStats = [
    { label: "ФАНҲО", value: stats.subjects, icon: BookOpen, color: "blue", sub: "Предмет" },
    { label: "ГУРӮҲҲО", value: stats.groups, icon: Users, color: "violet", sub: "Синфҳо" },
    { label: "СОАТ / ҲАФТА", value: stats.hours, icon: Clock, color: "emerald", sub: "Юк" },
    { label: "ТАЪИНОТҲО", value: stats.loads, icon: CalendarDays, color: "rose", sub: "Умумӣ" },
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
      XLSX.utils.book_append_sheet(wb, ws, "Юкламаи омӯзгор");
      XLSX.writeFile(wb, `omuzgor_hisobot_${Date.now()}.xlsx`);
      toast.success("Файли Excel омода шуд");
    } catch (e) {
      console.error(e);
      toast.error("Хатогӣ ҳангоми содирот");
    }
  };

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">
              Омӯзгор {semester ? `· ${semesterLabel}` : ""}
            </span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Гузоришҳои таълимӣ
          </h1>
          <p className="text-slate-400 font-bold text-lg">Фанҳо ва гурӯҳҳои ҷорӣ</p>
        </div>
        <Button
          onClick={handleExport}
          disabled={isLoading || loads.length === 0}
          className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest gap-2 shadow-lg shadow-emerald-100"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Содирот ба Excel
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-6 w-6" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-4xl font-black text-slate-900 leading-none">
                  {isLoading ? "—" : s.value}
                </h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* Loads Table */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <BarChart3 className="h-5 w-5 text-primary" />
            Таъинотҳои дарсӣ
            <Badge className="bg-primary text-white rounded-lg font-black">{loads.length}</Badge>
          </h3>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : loads.length === 0 ? (
          <div className="p-16 text-center">
            <BarChart3 className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Дар ин семестр таъинот нест</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Фан</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Рамз</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Гурӯҳ</th>
                  <th className="text-right px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Соат/ҳ</th>
                  <th className="text-right px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Маъруза</th>
                  <th className="text-right px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Семинар</th>
                  <th className="text-right px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Амалӣ</th>
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ҳолат</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(loads as any[]).map((load) => (
                  <tr key={load.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {load.subject?.name_tg ?? load.subject?.name_ru ?? "—"}
                    </td>
                    <td className="px-4 py-4 font-mono text-xs font-black text-slate-400">
                      {load.subject?.code ?? "—"}
                    </td>
                    <td className="px-4 py-4 font-bold text-slate-600">{load.group?.name ?? "—"}</td>
                    <td className="px-4 py-4 text-right font-black text-slate-900">{load.hours_per_week}</td>
                    <td className="px-4 py-4 text-right font-bold text-slate-500">{load.lecture_hours}</td>
                    <td className="px-4 py-4 text-right font-bold text-slate-500">{load.seminar_hours}</td>
                    <td className="px-4 py-4 text-right font-bold text-slate-500">{load.lab_hours}</td>
                    <td className="px-6 py-4">
                      <Badge className={cn("font-bold rounded-lg text-[10px]", statusStyle(load.status))}>
                        {statusLabel(load.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PremiumCard>

      {/* Hours by Group */}
      {uniqueGroups.length > 0 && (
        <div>
          <h3 className="text-lg font-black text-slate-900 mb-4 flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Соатҳо аз рӯи гурӯҳ
          </h3>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {uniqueGroups.map((group: any) => {
              const groupLoads = (loads as any[]).filter((l) => l.group?.id === group.id);
              const totalH = groupLoads.reduce((acc: number, l: any) => acc + (l.hours_per_week ?? 0), 0);
              return (
                <PremiumCard key={group.id} className="p-5 border-none shadow-md hover:shadow-xl transition-all">
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-black text-slate-900 text-sm">{group.name}</span>
                    <Badge className="bg-primary/10 text-primary border-none font-black text-xs">
                      {totalH} с/ҳ
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {groupLoads.map((l: any) => (
                      <div key={l.id} className="flex items-center justify-between text-xs">
                        <span className="truncate max-w-[160px] font-bold text-slate-600">
                          {l.subject?.name_tg ?? l.subject?.name_ru ?? "—"}
                        </span>
                        <span className="font-black text-slate-400 font-mono shrink-0 ml-2">
                          {l.hours_per_week}с/ҳ
                        </span>
                      </div>
                    ))}
                  </div>
                </PremiumCard>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
