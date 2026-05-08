import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Users2, GraduationCap, Building2, BookOpen, 
  AlertTriangle, Award, Receipt, TrendingUp, 
  FileSpreadsheet, UserCheck, WalletCards, 
  ChevronRight, Download, BarChart3, PieChart,
  ArrowUpRight, Target, Activity, ShieldCheck, CalendarDays
} from "lucide-react";
import { ExcelExportDialog } from "@/components/smart/ExcelExportDialog";
import { StudentExportDialog } from "@/components/smart/StudentExportDialog";
import { TeacherExportDialog } from "@/components/smart/TeacherExportDialog";
import { DebtExportDialog } from "@/components/smart/DebtExportDialog";
import { AttendanceExportDialog } from "@/components/smart/AttendanceExportDialog";
import { cn } from "@/lib/utils";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { motion } from "framer-motion";

export default function ViceDeanReportsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean" || r.role === "dean")?.faculty_id;
  
  const [activeDialog, setActiveDialog] = useState<string | null>(null);

  const { data: report, isLoading } = useQuery({
    queryKey: ["vd-strategic-report", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const [
        { data: allStudents },
        { count: totalGroups },
        { count: totalDepartments },
        { count: totalTeachers },
        { count: totalCurriculum },
        { count: riskAlerts },
        { count: pendingContracts },
        { data: contracts },
        { data: results },
      ] = await Promise.all([
        supabase.from("students").select("id, status").eq("faculty_id", facultyId!),
        supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!).is("deleted_at", null),
        supabase.from("departments").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!).is("deleted_at", null),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("faculty_id", facultyId!).is("revoked_at", null),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId!),
        supabase.from("risk_alerts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("students.faculty_id", facultyId!),
        supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", facultyId!),
        supabase.from("student_contracts").select("balance_amount, students!inner(faculty_id)").eq("students.faculty_id", facultyId!),
        supabase.from("final_results").select("final_score, student:students!inner(faculty_id)").eq("student.faculty_id", facultyId!),
      ]);

      const totalDebt = (contracts ?? []).reduce((acc: number, c: any) => acc + (Number(c.balance_amount) || 0), 0);
      const valid = (results ?? []).filter((r: any) => r.final_score != null);
      const averageGpa = valid.length > 0 ? valid.reduce((a: number, r: any) => a + Number(r.final_score), 0) / valid.length : 0;

      return {
        totalStudents: allStudents?.length ?? 0,
        activeStudents: (allStudents ?? []).filter((s) => s.status === "active").length,
        expelledStudents: (allStudents ?? []).filter((s) => s.status === "expelled").length,
        academicLeave: (allStudents ?? []).filter((s) => s.status === "academic_leave").length,
        totalGroups: totalGroups ?? 0,
        totalDepartments: totalDepartments ?? 0,
        totalTeachers: totalTeachers ?? 0,
        totalCurriculum: totalCurriculum ?? 0,
        riskAlerts: riskAlerts ?? 0,
        pendingContracts: pendingContracts ?? 0,
        totalDebt,
        averageGpa,
      };
    },
  });

  if (!facultyId) return null;

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-10">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
               <BarChart3 className="h-3 w-3 mr-1" />
               Таҳлилоти стратегӣ
            </div>
            <h1 className="premium-h1">Маркази гузоришдиҳӣ</h1>
            <p className="premium-subtitle">Гузоришҳои муфассал, омори таълимӣ ва содироти маълумот ба Excel.</p>
          </div>

          <div className="flex items-center gap-3 bg-white/60 backdrop-blur-xl p-2 rounded-2xl border border-white/40 shadow-sm">
             <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100/50">
                <ShieldCheck className="h-4 w-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">Маълумоти санҷидашуда</span>
             </div>
          </div>
        </div>

        {/* ── Strategic Metrics Grid ─────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
           <ReportStatCard label="GPA Миёна" value={report ? report.averageGpa.toFixed(2) : "—"} icon={TrendingUp} color="emerald" sub="Сифати таҳсил" />
           <ReportStatCard label="Қарзи умумӣ" value={report ? `${((report.totalDebt || 0) / 1000).toFixed(1)}k` : "—"} icon={WalletCards} color="rose" sub="TJS (Бақия)" />
           <ReportStatCard label="Донишҷӯён" value={report?.totalStudents} icon={GraduationCap} color="blue" sub="Ҷамъи контингент" />
           <ReportStatCard label="Гурӯҳҳо" value={report?.totalGroups} icon={Users2} color="indigo" sub="Воҳидҳои таълимӣ" />
        </div>

        {/* ── Detailed Sections ─────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
           <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
              <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                 <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
                       <PieChart className="h-5 w-5" />
                    </div>
                    <h3 className="text-xl font-black tracking-tight text-slate-800">Сохтори контингент</h3>
                 </div>
              </div>
              <div className="p-8 space-y-6">
                 <ReportItem label="Донишҷӯёни фаъол" value={report?.activeStudents} total={report?.totalStudents} color="emerald" />
                 <ReportItem label="Дар рухсатии академӣ" value={report?.academicLeave} total={report?.totalStudents} color="amber" />
                 <ReportItem label="Хориҷшудагон" value={report?.expelledStudents} total={report?.totalStudents} color="rose" />
                 <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Шумораи омӯзгорон</span>
                    <span className="text-lg font-black text-slate-800">{report?.totalTeachers} нафар</span>
                 </div>
              </div>
           </PremiumCard>

           <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
              <div className="p-8 border-b bg-white/50 backdrop-blur-sm flex items-center justify-between">
                 <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/20">
                       <Target className="h-5 w-5" />
                    </div>
                    <h3 className="text-xl font-black tracking-tight text-slate-800">Нишондиҳандаҳои хатар</h3>
                 </div>
              </div>
              <div className="p-8 space-y-6">
                 <ReportItem label="Гурӯҳи хатари академӣ (GPA < 2.5)" value={report?.riskAlerts} total={report?.totalStudents} color="rose" />
                 <ReportItem label="Тасдиқҳои молиявӣ" value={report?.pendingContracts} total={100} color="amber" hideTotal />
                 <ReportItem label="Нақшаҳои таълимӣ" value={report?.totalCurriculum} total={100} color="indigo" hideTotal />
                 <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Кафедраҳо</span>
                    <span className="text-lg font-black text-slate-800">{report?.totalDepartments} воҳид</span>
                 </div>
              </div>
           </PremiumCard>
        </div>

        {/* ── Export Suite ──────────────────────────────────── */}
        <PremiumCard className="p-8 bg-slate-900 text-white border-none shadow-2xl relative overflow-hidden group">
           <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl transition-transform group-hover:scale-150 duration-1000" />
           <div className="relative z-10">
              <div className="flex items-center justify-between mb-10">
                 <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-2xl shadow-emerald-500/40">
                       <FileSpreadsheet className="h-7 w-7" />
                    </div>
                    <div>
                       <h3 className="text-2xl font-black tracking-tight">Экспорт ба Excel</h3>
                       <p className="text-emerald-500/60 text-xs font-black uppercase tracking-widest mt-1">Advanced Reporting Suite</p>
                    </div>
                 </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                 <ExportButton label="Рӯйхати донишҷӯён" icon={GraduationCap} onClick={() => setActiveDialog("students")} />
                 <ExportButton label="Рӯйхати омӯзгорон" icon={BookOpen} onClick={() => setActiveDialog("teachers")} />
                 <ExportButton label="Рӯйхати қарздорон" icon={WalletCards} onClick={() => setActiveDialog("debt")} />
                 <ExportButton label="Давомоти кулл" icon={CalendarDays} onClick={() => setActiveDialog("attendance")} />
              </div>
           </div>
        </PremiumCard>

      </div>

      {/* --- Export Dialogs --- */}
      <StudentExportDialog 
        isOpen={activeDialog === "students"}
        onClose={() => setActiveDialog(null)}
        facultyId={facultyId}
      />

      <TeacherExportDialog 
        isOpen={activeDialog === "teachers"}
        onClose={() => setActiveDialog(null)}
        facultyId={facultyId}
      />
      <DebtExportDialog 
        isOpen={activeDialog === "debt"}
        onClose={() => setActiveDialog(null)}
        facultyId={facultyId}
      />
      <AttendanceExportDialog 
        isOpen={activeDialog === "attendance"}
        onClose={() => setActiveDialog(null)}
        facultyId={facultyId}
      />
    </div>
  );
}

function ReportStatCard({ label, value, icon: Icon, color, sub }: any) {
  return (
    <PremiumCard className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none relative overflow-hidden">
       <div className={cn(
          "absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-[0.03] group-hover:opacity-[0.08] transition-opacity duration-500",
          color === "emerald" ? "bg-emerald-600" : color === "rose" ? "bg-rose-600" : color === "blue" ? "bg-blue-600" : "bg-indigo-600"
       )} />
       <div className="flex justify-between items-start">
          <div className={cn(
             "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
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
             {value ?? <Skeleton className="h-8 w-16" />}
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
  const percentage = total ? Math.round((value / total) * 100) : 0;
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
            animate={{ width: `${hideTotal ? 100 : percentage}%` }} 
            className={cn(
              "h-full rounded-full transition-all",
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

function ExportButton({ label, icon: Icon, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className="flex items-center justify-between p-5 rounded-2xl bg-white/5 hover:bg-white/10 transition-all border border-white/5 group/btn"
    >
       <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover/btn:bg-emerald-500/20 group-hover/btn:scale-110 transition-all">
             <Icon className="h-5 w-5 text-emerald-400 group-hover/btn:text-emerald-400" />
          </div>
          <span className="text-sm font-black text-emerald-100/80 group-hover/btn:text-white transition-colors">{label}</span>
       </div>
       <ChevronRight className="h-4 w-4 text-white/20 group-hover/btn:text-white transition-colors" />
    </button>
  );
}
