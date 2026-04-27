import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  userId: string;
  fullName: string;
  role: string;
  departmentName: string | null;
  email: string | null;
}

const ROLE_LABEL: Record<string, string> = {
  teacher: "Омӯзгор",
  head_of_department: "Сардори кафедра",
  vice_dean: "Муовини декан",
  dean: "Декан",
  curator: "Кафедрадор",
};

export default function DeanTeachersPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("user_roles")
        .select("user_id, role, department:departments(name_tg), user:profiles!user_roles_user_id_fkey(first_name, last_name, email)")
        .eq("faculty_id", facultyId)
        .in("role", ["teacher", "head_of_department", "vice_dean", "dean", "curator"])
        .is("revoked_at", null)
        .limit(300);

      setRows(
        (data ?? []).map((r: any) => ({
          userId: r.user_id,
          fullName: [r.user?.last_name, r.user?.first_name].filter(Boolean).join(" ") || "—",
          role: r.role,
          departmentName: r.department?.name_tg ?? null,
          email: r.user?.email ?? null,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Кадрҳои факултет (${rows.length})`} number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => `${r.userId}-${r.role}`}
        emptyMessage={loading ? "Боргузорӣ…" : "Кадрҳо нестанд"}
        columns={[
          { key: "name", header: "Ному насаб", render: (r) => <span className="font-medium">{r.fullName}</span> },
          { key: "role", header: "Роль", render: (r) => <SmartBadge variant="info">{ROLE_LABEL[r.role] ?? r.role}</SmartBadge>, width: "160px" },
          { key: "dep", header: "Кафедра", render: (r) => r.departmentName ?? "—" },
          { key: "email", header: "Email", render: (r) => <span className="text-xs text-[hsl(var(--sm-text-muted))]">{r.email ?? "—"}</span> },
        ]}
      />
    </SmartCard>
  );
}
