import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Users, UserCheck, UserX, GraduationCap } from "lucide-react";

export default function CuratorStudentsPage() {
  const { user } = useAuth();

  const { data: curatorRole } = useQuery({
    queryKey: ["curator-role", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("group_id")
        .eq("user_id", user!.id)
        .eq("role", "curator")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });

  const groupId = curatorRole?.group_id;

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["curator-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select(`
          id, student_id_number, course, status, 
          profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)
        `)
        .eq("group_id", groupId!)
        .order("student_id_number");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const stats = {
    total: students.length,
    active: students.filter(s => s.status === "active").length,
    inactive: students.filter(s => s.status !== "active").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Донишҷӯёни гурӯҳ (Куратор)</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҳамагӣ донишҷӯён" value={stats.total} icon={Users} tone="blue" />
        <SmartStatCard label="Фаъол" value={stats.active} icon={UserCheck} tone="green" />
        <SmartStatCard label="Ғайрифаъол" value={stats.inactive} icon={UserX} tone="rose" />
      </div>

      <SmartCard title="Рӯйхати донишҷӯён" number="01">
        <SmartTable
          rows={students}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Дар ин гурӯҳ донишҷӯ нест"}
          columns={[
            { 
              key: "name", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-400">
                    {r.profile?.last_name?.[0]}{r.profile?.first_name?.[0]}
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{r.profile?.last_name} {r.profile?.first_name}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{r.student_id_number}</div>
                  </div>
                </div>
              ) 
            },
            { 
              key: "course", 
              header: "Курс", 
              width: "80px", 
              numeric: true,
              render: (r) => <span className="font-bold">{r.course}</span> 
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => (
                <SmartBadge variant={r.status === "active" ? "success" : "neutral"}>
                  {r.status === "active" ? "Фаъол" : r.status}
                </SmartBadge>
              ),
            },
            {
              key: "action",
              header: "Амал",
              width: "100px",
              render: () => (
                <Button variant="ghost" size="sm" className="h-7 text-[10px] font-bold uppercase tracking-widest text-primary">
                  Дидан
                </Button>
              )
            }
          ]}
        />
      </SmartCard>
    </div>
  );
}
