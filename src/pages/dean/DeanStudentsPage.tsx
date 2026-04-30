import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Users, GraduationCap, UserCheck, UserX } from "lucide-react";

export default function DeanStudentsPage() {
  const navigate = useNavigate();
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [filterCourse, setFilterCourse] = useState<string>("all");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["dean-students", facultyId, filterCourse],
    enabled: !!facultyId,
    queryFn: async () => {
      let q = supabase
        .from("students")
        .select(`
          id, course, study_form, funding_type, status, student_id_number,
          profile:profiles!students_profile_fkey(first_name, last_name, avatar_url), 
          group:groups(name)
        `)
        .eq("faculty_id", facultyId!)
        .order("course")
        .order("group_id");
      
      if (filterCourse !== "all") {
        q = q.eq("course", Number(filterCourse));
      }
      
      const { data, error } = await q.limit(500);
      if (error) throw error;
      return data as any[];
    },
  });

  const stats = {
    total: students.length,
    active: students.filter(s => s.status === "active").length,
    expelled: students.filter(s => s.status === "expelled").length,
    graduated: students.filter(s => s.status === "graduated").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Донишҷӯёни факултет</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={Users} tone="blue" />
        <SmartStatCard label="Фаъол" value={stats.active} icon={UserCheck} tone="green" />
        <SmartStatCard label="Хориҷ" value={stats.expelled} icon={UserX} tone="rose" />
        <SmartStatCard label="Хатмкарда" value={stats.graduated} icon={GraduationCap} tone="violet" />
      </div>

      <SmartCard 
        title="Рӯйхати донишҷӯён" 
        number="01"
        action={
          <select
            className="text-xs border border-border rounded px-2 py-1.5 bg-background shadow-sm focus:ring-1 focus:ring-primary outline-none"
            value={filterCourse}
            onChange={(e) => setFilterCourse(e.target.value)}
          >
            <option value="all">Ҳама курсҳо</option>
            <option value="1">1-ум курс</option>
            <option value="2">2-юм курс</option>
            <option value="3">3-юм курс</option>
            <option value="4">4-ум курс</option>
            <option value="5">5-ум курс</option>
          </select>
        }
      >
        <SmartTable
          rows={students}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон донишҷӯ ёфт нашуд"}
          columns={[
            {
              key: "name",
              header: "Донишҷӯ",
              render: (r) => (
                <button
                  onClick={() => navigate(`/shared/students/${r.id}`)}
                  className="flex items-center gap-2 text-left hover:opacity-80 transition-opacity"
                >
                  <div className="h-8 w-8 rounded-full bg-slate-100 overflow-hidden border border-slate-200 shrink-0">
                    {r.profile?.avatar_url ? (
                      <img src={r.profile.avatar_url} className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-[10px] font-bold text-slate-400">
                        {r.profile?.last_name?.[0]}{r.profile?.first_name?.[0]}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-[hsl(var(--sm-primary))] hover:underline">
                      {r.profile?.last_name} {r.profile?.first_name}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono uppercase">
                      {r.student_id_number}
                    </div>
                  </div>
                </button>
              )
            },
            { key: "group", header: "Гурӯҳ", render: (r) => r.group?.name ?? "—", width: "120px" },
            { 
              key: "course", 
              header: "Курс", 
              numeric: true, 
              width: "80px",
              render: (r) => <span className="font-bold">{r.course}</span> 
            },
            { key: "form", header: "Шакл", render: (r) => r.study_form ?? "—", width: "100px" },
            { 
              key: "funding", 
              header: "Асос", 
              width: "100px",
              render: (r) => <span className="capitalize">{r.funding_type ?? "—"}</span> 
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => (
                <SmartBadge variant={r.status === "active" ? "success" : r.status === "expelled" ? "danger" : "neutral"}>
                  {r.status === "active" ? "Фаъол" : r.status === "expelled" ? "Хориҷ" : r.status}
                </SmartBadge>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
