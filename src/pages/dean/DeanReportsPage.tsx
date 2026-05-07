import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard } from "@/components/smart";
import { Users2, GraduationCap, Building2, BookOpen, AlertTriangle, Award, Receipt, TrendingUp } from "lucide-react";

interface Report {
  totalStudents: number;
  activeStudents: number;
  expelledStudents: number;
  academicLeave: number;
  totalGroups: number;
  totalDepartments: number;
  totalTeachers: number;
  totalCurriculum: number;
  riskAlerts: number;
  pendingContracts: number;
  totalDebt: number;
  averageGpa: number | null;
}

export default function DeanReportsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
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
        supabase.from("students").select("id, status").eq("faculty_id", facultyId),
        supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
        supabase.from("departments").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId).is("deleted_at", null),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("faculty_id", facultyId).is("revoked_at", null),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
        supabase.from("risk_alerts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("is_resolved", false).eq("students.faculty_id", facultyId),
        supabase.from("student_contracts").select("students!inner(faculty_id)", { count: "exact", head: true }).eq("status", "submitted").eq("students.faculty_id", facultyId),
        supabase.from("student_contracts").select("balance_amount, students!inner(faculty_id)").eq("students.faculty_id", facultyId),
        supabase.from("final_results").select("final_score, student:students!inner(faculty_id)").eq("student.faculty_id", facultyId),
      ]);

      const totalDebt = (contracts ?? []).reduce((acc: number, c: any) => acc + (Number(c.balance_amount) || 0), 0);
      const valid = (results ?? []).filter((r: any) => r.final_score != null);
      const averageGpa = valid.length > 0 ? valid.reduce((a: number, r: any) => a + Number(r.final_score), 0) / valid.length : null;

      setReport({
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
      });
    })();
  }, [facultyId]);

  return (
    <div className="space-y-4">
      <SmartCard title="Гузориши умумии факултет" number="01">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SmartStatCard label="Ҳамаи донишҷӯён" value={report?.totalStudents ?? "—"} icon={GraduationCap} tone="blue" />
          <SmartStatCard label="Фаъол" value={report?.activeStudents ?? "—"} icon={Users2} tone="green" />
          <SmartStatCard label="Хориҷшуда" value={report?.expelledStudents ?? "—"} icon={AlertTriangle} tone="rose" />
          <SmartStatCard label="Дар таътил" value={report?.academicLeave ?? "—"} icon={Users2} tone="amber" />
          <SmartStatCard label="Гурӯҳҳо" value={report?.totalGroups ?? "—"} icon={Users2} tone="violet" />
          <SmartStatCard label="Кафедраҳо" value={report?.totalDepartments ?? "—"} icon={Building2} tone="cyan" />
          <SmartStatCard label="Омӯзгорон" value={report?.totalTeachers ?? "—"} icon={BookOpen} tone="orange" />
          <SmartStatCard label="Нақшаҳо" value={report?.totalCurriculum ?? "—"} icon={Award} tone="slate" />
        </div>
      </SmartCard>

      <SmartCard title="Нишондиҳандаҳои молиявӣ ва академӣ" number="02">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SmartStatCard label="GPA умумӣ" value={report?.averageGpa?.toFixed(2) ?? "—"} icon={TrendingUp} tone="green" />
          <SmartStatCard label="Хатарҳо" value={report?.riskAlerts ?? "—"} icon={AlertTriangle} tone="rose" />
          <SmartStatCard label="Тасдиқҳои интизорӣ" value={report?.pendingContracts ?? "—"} icon={Receipt} tone="amber" />
          <SmartStatCard label="Бақияи пардохти умумӣ (TJS)" value={report?.totalDebt?.toLocaleString() ?? "—"} icon={Receipt} tone="orange" />
        </div>
      </SmartCard>
    </div>
  );
}
