import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { ClipboardCheck, Users, TrendingUp, AlertTriangle, ArrowUpRight } from "lucide-react";
import { useCuratorGroup } from "./useCuratorGroup";
import { startOfDay, startOfWeek, startOfMonth, formatISO } from "date-fns";

type Period = "day" | "week" | "month" | "all";

export default function CuratorAttendancePage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [period, setPeriod] = useState<Period>("week");

  const since = useMemo(() => {
    const now = new Date();
    if (period === "day") return formatISO(startOfDay(now));
    if (period === "week") return formatISO(startOfWeek(now, { weekStartsOn: 1 }));
    if (period === "month") return formatISO(startOfMonth(now));
    return null;
  }, [period]);

  const { data: students = [] } = useQuery({
    queryKey: ["curator-att-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("group_id", groupId!)
        .is("deleted_at", null);
      return (data ?? []) as any[];
    },
  });

  const studentIds = students.map((s: any) => s.id);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["curator-att-rows", studentIds.join(","), since],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      let q = supabase.from("attendance").select("student_id, status, created_at").in("student_id", studentIds);
      if (since) q = q.gte("created_at", since);
      const { data } = await q;
      return data ?? [];
    },
  });

  const summaries = students.map((s: any) => {
    const rec = rows.filter((r: any) => r.student_id === s.id);
    const present = rec.filter((r: any) => r.status === "present").length;
    const late = rec.filter((r: any) => r.status === "late").length;
    const absent = rec.filter((r: any) => r.status === "absent").length;
    const excused = rec.filter((r: any) => r.status === "excused").length;
    const total = rec.length;
    const pct = total > 0 ? Math.round(((present + late + excused) / total) * 100) : 0;
    return {
      id: s.id,
      name: `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || "—",
      present, late, absent, excused, total, pct,
    };
  });

  const avgPct = summaries.length > 0 && summaries.some((s: any) => s.total > 0)
    ? Math.round(summaries.filter((s: any) => s.total > 0).reduce((a: number, s: any) => a + s.pct, 0) / summaries.filter((s: any) => s.total > 0).length)
    : 0;

  const riskCount = summaries.filter((s: any) => s.total > 0 && s.pct < 70).length;

  const pctColor = (p: number) => p >= 80 ? "text-emerald-600" : p >= 60 ? "text-amber-600" : "text-rose-600";
  const pctBg = (p: number) => p >= 80 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : p >= 60 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-rose-50 text-rose-700 border-rose-200";

  const PERIODS: { value: Period; label: string }[] = [
    { value: "day", label: "Имрӯз" },
    { value: "week", label: "Ҳафта" },
    { value: "month", label: "Моҳ" },
    { value: "all", label: "Ҳама" },
  ];

  if (loading) return <div className="p-8 text-sm text-slate-400 font-bold">Боргузорӣ...</div>;
  if (!groupId) return (
    <div className="py-24 text-center">
      <ClipboardCheck className="h-16 w-16 mx-auto mb-4 text-slate-200" />
      <p className="text-slate-400 font-bold">Гурӯҳ таъин нашудааст.</p>
    </div>
  );

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Куратор · {group?.name}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Иштироки ҳозирӣ
          </h1>
          <p className="text-slate-400 font-bold text-lg">Назорати ҳозирӣ бо филтри давра</p>
        </div>
        <div className="flex gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-black border transition-all",
                period === p.value
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "ДОНИШҶӮЁН", value: students.length, icon: Users, color: "blue", sub: "Умумӣ" },
          { label: "ИШТИРОК МИЁ.", value: `${avgPct}%`, icon: TrendingUp, color: "emerald", sub: "Фоиз" },
          { label: "ХАТАРнок", value: riskCount, icon: AlertTriangle, color: "rose", sub: "< 70%" },
          { label: "САБТҲО", value: rows.length, icon: ClipboardCheck, color: "violet", sub: "Ҳамагӣ" },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-40 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-3xl font-black text-slate-900 leading-none">{s.value}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* Attendance Table */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            Ҷадвали ҳозирӣ
            <Badge className="bg-primary text-white rounded-lg font-black">{students.length}</Badge>
          </h3>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-10">#</th>
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Донишҷӯ</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-emerald-600 uppercase tracking-widest">Ҳозир</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-amber-600 uppercase tracking-widest">Дер</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-blue-600 uppercase tracking-widest">Узрнок</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-rose-600 uppercase tracking-widest">Ғоиб</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ҳамагӣ</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaries.map((s: any, i: number) => (
                  <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 text-xs font-black text-slate-300">{i + 1}</td>
                    <td className="px-6 py-4 font-bold text-slate-900">{s.name}</td>
                    <td className="px-4 py-4 text-center font-black text-emerald-600">{s.present}</td>
                    <td className="px-4 py-4 text-center font-black text-amber-600">{s.late}</td>
                    <td className="px-4 py-4 text-center font-black text-blue-600">{s.excused}</td>
                    <td className="px-4 py-4 text-center font-black text-rose-600">{s.absent}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-500">{s.total}</td>
                    <td className="px-4 py-4 text-center">
                      {s.total > 0 ? (
                        <Badge className={cn("font-black rounded-lg text-[10px] border", pctBg(s.pct))}>
                          {s.pct}%
                        </Badge>
                      ) : (
                        <span className="text-slate-300 font-bold">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PremiumCard>
    </div>
  );
}
