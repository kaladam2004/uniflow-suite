import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartShell, SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Building2, GraduationCap, Users, Eye } from "lucide-react";
import { RECTOR_NAV } from "./_rectorNav";

interface Row {
  id: string;
  name: string;
  code: string | null;
  dean: string | null;
  departments: number;
  groups: number;
  students: number;
}

export default function RectorFacultiesPage() {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: facs } = await supabase
        .from("faculties")
        .select("id, name_tg, code, dean_user_id")
        .is("deleted_at", null)
        .order("name_tg");
      if (!facs) { setLoading(false); return; }

      const deanIds = facs.map((f: any) => f.dean_user_id).filter(Boolean);
      const { data: deans } = deanIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", deanIds)
        : { data: [] as any[] };

      const enriched: Row[] = await Promise.all(
        facs.map(async (f: any) => {
          const [{ count: dc }, { count: gc }, { count: sc }] = await Promise.all([
            supabase.from("departments").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
            supabase.from("groups").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
            supabase.from("students").select("id", { count: "exact", head: true }).eq("faculty_id", f.id).is("deleted_at", null),
          ]);
          const dean = deans?.find((d: any) => d.user_id === f.dean_user_id);
          return {
            id: f.id,
            name: f.name_tg,
            code: f.code ?? null,
            dean: dean ? `${dean.first_name ?? ""} ${dean.last_name ?? ""}`.trim() : null,
            departments: dc ?? 0,
            groups: gc ?? 0,
            students: sc ?? 0,
          };
        })
      );
      if (!cancelled) {
        setRows(enriched);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const totalStudents = rows.reduce((a, r) => a + r.students, 0);
  const totalDepartments = rows.reduce((a, r) => a + r.departments, 0);
  const totalGroups = rows.reduce((a, r) => a + r.groups, 0);

  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email || "Ректор";

  return (
    <SmartShell
      brand="SMART UMS · Ректорат"
      user={{ name: userName, role: "Ректори донишгоҳ", avatarUrl: profile?.avatar_url }}
      items={RECTOR_NAV}
      pageTitle="Факултетҳо"
      pageSubtitle="Назари умумӣ ба тамоми факултетҳои донишгоҳ"
    >
      <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="Факултетҳо" value={rows.length} icon={Building2} tone="rose" />
        <SmartStatCard label="Кафедраҳо" value={totalDepartments} icon={GraduationCap} tone="amber" />
        <SmartStatCard label="Гурӯҳҳо" value={totalGroups} icon={Users} tone="violet" />
        <SmartStatCard label="Донишҷӯён" value={totalStudents} icon={Users} tone="blue" />
      </section>

      <SmartCard number={1} title="Рӯйхати факултетҳо" flush>
        <SmartTable
          columns={[
            { key: "n", header: "№", width: "40px", render: (_: any, i: number) => i + 1 },
            { key: "name", header: "Факултет", render: (r: Row) => <span className="font-medium">{r.name}</span> },
            { key: "code", header: "Коди", render: (r: Row) => <span className="font-mono text-[11px]">{r.code ?? "—"}</span> },
            { key: "dean", header: "Декан", render: (r: Row) => r.dean ?? <span className="text-[hsl(var(--sm-text-muted))]">Тайин нашудааст</span> },
            { key: "d", header: "Кафедра", numeric: true, render: (r: Row) => r.departments },
            { key: "g", header: "Гурӯҳ", numeric: true, render: (r: Row) => r.groups },
            { key: "s", header: "Донишҷӯ", numeric: true, render: (r: Row) => <SmartBadge variant="info">{r.students}</SmartBadge> },
            {
              key: "act", header: "", width: "60px",
              render: (r: Row) => (
                <button onClick={() => navigate(`/admin/faculties`)} className="smart-btn smart-btn-ghost">
                  <Eye className="h-3.5 w-3.5" />
                </button>
              ),
            },
          ]}
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Бор шуда истодааст..." : "Факултет нест"}
        />
      </SmartCard>
    </SmartShell>
  );
}
