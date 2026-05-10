import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { TrendingUp, BookOpen, Star, User, Award } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const KIND_CONFIG: Record<string, { label: string; color: string }> = {
  r1:   { label: "R1",      color: "blue"   },
  r2:   { label: "R2",      color: "violet" },
  exam: { label: "Имтиҳон", color: "amber"  },
};

function scoreColor(score: number) {
  if (score >= 86) return "text-emerald-600";
  if (score >= 71) return "text-blue-600";
  if (score >= 56) return "text-amber-600";
  return "text-rose-600";
}

export default function ParentPerformancePage() {
  const { user } = useAuth();

  const { data: links = [] } = useQuery({
    queryKey: ["parent-students", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("parent_students")
        .select("student_id")
        .eq("parent_id", user!.id);
      return data ?? [];
    },
  });

  const studentIds = (links as any[]).map((l) => l.student_id);

  const { data: students = [] } = useQuery({
    queryKey: ["parent-children-profiles", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles(first_name, last_name)")
        .in("id", studentIds);
      return data ?? [];
    },
  });

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ["parent-ratings", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select("id, student_id, score, kind, created_at, subject:subjects(name_tg)")
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const studentName = (sid: string) => {
    const s = (students as any[]).find((st: any) => st.id === sid);
    return s ? `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() : "—";
  };

  const summaryPerStudent = (students as any[]).map((s: any) => {
    const sRatings = (ratings as any[]).filter((r: any) => r.student_id === s.id);
    const avg = sRatings.length > 0
      ? (sRatings.reduce((acc: number, r: any) => acc + (r.score ?? 0), 0) / sRatings.length)
      : null;
    const max = sRatings.length > 0 ? Math.max(...sRatings.map((r: any) => r.score ?? 0)) : null;
    const min = sRatings.length > 0 ? Math.min(...sRatings.map((r: any) => r.score ?? 0)) : null;
    return {
      id: s.id,
      name: `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || "—",
      initials: [s.profile?.first_name?.[0], s.profile?.last_name?.[0]].filter(Boolean).join("").toUpperCase(),
      avg: avg != null ? avg.toFixed(1) : "—",
      max,
      min,
      count: sRatings.length,
    };
  });

  const recentRatings = (ratings as any[]).slice(0, 50);

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1200px] mx-auto space-y-8 px-6 pb-16">

        {/* Header */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-200 p-8 shadow-sm flex items-center gap-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full blur-3xl pointer-events-none transform translate-x-1/2 -translate-y-1/2" />
          <div className="w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center bg-blue-600">
            <TrendingUp className="h-7 w-7 text-white" />
          </div>
          <div className="relative z-10">
            <div className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-100 text-[10px] font-black text-blue-700 uppercase tracking-widest inline-flex mb-1">
              Волидайн
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Натиҷаҳои таҳсил</h1>
            <p className="text-sm text-slate-500 mt-0.5">Баҳоҳои семестрӣ ва рейтинги фарзанд</p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-6">
            {[1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-[2rem]" />)}
          </div>
        ) : summaryPerStudent.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-slate-200 bg-white rounded-[2rem]">
            <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mb-6">
              <TrendingUp className="h-8 w-8 text-blue-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Маълумот мавҷуд нест</h3>
            <p className="text-sm text-slate-500 max-w-sm">Баҳоҳои фарзандон ҳанӯз ворид нашудаанд.</p>
          </div>
        ) : (
          <>
            {/* Summary cards per student */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {summaryPerStudent.map((s, i) => (
                <motion.div key={s.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                  <PremiumCard className="p-6 border border-slate-100">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-black text-white flex-shrink-0" style={{ background: "var(--gradient-primary)" }}>
                        {s.initials || <User className="h-4 w-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-black text-slate-900 truncate">{s.name}</h3>
                        <p className="text-xs text-slate-500">{s.count} баҳо</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { icon: Star,  label: "Ўртача", value: s.avg,                           color: "violet" },
                        { icon: Award, label: "Максимал", value: s.max != null ? s.max : "—",   color: "emerald" },
                        { icon: BookOpen, label: "Минимал", value: s.min != null ? s.min : "—", color: "slate" },
                      ].map(({ icon: Icon, label, value, color }) => (
                        <div key={label} className="rounded-xl p-3 bg-slate-50 border border-slate-100 text-center">
                          <Icon className={cn(
                            "h-4 w-4 mx-auto mb-1",
                            color === "violet"  ? "text-violet-500" :
                            color === "emerald" ? "text-emerald-500" :
                            "text-slate-400"
                          )} />
                          <p className={cn(
                            "text-xl font-black",
                            color === "violet"  ? "text-violet-700" :
                            color === "emerald" ? "text-emerald-700" :
                            "text-slate-600"
                          )}>{value}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">{label}</p>
                        </div>
                      ))}
                    </div>
                  </PremiumCard>
                </motion.div>
              ))}
            </div>

            {/* Recent ratings table */}
            {recentRatings.length > 0 && (
              <PremiumCard className="border border-slate-100">
                <div className="px-6 pt-6 pb-4 border-b border-slate-100">
                  <h2 className="text-lg font-black text-slate-900">Баҳоҳои охирин</h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {recentRatings.map((r: any, i: number) => {
                    const cfg = KIND_CONFIG[r.kind] ?? { label: r.kind, color: "slate" };
                    return (
                      <motion.div
                        key={r.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className="flex items-center gap-4 px-6 py-3"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">
                            {(r.subject as any)?.name_tg ?? "—"}
                          </p>
                          <p className="text-xs text-slate-500">{studentName(r.student_id)}</p>
                        </div>
                        <Badge className={cn(
                          "font-bold text-xs border-none flex-shrink-0",
                          cfg.color === "blue"   ? "bg-blue-50 text-blue-700" :
                          cfg.color === "violet" ? "bg-violet-50 text-violet-700" :
                          cfg.color === "amber"  ? "bg-amber-50 text-amber-700" :
                          "bg-slate-100 text-slate-600"
                        )}>
                          {cfg.label}
                        </Badge>
                        <span className={cn("text-lg font-black w-10 text-right", scoreColor(r.score ?? 0))}>
                          {r.score ?? "—"}
                        </span>
                        <span className="text-xs text-slate-400 flex-shrink-0 w-20 text-right">
                          {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </PremiumCard>
            )}
          </>
        )}
      </div>
    </div>
  );
}
