import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Users2, GraduationCap, Building2, BookOpen, 
  AlertTriangle, Award, Receipt, TrendingUp, 
  FileSpreadsheet, UserCheck, 
  WalletCards, ScrollText
} from "lucide-react";
import { ExcelExportDialog } from "@/components/smart/ExcelExportDialog";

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
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDialog, setActiveDialog] = useState<string | null>(null);

  useEffect(() => {
    if (!facultyId) {
      setLoading(false);
      return;
    }
    (async () => {
      setLoading(true);
      try {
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
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [facultyId]);

  if (!facultyId) return null;

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
         <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Гузоришҳои Деканат</h1>
            <p className="text-sm text-slate-400 font-bold uppercase tracking-widest mt-1">Deanery Analytical Hub</p>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <SmartCard title="Омори донишҷӯён ва сохтор" number="01">
          {loading ? (
            <div className="grid grid-cols-2 gap-4"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /></div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <SmartStatCard label="Ҳамаи донишҷӯён" value={report?.totalStudents ?? 0} icon={GraduationCap} tone="blue" />
              <SmartStatCard label="Фаъол" value={report?.activeStudents ?? 0} icon={UserCheck} tone="green" />
              <SmartStatCard label="Гурӯҳҳо" value={report?.totalGroups ?? 0} icon={Users2} tone="violet" />
              <SmartStatCard label="Омӯзгорон" value={report?.totalTeachers ?? 0} icon={BookOpen} tone="orange" />
            </div>
          )}
        </SmartCard>

        <SmartCard title="Нишондиҳандаҳои сифатӣ" number="02">
          {loading ? (
            <div className="grid grid-cols-2 gap-4"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-24 rounded-2xl" /></div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <SmartStatCard label="GPA миёна" value={report?.averageGpa?.toFixed(2) ?? "—"} icon={TrendingUp} tone="emerald" />
              <SmartStatCard label="Хатарҳо" value={report?.riskAlerts ?? 0} icon={AlertTriangle} tone="rose" />
              <SmartStatCard label="Қарзи умумӣ (TJS)" value={report?.totalDebt?.toLocaleString() ?? 0} icon={Receipt} tone="amber" />
              <SmartStatCard label="Тасдиқҳо" value={report?.pendingContracts ?? 0} icon={WalletCards} tone="cyan" />
            </div>
          )}
        </SmartCard>
      </div>

      <SmartCard title="Маркази Экспорт ба Excel" number="03" tone="emerald">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
           <Button variant="outline" className="h-24 rounded-2xl border-dashed border-slate-200 flex items-center justify-start gap-4 px-6 hover:bg-emerald-50/50 hover:border-emerald-200 transition-all group" onClick={() => setActiveDialog("students")}>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm"><FileSpreadsheet className="h-6 w-6" /></div>
              <div className="text-left">
                 <p className="text-sm font-black text-slate-800 uppercase tracking-tight">Рӯйхати донишҷӯён</p>
                 <p className="text-[10px] font-bold text-slate-400">Танзими сутунҳо ва Excel</p>
              </div>
           </Button>

           <Button variant="outline" className="h-24 rounded-2xl border-dashed border-slate-200 flex items-center justify-start gap-4 px-6 hover:bg-emerald-50/50 hover:border-emerald-200 transition-all group" onClick={() => setActiveDialog("teachers")}>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm"><Users2 className="h-6 w-6" /></div>
              <div className="text-left">
                 <p className="text-sm font-black text-slate-800 uppercase tracking-tight">Рӯйхати омӯзгорон</p>
                 <p className="text-[10px] font-bold text-slate-400">Танзими сутунҳо ва Excel</p>
              </div>
           </Button>

           <Button variant="outline" className="h-24 rounded-2xl border-dashed border-slate-200 flex items-center justify-start gap-4 px-6 hover:bg-emerald-50/50 hover:border-emerald-200 transition-all group" onClick={() => setActiveDialog("debt")}>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm"><WalletCards className="h-6 w-6" /></div>
              <div className="text-left">
                 <p className="text-sm font-black text-slate-800 uppercase tracking-tight">Рӯйхати қарздорон</p>
                 <p className="text-[10px] font-bold text-slate-400">Танзими сутунҳо ва Excel</p>
              </div>
           </Button>
        </div>
      </SmartCard>

      {/* --- Export Dialogs with full columns --- */}
      <ExcelExportDialog 
        isOpen={activeDialog === "students"}
        onClose={() => setActiveDialog(null)}
        title="Рӯйхати донишҷӯён (Танзими Excel)"
        fileName="ruyxati_donishjuyon_dekant"
        columns={[
          { key: "id", label: "ID Донишҷӯ" },
          { key: "profile.last_name", label: "Фамилия" },
          { key: "profile.first_name", label: "Ном" },
          { key: "profile.middle_name", label: "Номи падар" },
          { key: "group.name", label: "Гурӯҳ" },
          { key: "status", label: "Ҳолати таҳсил" },
          { key: "profile.phone", label: "Телефон" },
          { key: "profile.email", label: "Почтаи электронӣ" },
          { key: "profile.gender", label: "Ҷинс" },
          { key: "profile.birth_date", label: "Санаи таваллуд" },
          { key: "created_at", label: "Санаи бақайдгирӣ" },
        ]}
        fetchData={async () => {
          const { data } = await supabase
            .from("students")
            .select("id, status, created_at, profile:profiles(first_name, last_name, middle_name, phone, email, gender, birth_date), group:groups(name)")
            .eq("faculty_id", facultyId);
          return data || [];
        }}
      />

      <ExcelExportDialog 
        isOpen={activeDialog === "teachers"}
        onClose={() => setActiveDialog(null)}
        title="Рӯйхати омӯзгорон (Танзими Excel)"
        fileName="ruyxati_omuzgoron_dekant"
        columns={[
          { key: "id", label: "ID Омӯзгор" },
          { key: "profile.last_name", label: "Фамилия" },
          { key: "profile.first_name", label: "Ном" },
          { key: "profile.middle_name", label: "Номи падар" },
          { key: "profile.phone", label: "Телефон" },
          { key: "profile.email", label: "Почта" },
          { key: "faculty.name_tg", label: "Факултет" },
        ]}
        fetchData={async () => {
          const { data } = await supabase
            .from("user_roles")
            .select("id, profile:profiles(first_name, last_name, middle_name, phone, email), faculty:faculties(name_tg)")
            .eq("role", "teacher")
            .eq("faculty_id", facultyId);
          return data || [];
        }}
      />

      <ExcelExportDialog 
        isOpen={activeDialog === "debt"}
        onClose={() => setActiveDialog(null)}
        title="Рӯйхати қарздорон (Танзими Excel)"
        fileName="ruyxati_qarzdoron_dekant"
        columns={[
          { key: "student.profile.last_name", label: "Фамилия" },
          { key: "student.profile.first_name", label: "Ном" },
          { key: "student.group.name", label: "Гурӯҳ" },
          { key: "amount", label: "Маблағи умумӣ (TJS)" },
          { key: "paid_amount", label: "Пардохтшуда" },
          { key: "balance_amount", label: "Қарз" },
          { key: "updated_at", label: "Санаи охирини пардохт" },
        ]}
        fetchData={async () => {
          const { data } = await supabase
            .from("student_contracts")
            .select("amount, paid_amount, balance_amount, updated_at, student:students!inner(profile:profiles(first_name, last_name), group:groups(name))")
            .eq("student.faculty_id", facultyId)
            .gt("balance_amount", 0);
          return data || [];
        }}
      />
    </div>
  );
}
