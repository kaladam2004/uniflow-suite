import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartShell, SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Users, GraduationCap, Briefcase, ShieldCheck } from "lucide-react";
import { RECTOR_NAV } from "./_rectorNav";

interface StaffRow {
  user_id: string;
  full_name: string;
  email: string | null;
  role: string;
  status: string;
}

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Супер Админ",
  rector: "Ректор",
  academic_council: "Шӯрои олимон",
  dean: "Декан",
  vice_dean: "Муовини декан",
  head_of_department: "Мудири кафедра",
  teacher: "Муаллим",
  curator: "Куратор",
  registrar: "Регистратор",
  librarian: "Китобдор",
  dormitory_manager: "Мудири хобгоҳ",
  exam_manager: "Мудири имтиҳон",
  test_center_admin: "Маркази санҷиш",
};

export default function RectorStaffPage() {
  const { profile, user } = useAuth();
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [counts, setCounts] = useState({ teachers: 0, deans: 0, heads: 0, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: rolesData } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .is("revoked_at", null)
        .neq("role", "student")
        .neq("role", "parent")
        .order("created_at", { ascending: false })
        .limit(200);

      if (!rolesData) { setLoading(false); return; }

      const userIds = Array.from(new Set(rolesData.map((r: any) => r.user_id)));
      const { data: profiles } = userIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name, email, status").in("user_id", userIds).is("deleted_at", null)
        : { data: [] as any[] };

      const seen = new Set<string>();
      const list: StaffRow[] = [];
      for (const r of rolesData) {
        if (seen.has(r.user_id)) continue;
        seen.add(r.user_id);
        const p = profiles?.find((x: any) => x.user_id === r.user_id);
        if (!p) continue;
        list.push({
          user_id: r.user_id,
          full_name: [p.first_name, p.last_name].filter(Boolean).join(" ") || "—",
          email: p.email,
          role: r.role,
          status: p.status ?? "active",
        });
      }

      const teachers = rolesData.filter((r: any) => r.role === "teacher").length;
      const deans = rolesData.filter((r: any) => r.role === "dean" || r.role === "vice_dean").length;
      const heads = rolesData.filter((r: any) => r.role === "head_of_department").length;

      if (!cancelled) {
        setRows(list);
        setCounts({ teachers, deans, heads, total: list.length });
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email || "Ректор";

  return (
    <SmartShell
      brand="SMART UMS · Ректорат"
      user={{ name: userName, role: "Ректори донишгоҳ", avatarUrl: profile?.avatar_url }}
      items={RECTOR_NAV}
      pageTitle="Кадрҳо"
      pageSubtitle="Профессорон, кормандон ва маъмурони донишгоҳ"
    >
      <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="Ҳамаи кадрҳо" value={counts.total} icon={Users} tone="blue" />
        <SmartStatCard label="Профессорон" value={counts.teachers} icon={GraduationCap} tone="violet" />
        <SmartStatCard label="Деканҳо" value={counts.deans} icon={Briefcase} tone="amber" />
        <SmartStatCard label="Мудирони кафедра" value={counts.heads} icon={ShieldCheck} tone="cyan" />
      </section>

      <SmartCard number={1} title="Рӯйхати кадрҳо" flush>
        <SmartTable
          columns={[
            { key: "n", header: "№", width: "40px", render: (_: any, i: number) => i + 1 },
            { key: "name", header: "Ном ва насаб", render: (r: StaffRow) => <span className="font-medium">{r.full_name}</span> },
            { key: "email", header: "Email", render: (r: StaffRow) => <span className="text-[hsl(var(--sm-text-muted))]">{r.email ?? "—"}</span> },
            { key: "role", header: "Вазифа", render: (r: StaffRow) => <SmartBadge variant="violet">{ROLE_LABEL[r.role] ?? r.role}</SmartBadge> },
            { key: "status", header: "Статус", render: (r: StaffRow) => <SmartBadge variant={r.status === "active" ? "success" : "neutral"}>{r.status}</SmartBadge> },
          ]}
          rows={rows}
          rowKey={(r) => r.user_id + r.role}
          emptyMessage={loading ? "Бор шуда истодааст..." : "Кадр нест"}
        />
      </SmartCard>
    </SmartShell>
  );
}
