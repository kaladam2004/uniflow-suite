import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import {
  BarChart3, TrendingUp, Award, Users, GraduationCap,
  AlertTriangle, FileText, Target,
} from "lucide-react";

export default function RectorStrategicReportsPage() {
  const { data: counts } = useQuery({
    queryKey: ["rector-strategic-counts"],
    queryFn: async () => {
      try {
        const [students, teachers, faculties, departments, groups, curriculum, syllabi] = await Promise.all([
          supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
          supabase.from("faculties").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("departments").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null),
          supabase.from("curriculum_plans").select("id", { count: "exact", head: true }),
          supabase.from("syllabi").select("id", { count: "exact", head: true }),
          // risk_alerts table might not exist yet
        ]);

        return {
          students:    students.count    ?? 0,
          teachers:    teachers.count    ?? 0,
          faculties:   faculties.count   ?? 0,
          departments: departments.count ?? 0,
          groups:      groups.count      ?? 0,
          curriculum:  curriculum.count  ?? 0,
          syllabi:     syllabi.count     ?? 0,
          risks:       0, // Mocked for now
        };
      } catch (err) {
        console.error("Rector counts error:", err);
        return {
          students: 0, teachers: 0, faculties: 0, departments: 0, groups: 0, curriculum: 0, syllabi: 0, risks: 0
        };
      }
    },
  });

  const { data: grades = [] } = useQuery({
    queryKey: ["rector-strategic-grades"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("final_score, is_passed")
        .limit(10000);
      if (error) throw error;
      return (data ?? []) as { final_score: number | null; is_passed: boolean }[];
    },
  });

  const { data: contracts = [] } = useQuery({
    queryKey: ["rector-strategic-contracts"],
    queryFn: async () => {
      // student_contracts table might not exist yet
      /*
      const { data, error } = await supabase
        .from("student_contracts")
        .select("balance_amount, paid_amount");
      if (error) throw error;
      return (data ?? []) as { balance_amount: number | null; paid_amount: number | null }[];
      */
      return [];
    },
  });

  const gradeStats = useMemo(() => {
    const valid = grades.filter((g) => g.final_score != null);
    const avgGpa = valid.length > 0
      ? +(valid.reduce((a, g) => a + Number(g.final_score), 0) / valid.length).toFixed(2)
      : 0;
    const topGrade = valid.length > 0 ? Math.max(...valid.map((g) => Number(g.final_score))) : 0;
    const passed = grades.filter((g) => g.is_passed).length;
    const failed = grades.filter((g) => g.is_passed === false).length;
    return { avgGpa, topGrade, passed, failed, total: grades.length };
  }, [grades]);

  const contractStats = useMemo(() => {
    const paid = contracts.filter(
      (c) => Number(c.balance_amount ?? 0) === 0 && Number(c.paid_amount ?? 0) > 0
    ).length;
    return { total: contracts.length, paid };
  }, [contracts]);

  const passRate     = gradeStats.total > 0 ? Math.round((gradeStats.passed / gradeStats.total) * 100) : 0;
  const teacherRatio = counts && counts.teachers > 0 ? Math.round(counts.students / counts.teachers) : 0;
  const loading      = !counts;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <BarChart3 className="h-6 w-6 text-primary" />
        <div>
          <h2 className="text-xl font-bold">Гузоришҳои стратегӣ</h2>
          <p className="text-sm text-muted-foreground">Назари панорамӣ ба ҳолати донишгоҳ</p>
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
          Бор шуда истодааст...
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SmartStatCard label="GPA-и умумӣ"          value={gradeStats.avgGpa || "—"} icon={Award}         tone="green"  />
            <SmartStatCard label="Дараҷаи муваффақият"  value={`${passRate}%`}           icon={TrendingUp}    tone="cyan"   />
            <SmartStatCard label="Хатарҳои фаъол"       value={counts.risks}             icon={AlertTriangle} tone="orange" />
            <SmartStatCard label="Донишҷӯ / Муаллим"   value={teacherRatio || "—"}       icon={Target}        tone="violet" />
          </section>

          <section className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <SmartCard number={1} title="Ҳаҷми донишгоҳ" className="lg:col-span-6">
              <StatRow label="Факултетҳо"   value={counts.faculties}   icon={BarChart3}    />
              <StatRow label="Кафедраҳо"    value={counts.departments} icon={GraduationCap}/>
              <StatRow label="Гурӯҳҳо"     value={counts.groups}      icon={Users}        />
              <StatRow label="Донишҷӯён"   value={counts.students}    icon={GraduationCap}/>
              <StatRow label="Профессорон"  value={counts.teachers}    icon={Users}        />
            </SmartCard>

            <SmartCard number={2} title="Натиҷаҳои таҳсилӣ" className="lg:col-span-6">
              <StatRow label="Ҳамаи натиҷаҳо"  value={gradeStats.total}   icon={FileText}     />
              <StatRow label="Гузаштаҳо"        value={gradeStats.passed}  icon={Award}         accent="success" />
              <StatRow label="Нагузаштаҳо"      value={gradeStats.failed}  icon={AlertTriangle} accent="danger"  />
              <StatRow label="Баҳои олӣ"        value={gradeStats.topGrade || "—"} icon={TrendingUp} />
              <StatRow label="GPA-и миёна"      value={gradeStats.avgGpa || "—"}  icon={Award}      />
            </SmartCard>
          </section>

          <section className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <SmartCard number={3} title="Нақшаҳо ва ҳуҷҷатгузорӣ" className="lg:col-span-6">
              <StatRow label="Нақшаҳои таълимӣ" value={counts.curriculum} icon={FileText} />
              <StatRow label="Силлабусҳо"       value={counts.syllabi}    icon={FileText} />
            </SmartCard>

            <SmartCard number={4} title="Молиявӣ" className="lg:col-span-6">
              <StatRow label="Ҳамаи шартномаҳо"  value={contractStats.total} icon={FileText} />
              <StatRow label="Пурра пардохтшуда" value={contractStats.paid}  icon={Award}    accent="success" />
              <StatRow
                label="Дараҷаи пардохт"
                value={contractStats.total > 0
                  ? `${Math.round((contractStats.paid / contractStats.total) * 100)}%`
                  : "—"}
                icon={TrendingUp}
              />
            </SmartCard>
          </section>
        </>
      )}
    </div>
  );
}

function StatRow({
  label, value, icon: Icon, accent,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "success" | "danger";
}) {
  return (
    <div className="flex items-center justify-between border-b border-[hsl(var(--sm-border))] py-2 last:border-b-0">
      <div className="flex items-center gap-2 text-[12.5px] text-[hsl(var(--sm-text))]">
        <Icon className="h-3.5 w-3.5 text-[hsl(var(--sm-text-muted))]" />
        {label}
      </div>
      {accent ? (
        <SmartBadge variant={accent === "success" ? "success" : "danger"}>{value}</SmartBadge>
      ) : (
        <span className="text-[13px] font-semibold text-[hsl(var(--sm-text))]">{value}</span>
      )}
    </div>
  );
}
