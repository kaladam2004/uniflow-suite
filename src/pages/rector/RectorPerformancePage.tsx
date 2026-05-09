import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  BarChart3, GraduationCap, Users, Users2, Building2,
  WalletCards, TrendingUp, Target, AlertTriangle,
  FileSpreadsheet, CalendarDays, BookOpen, ChevronRight,
  ArrowUpRight, ShieldCheck, Activity, PieChart,
} from "lucide-react";
import { StudentExportDialog } from "@/components/smart/StudentExportDialog";
import { TeacherExportDialog } from "@/components/smart/TeacherExportDialog";
import { DebtExportDialog } from "@/components/smart/DebtExportDialog";
import { AttendanceExportDialog } from "@/components/smart/AttendanceExportDialog";
import { motion } from "framer-motion";

export default function RectorPerformancePage() {
  const [activeDialog, setActiveDialog] = useState<string | null>(null);

  const { data: report, isLoading } = useQuery({
    queryKey: ["rector-reports-data"],
    queryFn: async () => {
      const [
        { data: allStudents },
        { count: totalGroups },
        { count: totalDepartments },
        { count: totalFaculties },
        { count: totalTeachers },
        { count: totalCurriculum },
        { count: riskAlerts },
        { count: pendingContracts },
        { data: contracts },
        { data: results },
        { count: totalExams },
      ] = await Promise.all([
        supabase.from("students").select("id, status").is("deleted_at", null),
        supabase.from("groups").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("departments").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("faculties").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }),
        supabase.from("risk_alerts").select("*", { count: "exact", head: true }).eq("is_resolved", false),
        supabase.from("student_contracts").select("*", { count: "exact", head: true }).eq("status", "submitted"),
        supabase.from("student_contracts").select("balance_amount"),
        supabase.from("final_results").select("final_score, is_passed").limit(15000),
        supabase.from("exams").select("*", { count: "exact", head: true }),
      ]);

      const totalDebt = (contracts ?? []).reduce((acc: number, c: any) => acc + (Number(c.balance_amount) || 0), 0);
      const valid = (results ?? []).filter((r: any) => r.final_score != null);
      const averageGpa = valid.length > 0
        ? valid.reduce((a: number, r: any) => a + Number(r.final_score), 0) / valid.length
        : 0;
      const passedCount = (results ?? []).filter((r: any) => r.is_passed).length;
      const passRate = (results ?? []).length > 0
        ? Math.round((passedCount / (results ?? []).length) * 100)
        : 0;

      return {
        totalStudents: allStudents?.length ?? 0,
        activeStudents: (allStudents ?? []).filter(s => s.status === "active").length,
        expelledStudents: (allStudents ?? []).filter(s => s.status === "expelled").length,
        academicLeave: (allStudents ?? []).filter(s => s.status === "academic_leave").length,
        totalGroups: totalGroups ?? 0,
        totalDepartments: totalDepartments ?? 0,
        totalFaculties: totalFaculties ?? 0,
        totalTeachers: totalTeachers ?? 0,
        totalCurriculum: totalCurriculum ?? 0,
        totalExams: totalExams ?? 0,
        riskAlerts: riskAlerts ?? 0,
        pendingContracts: pendingContracts ?? 0,
        totalDebt,
        averageGpa,
        passRate,
      };
    },
  });

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10">

        {/* ── Header ── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <BarChart3 className="h-3 w-3 mr-1" />
              Маркази гузоришдиҳӣ — Сатҳи донишгоҳ
            </div>
            <h1 className="premium-h1">Гузоришҳо ва Экспорт</h1>
            <p className="premium-subtitle">
              Гузоришҳои муфассали умумидонишгоҳӣ, омори таълимӣ ва содироти маълумот ба Excel.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100/50">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Маълумоти санҷидашуда</span>
            </div>
          </div>
        </div>

        {/* ── KPI Stats ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <StatCard label="GPA Миёна" value={report ? report.averageGpa.toFixed(2) : "—"} icon={TrendingUp} color="emerald" sub="Сифати таҳсил" loading={isLoading} />
          <StatCard label="Муваффақият" value={report ? `${report.passRate}%` : "—"} icon={Target} color="blue" sub="Pass Rate" loading={isLoading} />
          <StatCard label="Донишҷӯён" value={report?.totalStudents} icon={GraduationCap} color="indigo" sub="Ҷамъи контингент" loading={isLoading} />
          <StatCard label="Бақияи Умумӣ" value={report ? `${((report.totalDebt || 0) / 1000).toFixed(1)}k` : "—"} icon={WalletCards} color="rose" sub="TJS" loading={isLoading} />
        </div>

        {/* ── Detail Sections ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          {/* Contingent Structure */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
            <div className="p-7 border-b bg-white/50 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
                <PieChart className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-slate-800">Сохтори Контингент</h3>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ҳолати Донишҷӯён</p>
              </div>
            </div>
            <div className="p-7 space-y-5">
              <ReportItem label="Донишҷӯёни фаъол" value={report?.activeStudents} total={report?.totalStudents} color="emerald" />
              <ReportItem label="Дар рухсатии академӣ" value={report?.academicLeave} total={report?.totalStudents} color="amber" />
              <ReportItem label="Хориҷшудагон" value={report?.expelledStudents} total={report?.totalStudents} color="rose" />
              <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Омӯзгорон</span>
                  <span className="text-lg font-black text-slate-800">{isLoading ? <Skeleton className="h-6 w-10 inline-block" /> : report?.totalTeachers}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Гурӯҳҳо</span>
                  <span className="text-lg font-black text-slate-800">{isLoading ? <Skeleton className="h-6 w-10 inline-block" /> : report?.totalGroups}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Факултетҳо</span>
                  <span className="text-lg font-black text-slate-800">{isLoading ? <Skeleton className="h-6 w-10 inline-block" /> : report?.totalFaculties}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Кафедраҳо</span>
                  <span className="text-lg font-black text-slate-800">{isLoading ? <Skeleton className="h-6 w-10 inline-block" /> : report?.totalDepartments}</span>
                </div>
              </div>
            </div>
          </PremiumCard>

          {/* Risk & Academic */}
          <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
            <div className="p-7 border-b bg-white/50 backdrop-blur-sm flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-slate-800">Нишондиҳандаҳои Хатар</h3>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Risk & Academic Index</p>
              </div>
            </div>
            <div className="p-7 space-y-5">
              <ReportItem label="Донишҷӯёни гурӯҳи хатар" value={report?.riskAlerts} total={report?.totalStudents} color="rose" />
              <ReportItem label="Тасдиқҳои молиявии боқимонда" value={report?.pendingContracts} total={100} color="amber" hideTotal />
              <ReportItem label="Нақшаҳои таълимӣ (Curriculum)" value={report?.totalCurriculum} total={100} color="indigo" hideTotal />
              <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Имтиҳонҳо</span>
                  <span className="text-lg font-black text-slate-800">{isLoading ? <Skeleton className="h-6 w-10 inline-block" /> : report?.totalExams}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Муваффақият</span>
                  <span className="text-lg font-black text-emerald-600">{isLoading ? <Skeleton className="h-6 w-10 inline-block" /> : `${report?.passRate ?? 0}%`}</span>
                </div>
              </div>
            </div>
          </PremiumCard>
        </div>

        {/* ── Export Suite ── */}
        <PremiumCard className="p-8 bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl transition-transform group-hover:scale-150 duration-1000" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl" />
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-2xl shadow-emerald-500/40">
                  <FileSpreadsheet className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-2xl font-black tracking-tight">Экспорт ба Excel</h3>
                  <p className="text-emerald-500/60 text-xs font-black uppercase tracking-widest mt-1">Advanced Reporting Suite · University Level</p>
                </div>
              </div>
              <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 font-black text-xs px-4 py-2">
                <Activity className="h-3 w-3 mr-2 animate-pulse" />
                LIVE DATA
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <ExportBtn label="Рӯйхати донишҷӯён" desc="Ҳамаи донишгоҳ" icon={GraduationCap} onClick={() => setActiveDialog("students")} />
              <ExportBtn label="Рӯйхати омӯзгорон" desc="Тамоми факултетҳо" icon={BookOpen} onClick={() => setActiveDialog("teachers")} />
              <ExportBtn label="Рӯйхати қарздорон" desc="Бақияи пардохт" icon={WalletCards} onClick={() => setActiveDialog("debt")} />
              <ExportBtn label="Давомоти кулл" desc="Ҳама гурӯҳҳо" icon={CalendarDays} onClick={() => setActiveDialog("attendance")} />
            </div>
          </div>
        </PremiumCard>

      </div>

      {/* Export Dialogs — null facultyId = university-wide */}
      <StudentExportDialog isOpen={activeDialog === "students"} onClose={() => setActiveDialog(null)} facultyId={null} />
      <TeacherExportDialog isOpen={activeDialog === "teachers"} onClose={() => setActiveDialog(null)} facultyId={null} />
      <DebtExportDialog isOpen={activeDialog === "debt"} onClose={() => setActiveDialog(null)} facultyId={null} />
      <AttendanceExportDialog isOpen={activeDialog === "attendance"} onClose={() => setActiveDialog(null)} facultyId={null} />
    </div>
  );
}

/* ─── Sub-components ─────────────────────────────────────────── */

function StatCard({ label, value, icon: Icon, color, sub, loading }: any) {
  return (
    <PremiumCard className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none relative overflow-hidden">
      <div className={cn("absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-[0.04] group-hover:opacity-[0.09] transition-opacity duration-500",
        color === "emerald" ? "bg-emerald-600" : color === "rose" ? "bg-rose-600" : color === "blue" ? "bg-blue-600" : "bg-indigo-600"
      )} />
      <div className="flex justify-between items-start">
        <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
          color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
          color === "rose" ? "bg-rose-50 text-rose-600 shadow-rose-100" :
          color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
          "bg-indigo-50 text-indigo-600 shadow-indigo-100"
        )}>
          <Icon className="h-6 w-6" />
        </div>
        <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
      </div>
      <div>
        <h3 className="text-3xl font-black text-slate-900 leading-none tabular-nums">
          {loading ? <Skeleton className="h-8 w-16" /> : (value ?? "—")}
        </h3>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
          <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{sub}</span>
        </div>
      </div>
    </PremiumCard>
  );
}

function ReportItem({ label, value, total, color, hideTotal }: any) {
  const pct = total && !hideTotal ? Math.min(Math.round((value / total) * 100), 100) : 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-black text-slate-600 tracking-tight">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-sm font-black text-slate-900 tabular-nums">{value ?? 0}</span>
          {!hideTotal && <span className="text-[10px] font-bold text-slate-300">/ {total}</span>}
        </div>
      </div>
      <div className="h-2 w-full bg-slate-50 rounded-full overflow-hidden border border-slate-100">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className={cn("h-full rounded-full",
            color === "emerald" ? "bg-emerald-500" :
            color === "rose" ? "bg-rose-500" :
            color === "amber" ? "bg-amber-500" :
            "bg-indigo-500"
          )}
        />
      </div>
    </div>
  );
}

function ExportBtn({ label, desc, icon: Icon, onClick }: any) {
  return (
    <button onClick={onClick}
      className="flex items-center justify-between p-5 rounded-2xl bg-white/5 hover:bg-white/10 transition-all border border-white/5 group/btn text-left w-full">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover/btn:bg-emerald-500/20 group-hover/btn:scale-110 transition-all">
          <Icon className="h-5 w-5 text-emerald-400" />
        </div>
        <div>
          <span className="text-sm font-black text-emerald-100/80 group-hover/btn:text-white transition-colors block">{label}</span>
          <span className="text-[10px] text-white/30 font-bold uppercase tracking-widest">{desc}</span>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 text-white/20 group-hover/btn:text-white transition-colors flex-shrink-0" />
    </button>
  );
}
