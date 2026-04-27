import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartShell, SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { TrendingUp, AlertTriangle, Award, GraduationCap } from "lucide-react";
import { RECTOR_NAV } from "./_rectorNav";

interface FacultyPerf {
  id: string;
  name: string;
  total: number;
  avgGpa: number | null;
  passRate: number | null;
  atRisk: number;
}

export default function RectorPerformancePage() {
  const { profile, user } = useAuth();
  const [rows, setRows] = useState<FacultyPerf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: facs } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null);
      if (!facs) { setLoading(false); return; }

      const enriched: FacultyPerf[] = await Promise.all(
        facs.map(async (f: any) => {
          const { data: studs } = await supabase.from("students").select("id").eq("faculty_id", f.id).is("deleted_at", null);
          const ids = (studs ?? []).map((s: any) => s.id);
          if (ids.length === 0) {
            return { id: f.id, name: f.name_tg, total: 0, avgGpa: null, passRate: null, atRisk: 0 };
          }
          const [{ data: grades }, { count: risks }] = await Promise.all([
            supabase.from("final_results").select("numeric_grade, is_passed").in("student_id", ids),
            supabase.from("risk_alerts").select("id", { count: "exact", head: true }).in("student_id", ids).eq("is_resolved", false),
          ]);
          const valid = (grades ?? []).filter((g: any) => g.numeric_grade != null);
          const avgGpa = valid.length > 0
            ? +(valid.reduce((a: number, g: any) => a + Number(g.numeric_grade), 0) / valid.length).toFixed(2)
            : null;
          const passRate = (grades && grades.length > 0)
            ? Math.round((grades.filter((g: any) => g.is_passed).length / grades.length) * 100)
            : null;
          return { id: f.id, name: f.name_tg, total: ids.length, avgGpa, passRate, atRisk: risks ?? 0 };
        })
      );

      if (!cancelled) {
        setRows(enriched);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const overallGpa = (() => {
    const v = rows.filter(r => r.avgGpa != null);
    return v.length > 0 ? +(v.reduce((a, r) => a + (r.avgGpa ?? 0), 0) / v.length).toFixed(2) : 0;
  })();
  const overallPass = (() => {
    const v = rows.filter(r => r.passRate != null);
    return v.length > 0 ? Math.round(v.reduce((a, r) => a + (r.passRate ?? 0), 0) / v.length) : 0;
  })();
  const totalAtRisk = rows.reduce((a, r) => a + r.atRisk, 0);
  const totalStudents = rows.reduce((a, r) => a + r.total, 0);

  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email || "Ректор";

  return (
    <SmartShell
      brand="SMART UMS · Ректорат"
      user={{ name: userName, role: "Ректори донишгоҳ", avatarUrl: profile?.avatar_url }}
      items={RECTOR_NAV}
      pageTitle="Натиҷаҳои таҳсил"
      pageSubtitle="Аналитикаи академии тамоми факултетҳо"
    >
      <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="GPA-и умумӣ" value={overallGpa || "—"} icon={Award} tone="green" />
        <SmartStatCard label="Дараҷаи муваффақият" value={`${overallPass}%`} icon={TrendingUp} tone="cyan" />
        <SmartStatCard label="Хатарҳои фаъол" value={totalAtRisk} icon={AlertTriangle} tone="orange" />
        <SmartStatCard label="Шумораи донишҷӯён" value={totalStudents} icon={GraduationCap} tone="blue" />
      </section>

      <SmartCard number={1} title="Натиҷаҳои факултетҳо" flush>
        <SmartTable
          columns={[
            { key: "n", header: "№", width: "40px", render: (_: any, i: number) => i + 1 },
            { key: "name", header: "Факултет", render: (r: FacultyPerf) => <span className="font-medium">{r.name}</span> },
            { key: "total", header: "Донишҷӯ", numeric: true, render: (r: FacultyPerf) => r.total },
            { key: "gpa", header: "GPA", numeric: true, render: (r: FacultyPerf) => r.avgGpa ?? "—" },
            {
              key: "pass", header: "Муваффақият",
              render: (r: FacultyPerf) =>
                r.passRate == null
                  ? <span className="text-[hsl(var(--sm-text-muted))]">—</span>
                  : <SmartBadge variant={r.passRate >= 75 ? "success" : r.passRate >= 50 ? "warn" : "danger"}>{r.passRate}%</SmartBadge>,
            },
            {
              key: "risk", header: "Дар хатар", numeric: true,
              render: (r: FacultyPerf) => r.atRisk > 0
                ? <SmartBadge variant="danger">{r.atRisk}</SmartBadge>
                : <SmartBadge variant="success">0</SmartBadge>,
            },
          ]}
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Бор шуда истодааст..." : "Маълумот нест"}
        />
      </SmartCard>
    </SmartShell>
  );
}
