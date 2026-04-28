import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { GraduationCap, Calendar, Clock, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";

const STATUS_VARIANT: Record<string, "success" | "info" | "warn" | "danger" | "neutral"> = {
  scheduled: "info",
  ongoing: "warn",
  completed: "success",
  cancelled: "danger",
};

export default function DeanExamsPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["dean-exams", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select(`
          id, exam_date, session, status, 
          subject:subjects(name_tg), 
          group:groups!inner(name, faculty_id), 
          examiner:profiles!exams_examiner_id_fkey(first_name, last_name)
        `)
        .eq("group.faculty_id", facultyId!)
        .order("exam_date", { ascending: false });
      
      if (error) throw error;
      return data as any[];
    },
  });

  const stats = {
    total: exams.length,
    scheduled: exams.filter(e => e.status === "scheduled").length,
    completed: exams.filter(e => e.status === "completed").length,
    ongoing: exams.filter(e => e.status === "ongoing").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <GraduationCap className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Ҷадвали имтиҳонҳо</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={GraduationCap} tone="blue" />
        <SmartStatCard label="Дар нақша" value={stats.scheduled} icon={Calendar} tone="amber" />
        <SmartStatCard label="Гузашт" value={stats.completed} icon={CheckCircle2} tone="green" />
        <SmartStatCard label="Ҷараён дорад" value={stats.ongoing} icon={Clock} tone="violet" />
      </div>

      <SmartCard title="Ҷадвали муфассал" number="01">
        <SmartTable
          rows={exams}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон имтиҳон ёфт нашуд"}
          columns={[
            { 
              key: "date", 
              header: "Сана ва вақт", 
              width: "180px",
              render: (r) => (
                <div className="flex items-center gap-2 text-xs">
                  <div className="bg-slate-100 p-1.5 rounded-lg">
                    <Calendar className="h-3 w-3 text-slate-500" />
                  </div>
                  <div>
                    <div className="font-bold">{format(new Date(r.exam_date), "dd.MM.yyyy")}</div>
                    <div className="text-muted-foreground">{format(new Date(r.exam_date), "HH:mm")}</div>
                  </div>
                </div>
              ) 
            },
            { 
              key: "subject", 
              header: "Фан", 
              render: (r) => (
                <div className="font-medium text-sm line-clamp-1">
                  {r.subject?.name_tg ?? "—"}
                </div>
              ) 
            },
            { key: "group", header: "Гурӯҳ", render: (r) => <span className="font-mono text-xs">{r.group?.name ?? "—"}</span>, width: "100px" },
            { 
              key: "examiner", 
              header: "Имтиҳонгиранда", 
              render: (r) => (
                <div className="text-xs text-muted-foreground italic">
                  {r.examiner?.last_name} {r.examiner?.first_name?.[0]}.
                </div>
              ) 
            },
            {
              key: "session",
              header: "Намуд",
              width: "110px",
              render: (r) => <SmartBadge variant={r.session === "regular" ? "info" : "violet"}>{r.session === "regular" ? "Асосӣ" : "Супориш"}</SmartBadge>,
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => <SmartBadge variant={STATUS_VARIANT[r.status] ?? "neutral"}>{r.status}</SmartBadge>,
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
