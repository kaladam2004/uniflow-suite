import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Input } from "@/components/ui/input";
import { Users, GraduationCap, Briefcase, ShieldCheck, Search } from "lucide-react";

interface StaffRow {
  user_id: string;
  full_name: string;
  email: string | null;
  role: string;
  status: string;
}

const ROLE_LABEL: Record<string, string> = {
  super_admin:        "Супер Админ",
  rector:             "Ректор",
  academic_council:   "Шӯрои олимон",
  dean:               "Декан",
  vice_dean:          "Муовини декан",
  head_of_department: "Мудири кафедра",
  teacher:            "Муаллим",
  curator:            "Куратор",
  registrar:          "Регистратор",
  librarian:          "Китобдор",
  dormitory_manager:  "Мудири хобгоҳ",
  exam_manager:       "Мудири имтиҳон",
  test_center_admin:  "Маркази санҷиш",
};

export default function RectorStaffPage() {
  const [search, setSearch] = useState("");

  const { data: rolesData = [], isLoading } = useQuery({
    queryKey: ["rector-staff-roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .is("revoked_at", null)
        .neq("role", "student")
        .neq("role", "parent")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as { user_id: string; role: string }[];
    },
  });

  const uniqueUserIds = useMemo(
    () => Array.from(new Set(rolesData.map((r) => r.user_id))),
    [rolesData]
  );

  const { data: profiles = [] } = useQuery({
    queryKey: ["rector-staff-profiles", uniqueUserIds],
    enabled: uniqueUserIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, email, status")
        .in("user_id", uniqueUserIds)
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const rows: StaffRow[] = useMemo(() => {
    const seen = new Set<string>();
    const list: StaffRow[] = [];
    for (const r of rolesData) {
      if (seen.has(r.user_id)) continue;
      seen.add(r.user_id);
      const p = profiles.find((x: any) => x.user_id === r.user_id);
      if (!p) continue;
      list.push({
        user_id:   r.user_id,
        full_name: [p.first_name, p.last_name].filter(Boolean).join(" ") || "—",
        email:     p.email ?? null,
        role:      r.role,
        status:    p.status ?? "active",
      });
    }
    return list;
  }, [rolesData, profiles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        (r.email ?? "").toLowerCase().includes(q) ||
        (ROLE_LABEL[r.role] ?? r.role).toLowerCase().includes(q)
    );
  }, [rows, search]);

  const teachers = rolesData.filter((r) => r.role === "teacher").length;
  const deans    = rolesData.filter((r) => r.role === "dean" || r.role === "vice_dean").length;
  const heads    = rolesData.filter((r) => r.role === "head_of_department").length;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <div>
          <h2 className="text-xl font-bold">Кадрҳо</h2>
          <p className="text-sm text-muted-foreground">Профессорон, кормандон ва маъмурони донишгоҳ</p>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="Ҳамаи кадрҳо"       value={rows.length} icon={Users}         tone="blue"   />
        <SmartStatCard label="Профессорон"         value={teachers}    icon={GraduationCap} tone="violet" />
        <SmartStatCard label="Деканҳо"             value={deans}       icon={Briefcase}     tone="amber"  />
        <SmartStatCard label="Мудирони кафедра"    value={heads}       icon={ShieldCheck}   tone="cyan"   />
      </section>

      <SmartCard number={1} title="Рӯйхати кадрҳо" flush>
        <div className="mb-3 px-1">
          <div className="relative max-w-sm">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 pl-9"
              placeholder="Ҷустуҷӯ бо ном, email, вазифа..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <SmartTable
          columns={[
            { key: "n",      header: "№",       width: "40px",  render: (_: any, i: number) => <span className="text-[hsl(var(--sm-text-muted))]">{i + 1}</span> },
            { key: "name",   header: "Ном ва насаб",            render: (r: StaffRow) => <span className="font-medium">{r.full_name}</span> },
            { key: "email",  header: "Email",                   render: (r: StaffRow) => <span className="text-[hsl(var(--sm-text-muted))] text-xs">{r.email ?? "—"}</span> },
            { key: "role",   header: "Вазифа",                  render: (r: StaffRow) => <SmartBadge variant="violet">{ROLE_LABEL[r.role] ?? r.role}</SmartBadge> },
            {
              key: "status", header: "Ҳолат",
              render: (r: StaffRow) => (
                <SmartBadge variant={r.status === "active" ? "success" : "neutral"}>
                  {r.status === "active" ? "Фаъол" : r.status}
                </SmartBadge>
              ),
            },
          ]}
          rows={filtered}
          rowKey={(r: StaffRow) => r.user_id + r.role}
          emptyMessage={isLoading ? "Бор шуда истодааст..." : "Кадр нест"}
        />
        <div className="px-1 py-2 text-xs text-muted-foreground">
          Ҷамъ: {filtered.length} нафар {search ? `(аз ${rows.length})` : ""}
        </div>
      </SmartCard>
    </div>
  );
}
