import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { BookOpen, Users, Clock, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function TeacherSubjectsPage() {
  const { user } = useAuth();

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["teacher-loads", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(`
          id, hours_total,
          subject:subjects(name_tg, code),
          group:groups(name),
          semester:semesters(name_tg)
        `)
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const stats = {
    totalSubjects: new Set(loads.map(l => l.subject?.id)).size,
    totalGroups: new Set(loads.map(l => l.group?.id)).size,
    totalHours: loads.reduce((acc, l) => acc + (Number(l.hours_total) || 0), 0),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BookOpen className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Сарбории таълимӣ (Workload)</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҳамаи фанҳо" value={stats.totalSubjects} icon={BookOpen} tone="blue" />
        <SmartStatCard label="Гурӯҳҳо" value={stats.totalGroups} icon={Users} tone="green" />
        <SmartStatCard label="Соатҳои умумӣ" value={stats.totalHours} icon={Clock} tone="amber" />
      </div>

      <SmartCard title="Рӯйхати фанҳо ва гурӯҳҳо" number="01">
        <SmartTable
          rows={loads}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Шумо сарборӣ надоред"}
          columns={[
            { 
              key: "subject", 
              header: "Фан", 
              render: (r) => (
                <div>
                  <div className="font-semibold text-sm">{r.subject?.name_tg}</div>
                  <div className="text-[10px] text-muted-foreground font-mono">{r.subject?.code}</div>
                </div>
              ) 
            },
            { key: "group", header: "Гурӯҳ", render: (r) => <span className="font-bold">{r.group?.name}</span>, width: "120px" },
            { key: "semester", header: "Семестр", render: (r) => <span className="text-xs">{r.semester?.name_tg}</span>, width: "120px" },
            { 
              key: "hours", 
              header: "Соат", 
              width: "100px", 
              numeric: true,
              render: (r) => <SmartBadge variant="info">{r.hours_total} соат</SmartBadge> 
            },
            {
              key: "actions",
              header: "Амал",
              width: "100px",
              render: () => (
                <Button variant="ghost" size="sm" className="h-7 text-[10px] font-bold uppercase text-primary">
                  Журнал
                </Button>
              )
            }
          ]}
        />
      </SmartCard>
    </div>
  );
}
