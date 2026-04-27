import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartShell, SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import { BarChart3, TrendingUp, Award, Users, GraduationCap, AlertTriangle, FileText, Target } from "lucide-react";
import { RECTOR_NAV } from "./_rectorNav";

interface Snapshot {
  students: number;
  teachers: number;
  faculties: number;
  departments: number;
  groups: number;
  curriculum: number;
  syllabi: number;
  finalResults: number;
  passed: number;
  failed: number;
  avgGpa: number;
  topGrade: number;
  risks: number;
  contracts: number;
  paidContracts: number;
}

export default function RectorStrategicReportsPage() {
  const { profile, user } = useAuth();
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [
        students, teachers, faculties, departments, groups, curriculum, syllabi,
        grades, risks, contracts,
      ] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "teacher").is("revoked_at", null),
        supabase.from("faculties").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("departments").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("curriculum_plans").select("id", { count: "exact", head: true }),
        supabase.from("syllabi").select("id", { count: "exact", head: true }),
        supabase.from("final_results").select("numeric_grade, is_passed"),
        supabase.from("risk_alerts").select("id", { count: "exact", head: true }).eq("is_resolved", false),
        supabase.from("student_contracts").select("balance_amount, paid_amount"),
      ]);

      const g = (grades.data ?? []) as any[];
      const valid = g.filter((x) => x.numeric_grade != null);
      const avgGpa = valid.length > 0 ? +(valid.reduce((a, x) => a + Number(x.numeric_grade), 0) / valid.length).toFixed(2) : 0;
      const topGrade = valid.length > 0 ? Math.max(...valid.map((x) => Number(x.numeric_grade))) : 0;
      const passed = g.filter((x) => x.is_passed).length;
      const failed = g.filter((x) => x.is_passed === false).length;

      const c = (contracts.data ?? []) as any[];
      const paidContracts = c.filter((x) => Number(x.balance_amount ?? 0) === 0 && Number(x.paid_amount ?? 0) > 0).length;

      if (!cancelled) {
        setSnap({
          students: students.count ?? 0,
          teachers: teachers.count ?? 0,
          faculties: faculties.count ?? 0,
          departments: departments.count ?? 0,
          groups: groups.count ?? 0,
          curriculum: curriculum.count ?? 0,
          syllabi: syllabi.count ?? 0,
          finalResults: g.length,
          passed,
          failed,
          avgGpa,
          topGrade,
          risks: risks.count ?? 0,
          contracts: c.length,
          paidContracts,
        });
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email || "Ректор";
  const passRate = snap && snap.finalResults > 0 ? Math.round((snap.passed / snap.finalResults) * 100) : 0;
  const teacherToStudent = snap && snap.teachers > 0 ? Math.round(snap.students / snap.teachers) : 0;

  return (
    <SmartShell
      brand="SMART UMS · Ректорат"
      user={{ name: userName, role: "Ректори донишгоҳ", avatarUrl: profile?.avatar_url }}
      items={RECTOR_NAV}
      pageTitle="Гузоришҳои стратегӣ"
      pageSubtitle="Назари панорамӣ ба ҳолати донишгоҳ"
    >
      {loading || !snap ? (
        <div className="rounded-lg border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface))] p-8 text-center text-[13px] text-[hsl(var(--sm-text-muted))]">
          Бор шуда истодааст...
        </div>
      ) : (
        <>
          <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SmartStatCard label="GPA-и умумӣ" value={snap.avgGpa || "—"} icon={Award} tone="green" />
            <SmartStatCard label="Дараҷаи муваффақият" value={`${passRate}%`} icon={TrendingUp} tone="cyan" />
            <SmartStatCard label="Хатарҳои фаъол" value={snap.risks} icon={AlertTriangle} tone="orange" />
            <SmartStatCard label="Студент / Муаллим" value={teacherToStudent || "—"} icon={Target} tone="violet" />
          </section>

          <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <SmartCard number={1} title="Ҳаҷми донишгоҳ" className="lg:col-span-6">
              <Row label="Факултетҳо" value={snap.faculties} icon={BarChart3} />
              <Row label="Кафедраҳо" value={snap.departments} icon={GraduationCap} />
              <Row label="Гурӯҳҳо" value={snap.groups} icon={Users} />
              <Row label="Донишҷӯён" value={snap.students} icon={GraduationCap} />
              <Row label="Профессорон" value={snap.teachers} icon={Users} />
            </SmartCard>

            <SmartCard number={2} title="Натиҷаҳои таҳсилӣ" className="lg:col-span-6">
              <Row label="Ҳамаи натиҷаҳо" value={snap.finalResults} icon={FileText} />
              <Row label="Гузаштаҳо" value={snap.passed} icon={Award} accent="success" />
              <Row label="Нагузаштаҳо" value={snap.failed} icon={AlertTriangle} accent="danger" />
              <Row label="Баҳои олӣ" value={snap.topGrade || "—"} icon={TrendingUp} />
              <Row label="GPA-и миёна" value={snap.avgGpa || "—"} icon={Award} />
            </SmartCard>
          </section>

          <section className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <SmartCard number={3} title="Нақшаҳо ва ҳуҷҷатгузорӣ" className="lg:col-span-6">
              <Row label="Нақшаҳои таълимӣ" value={snap.curriculum} icon={FileText} />
              <Row label="Силлабусҳо" value={snap.syllabi} icon={FileText} />
            </SmartCard>

            <SmartCard number={4} title="Молиявӣ" className="lg:col-span-6">
              <Row label="Ҳамаи шартномаҳо" value={snap.contracts} icon={FileText} />
              <Row label="Пурра пардохтшуда" value={snap.paidContracts} icon={Award} accent="success" />
              <Row
                label="Дараҷаи пардохт"
                value={snap.contracts > 0 ? `${Math.round((snap.paidContracts / snap.contracts) * 100)}%` : "—"}
                icon={TrendingUp}
              />
            </SmartCard>
          </section>
        </>
      )}
    </SmartShell>
  );
}

function Row({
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
