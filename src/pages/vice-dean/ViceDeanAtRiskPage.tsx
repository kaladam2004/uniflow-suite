import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { AlertTriangle, Users, BookOpen, Clock } from "lucide-react";

export default function ViceDeanAtRiskPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;

  // Real data from risk_alerts (if populated by triggers/background workers)
  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ["at-risk-students", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("risk_alerts")
        .select(`
          id, alert_type, severity, description, created_at, 
          student:students!inner(
            faculty_id, 
            profile:profiles!students_profile_fkey(first_name, last_name), 
            group:groups(name)
          )
        `)
        .eq("student.faculty_id", facultyId!)
        .eq("is_resolved", false)
        .order("severity", { ascending: false });
      
      if (error) throw error;
      return data as any[];
    },
  });

  const stats = {
    critical: alerts.filter(a => a.severity === "critical").length,
    high: alerts.filter(a => a.severity === "high").length,
    medium: alerts.filter(a => a.severity === "medium").length,
    total: alerts.length
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <AlertTriangle className="h-6 w-6 text-red-500" />
        <h1 className="text-2xl font-bold">Донишҷӯёни дар хатарбуда</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Users} tone="neutral" />
        <SmartStatCard label="Критикӣ" value={stats.critical} icon={AlertTriangle} tone="rose" />
        <SmartStatCard label="Хатари баланд" value={stats.high} icon={Clock} tone="amber" />
        <SmartStatCard label="Бидуни баҳо" value={alerts.filter(a => a.alert_type === "academic").length} icon={BookOpen} tone="blue" />
      </div>

      <SmartCard 
        title="Рӯйхати донишҷӯёни хатарнок" 
        number="01"
        description="Формулаи хатар: (Қайби бесабаб > 24 соат) + (Баҳои миёна < 60) + (Қарздорӣ)"
      >
        <SmartTable
          rows={alerts}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон хатар ёфт нашуд"}
          columns={[
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div className="font-medium">
                  {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                </div>
              ) 
            },
            { key: "group", header: "Гурӯҳ", render: (r) => r.student?.group?.name ?? "—", width: "100px" },
            { 
              key: "type", 
              header: "Намуд", 
              width: "140px",
              render: (r) => (
                <SmartBadge variant={r.alert_type === "attendance" ? "warn" : "info"}>
                  {r.alert_type === "attendance" ? "Давомот" : r.alert_type === "academic" ? "Академикӣ" : "Дигар"}
                </SmartBadge>
              ) 
            },
            {
              key: "severity",
              header: "Дараҷа",
              width: "120px",
              render: (r) => (
                <SmartBadge variant={r.severity === "critical" ? "danger" : r.severity === "high" ? "warn" : "neutral"}>
                  {r.severity === "critical" ? "КРИТИКӢ" : r.severity === "high" ? "БАЛАНД" : "МИЁНА"}
                </SmartBadge>
              ),
            },
            {
              key: "desc",
              header: "Сабаб / Шарҳ",
              render: (r) => <span className="text-xs text-muted-foreground">{r.description ?? "—"}</span>,
            },
            {
              key: "date",
              header: "Ошкоршуда",
              width: "120px",
              render: (r) => <span className="text-xs">{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span>,
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
