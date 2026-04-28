import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { SmartCard, SmartStatCard, SmartBadge, SmartTable } from "@/components/smart";
import { ShieldAlert, UserX, Clock, CheckCircle } from "lucide-react";

const CONTRACT_LABEL: Record<string, string> = {
  not_submitted: "Нододашуда",
  submitted:     "Дода шуда",
  verified:      "Тасдиқшуда",
  rejected:      "Рад шуда",
};

const CONTRACT_VARIANT: Record<string, "danger" | "warn" | "success" | "neutral"> = {
  not_submitted: "danger",
  submitted:     "warn",
  verified:      "success",
  rejected:      "danger",
};

export default function BlockedStudentsPage() {
  const { roles } = useAuth();
  const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
  const facultyId = deanRole?.faculty_id;

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["blocked-students", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_contracts")
        .select(`
          id, status, contract_number, contract_date, balance_amount,
          student:students!inner(
            id, student_id_number, faculty_id, course,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name)
          )
        `)
        .neq("status", "verified")
        .eq("student.faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("status");
      return (data ?? []) as any[];
    },
  });

  const notSubmitted = rows.filter((r) => r.status === "not_submitted").length;
  const submitted    = rows.filter((r) => r.status === "submitted").length;
  const rejected     = rows.filter((r) => r.status === "rejected").length;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 mb-1">
        <ShieldAlert className="h-6 w-6 text-red-500" />
        <div>
          <h2 className="text-xl font-bold">Донишҷӯёни блокшудан мумкин</h2>
          <p className="text-sm text-muted-foreground">Шартнома тасдиқ нашудааст — хатари маҳрум шудан аз имтиҳон</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамааш"          value={rows.length} icon={UserX}       tone="rose"  />
        <SmartStatCard label="Нодода"           value={notSubmitted} icon={UserX}      tone="rose"  />
        <SmartStatCard label="Дода, тасдиқ нест" value={submitted}  icon={Clock}      tone="amber" />
        <SmartStatCard label="Рад шуда"         value={rejected}    icon={CheckCircle} tone="violet"/>
      </div>

      <SmartCard title={`Блокшудан мумкин (${rows.length})`} number="01">
        <SmartTable
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ҳамаи шартномаҳо тасдиқ шудаанд ✓"}
          columns={[
            {
              key: "name",
              header: "Донишҷӯ",
              render: (r) => (
                <div>
                  <div className="font-medium">
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </div>
                  <div className="text-xs text-muted-foreground">{r.student?.student_id_number}</div>
                </div>
              ),
            },
            { key: "group",  header: "Гурӯҳ",  render: (r) => r.student?.group?.name ?? "—", width: "100px" },
            { key: "course", header: "Курс",   render: (r) => r.student?.course ? `${r.student.course}-курс` : "—", width: "80px" },
            {
              key: "contract",
              header: "Шартнома №",
              render: (r) => <span className="font-mono text-xs">{r.contract_number ?? "—"}</span>,
            },
            {
              key: "balance",
              header: "Бақияи қарз",
              numeric: true,
              width: "130px",
              render: (r) => (
                <span className={Number(r.balance_amount) > 0 ? "text-red-600 font-semibold" : ""}>
                  {Number(r.balance_amount).toLocaleString()} с.
                </span>
              ),
            },
            {
              key: "status",
              header: "Ҳолати шартнома",
              width: "150px",
              render: (r) => (
                <SmartBadge variant={CONTRACT_VARIANT[r.status] ?? "neutral"}>
                  {CONTRACT_LABEL[r.status] ?? r.status}
                </SmartBadge>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
