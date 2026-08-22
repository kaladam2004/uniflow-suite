import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users2, GraduationCap, BookOpen, TrendingUp,
  FileSpreadsheet, WalletCards, ChevronRight,
  PieChart, Target, ShieldCheck, CalendarDays,
} from "lucide-react";
import { StudentExportDialog } from "@/components/smart/StudentExportDialog";
import { TeacherExportDialog } from "@/components/smart/TeacherExportDialog";
import { DebtExportDialog } from "@/components/smart/DebtExportDialog";
import { AttendanceExportDialog } from "@/components/smart/AttendanceExportDialog";

interface Report {
  totalStudents: number; activeStudents: number; expelledStudents: number; academicLeave: number;
  totalGroups: number; totalDepartments: number; totalTeachers: number; totalCurriculum: number;
  riskAlerts: number; pendingContracts: number; totalDebt: number; averageGpa: number;
}

function StatCard({ label, value, icon: Icon, color, bg, sub }: { label: string; value: string | number | undefined; icon: typeof Users2; color: string; bg: string; sub: string }) {
  return (
    <div className="rounded-2xl p-5 flex flex-col justify-between h-[132px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: bg }}>
        <Icon style={{ width: 18, height: 18, color }} strokeWidth={2} />
      </div>
      <div>
        <h3 className="text-[24px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{value ?? <Skeleton className="h-6 w-14" />}</h3>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
          <span className="text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{sub}</span>
        </div>
      </div>
    </div>
  );
}

function ReportItem({ label, value, total, color, hideTotal }: { label: string; value: number | undefined; total: number | undefined; color: string; hideTotal?: boolean }) {
  const percentage = total ? Math.round(((value ?? 0) / total) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{value ?? 0}</span>
          {!hideTotal && <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>/ {total}</span>}
        </div>
      </div>
      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${hideTotal ? 100 : percentage}%`, background: color }} />
      </div>
    </div>
  );
}

export default function DeanReportsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  const [activeDialog, setActiveDialog] = useState<string | null>(null);

  const { data: report } = useQuery({
    queryKey: ["dean-strategic-report", facultyId],
    enabled: !!facultyId,
    queryFn: async (): Promise<Report> => {
      const [
        { data: allStudents }, { count: totalGroups }, { count: totalDepartments },
        { count: totalTeachers }, { count: totalCurriculum }, { count: riskAlerts },
        { count: pendingContracts }, { data: contracts }, { data: results },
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

      const totalDebt = (contracts ?? []).reduce((acc, c) => acc + (Number(c.balance_amount) || 0), 0);
      const valid = (results ?? []).filter((r) => r.final_score != null);
      const averageGpa = valid.length > 0 ? valid.reduce((a, r) => a + Number(r.final_score), 0) / valid.length : 0;

      return {
        totalStudents: allStudents?.length ?? 0,
        activeStudents: (allStudents ?? []).filter((s) => s.status === "active").length,
        expelledStudents: (allStudents ?? []).filter((s) => s.status === "expelled").length,
        academicLeave: (allStudents ?? []).filter((s) => s.status === "academic_leave").length,
        totalGroups: totalGroups ?? 0, totalDepartments: totalDepartments ?? 0,
        totalTeachers: totalTeachers ?? 0, totalCurriculum: totalCurriculum ?? 0,
        riskAlerts: riskAlerts ?? 0, pendingContracts: pendingContracts ?? 0,
        totalDebt, averageGpa,
      };
    },
  });

  if (!facultyId) return null;

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Гузоришдиҳии стратегӣ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Таҳлили куллии факултет, нишондиҳандаҳои сифат ва ҳисоботи давлатӣ</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold px-3 py-1.5 rounded-xl" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
          <ShieldCheck className="h-3.5 w-3.5" />Маълумот санҷида шуд
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="GPA Миёна" value={report ? report.averageGpa.toFixed(2) : undefined} icon={TrendingUp} color="hsl(160 68% 30%)" bg="hsl(160 70% 36% / 0.12)" sub="Сифати таълим" />
        <StatCard label="Қарзи умумӣ" value={report ? `${(report.totalDebt / 1000).toFixed(1)}k` : undefined} icon={WalletCards} color="hsl(0 72% 44%)" bg="hsl(0 78% 52% / 0.1)" sub="TJS (бақия)" />
        <StatCard label="Донишҷӯён" value={report?.totalStudents} icon={GraduationCap} color="hsl(217 80% 48%)" bg="hsl(217 91% 60% / 0.12)" sub="Ҷамъи контингент" />
        <StatCard label="Гурӯҳҳо" value={report?.totalGroups} icon={Users2} color="hsl(258 76% 50%)" bg="hsl(258 83% 58% / 0.12)" sub="Воҳидҳои таълимӣ" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}><PieChart className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} /></div>
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Сохтори академӣ</h3>
          </div>
          <div className="p-5 space-y-4">
            <ReportItem label="Донишҷӯёни фаъол" value={report?.activeStudents} total={report?.totalStudents} color="hsl(160 84% 39%)" />
            <ReportItem label="Дар рухсатии академӣ" value={report?.academicLeave} total={report?.totalStudents} color="hsl(38 92% 50%)" />
            <ReportItem label="Хориҷшудагон" value={report?.expelledStudents} total={report?.totalStudents} color="hsl(0 84% 60%)" />
            <div className="flex items-center justify-between pt-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
              <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Шумораи омӯзгорон</span>
              <span className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{report?.totalTeachers} нафар</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(0 78% 52% / 0.1)" }}><Target className="h-4.5 w-4.5" style={{ color: "hsl(0 72% 44%)" }} /></div>
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Нишондиҳандаҳои назоратӣ</h3>
          </div>
          <div className="p-5 space-y-4">
            <ReportItem label="Гурӯҳи хатари академӣ" value={report?.riskAlerts} total={report?.totalStudents} color="hsl(0 84% 60%)" />
            <ReportItem label="Тасдиқҳои молиявӣ" value={report?.pendingContracts} total={100} color="hsl(38 92% 50%)" hideTotal />
            <ReportItem label="Нақшаҳои таълимӣ" value={report?.totalCurriculum} total={100} color="hsl(258 83% 58%)" hideTotal />
            <div className="flex items-center justify-between pt-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
              <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедраҳо</span>
              <span className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{report?.totalDepartments} воҳид</span>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl p-6 text-white relative overflow-hidden" style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 60%, #0f172a 100%)" }}>
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: "radial-gradient(circle, #10b981, transparent)" }} />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-11 w-11 rounded-2xl flex items-center justify-center" style={{ background: "#10b981" }}><FileSpreadsheet className="h-5.5 w-5.5" /></div>
            <div>
              <h3 className="text-[17px] font-bold">Содироти маълумот</h3>
              <p className="text-[10.5px] font-semibold uppercase tracking-widest text-emerald-300/70 mt-0.5">Ҳисоботи Excel</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: "Рӯйхати донишҷӯён", icon: GraduationCap, key: "students" },
              { label: "Рӯйхати омӯзгорон", icon: BookOpen, key: "teachers" },
              { label: "Рӯйхати қарздорон", icon: WalletCards, key: "debt" },
              { label: "Давомоти кулл", icon: CalendarDays, key: "attendance" },
            ].map((b) => (
              <button key={b.key} onClick={() => setActiveDialog(b.key)}
                className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-all border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center"><b.icon className="h-4 w-4 text-emerald-400" /></div>
                  <span className="text-[12.5px] font-semibold text-white/85">{b.label}</span>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-white/30" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <StudentExportDialog isOpen={activeDialog === "students"} onClose={() => setActiveDialog(null)} facultyId={facultyId} />
      <TeacherExportDialog isOpen={activeDialog === "teachers"} onClose={() => setActiveDialog(null)} facultyId={facultyId} />
      <DebtExportDialog isOpen={activeDialog === "debt"} onClose={() => setActiveDialog(null)} facultyId={facultyId} />
      <AttendanceExportDialog isOpen={activeDialog === "attendance"} onClose={() => setActiveDialog(null)} facultyId={facultyId} />
    </div>
  );
}
