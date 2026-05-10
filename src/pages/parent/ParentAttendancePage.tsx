import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import { Activity, CheckCircle2, XCircle, Clock, AlertTriangle, User } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ParentAttendancePage() {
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

  const { data: attendance = [], isLoading } = useQuery({
    queryKey: ["parent-attendance", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance")
        .select("student_id, status")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  const statsPerStudent = (students as any[]).map((s: any) => {
    const records = (attendance as any[]).filter((a: any) => a.student_id === s.id);
    const present = records.filter((a: any) => a.status === "present").length;
    const absent  = records.filter((a: any) => a.status === "absent").length;
    const late    = records.filter((a: any) => a.status === "late").length;
    const excused = records.filter((a: any) => a.status === "excused").length;
    const total   = records.length;
    const pct     = total > 0 ? Math.round((present / total) * 100) : 0;
    return {
      id: s.id,
      name: `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || "—",
      initials: [s.profile?.first_name?.[0], s.profile?.last_name?.[0]].filter(Boolean).join("").toUpperCase(),
      present, absent, late, excused, total, pct,
    };
  });

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1200px] mx-auto space-y-8 px-6 pb-16">

        {/* Header */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-200 p-8 shadow-sm flex items-center gap-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50 rounded-full blur-3xl pointer-events-none transform translate-x-1/2 -translate-y-1/2" />
          <div className="w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center bg-emerald-600">
            <Activity className="h-7 w-7 text-white" />
          </div>
          <div className="relative z-10">
            <div className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-100 text-[10px] font-black text-emerald-700 uppercase tracking-widest inline-flex mb-1">
              Волидайн
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Иштироки фарзанд</h1>
            <p className="text-sm text-slate-500 mt-0.5">Ҳузур ва ғоибии фарзанд дар дарсҳо</p>
          </div>
        </div>

        {/* Cards */}
        {isLoading ? (
          <div className="space-y-6">
            {[1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-[2rem]" />)}
          </div>
        ) : statsPerStudent.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-slate-200 bg-white rounded-[2rem]">
            <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mb-6">
              <Activity className="h-8 w-8 text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Маълумот мавҷуд нест</h3>
            <p className="text-sm text-slate-500 max-w-sm">Фарзандони пайвасташуда маълумоти иштирок надорад.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {statsPerStudent.map((s, i) => (
              <motion.div key={s.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                <PremiumCard className="p-6 border border-slate-100">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-black text-white flex-shrink-0" style={{ background: "var(--gradient-primary)" }}>
                      {s.initials || <User className="h-5 w-5" />}
                    </div>
                    <div>
                      <h3 className="font-black text-slate-900 text-lg">{s.name}</h3>
                      <p className="text-xs text-slate-500">Умумӣ: {s.total} дарс</p>
                    </div>
                    <div className="ml-auto text-right">
                      <p className={cn(
                        "text-3xl font-black",
                        s.pct >= 80 ? "text-emerald-600" : s.pct >= 60 ? "text-amber-600" : "text-rose-600"
                      )}>{s.pct}%</p>
                      <p className="text-xs text-slate-500">иштирок</p>
                    </div>
                  </div>

                  <div className="mb-6">
                    <Progress value={s.pct} className="h-3 rounded-full" />
                    <div className="flex justify-between mt-1">
                      <span className="text-[10px] text-slate-400 font-bold">0%</span>
                      <span className={cn(
                        "text-[10px] font-black",
                        s.pct >= 80 ? "text-emerald-600" : s.pct >= 60 ? "text-amber-600" : "text-rose-600"
                      )}>
                        {s.pct >= 80 ? "Аъло" : s.pct >= 60 ? "Қаноатбахш" : "Паст"}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold">100%</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { icon: CheckCircle2, label: "Ҳозир",    value: s.present, color: "emerald" },
                      { icon: XCircle,      label: "Ғоиб",     value: s.absent,  color: "rose"    },
                      { icon: Clock,        label: "Дер омад", value: s.late,    color: "amber"   },
                      { icon: AlertTriangle,label: "Узрнок",   value: s.excused, color: "blue"    },
                    ].map(({ icon: Icon, label, value, color }) => (
                      <div key={label} className={cn(
                        "rounded-2xl p-4 flex flex-col items-center gap-1.5 border",
                        color === "emerald" ? "bg-emerald-50 border-emerald-100" :
                        color === "rose"    ? "bg-rose-50 border-rose-100" :
                        color === "amber"   ? "bg-amber-50 border-amber-100" :
                        "bg-blue-50 border-blue-100"
                      )}>
                        <Icon className={cn(
                          "h-5 w-5",
                          color === "emerald" ? "text-emerald-600" :
                          color === "rose"    ? "text-rose-600" :
                          color === "amber"   ? "text-amber-600" :
                          "text-blue-600"
                        )} />
                        <span className={cn(
                          "text-2xl font-black",
                          color === "emerald" ? "text-emerald-700" :
                          color === "rose"    ? "text-rose-700" :
                          color === "amber"   ? "text-amber-700" :
                          "text-blue-700"
                        )}>{value}</span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
                      </div>
                    ))}
                  </div>
                </PremiumCard>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
