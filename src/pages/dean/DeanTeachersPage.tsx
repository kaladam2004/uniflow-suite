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
      try {
        setLoading(true);
        const { data: rolesData } = await supabase
          .from("user_roles")
          .select("user_id, role, department_id")
          .eq("faculty_id", facultyId)
          .in("role", ["teacher", "head_of_department", "vice_dean", "dean", "curator"])
          .is("revoked_at", null)
          .limit(300);

        if (!rolesData || rolesData.length === 0) {
          setRows([]);
          return;
        }

        const userIds = rolesData.map((r) => r.user_id);
        const depIds = rolesData.map((r) => r.department_id).filter(Boolean) as string[];

        const [{ data: profs }, { data: deps }] = await Promise.all([
          supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", userIds),
          depIds.length > 0 
            ? supabase.from("departments").select("id, name_tg").in("id", depIds)
            : Promise.resolve({ data: [] }),
        ]);

        const pMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
        const dMap = new Map((deps ?? []).map((d: any) => [d.id, d.name_tg]));

        setRows(
          rolesData.map((r: any) => {
            const p = pMap.get(r.user_id);
            return {
              userId: r.user_id,
              fullName: [p?.last_name, p?.first_name].filter(Boolean).join(" ") || "—",
              role: r.role,
              departmentName: dMap.get(r.department_id) ?? null,
              email: p?.email ?? null,
            };
          })
        );
      } catch (error) {
        console.error("DeanTeachers error:", error);
      } finally {
        setLoading(false);
      }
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
