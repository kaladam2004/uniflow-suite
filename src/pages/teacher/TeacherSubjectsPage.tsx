import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { BookOpen, Users, Clock, GraduationCap, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export default function TeacherSubjectsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["teacher-loads", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(`
          id, lecture_hours, seminar_hours, lab_hours, hours_per_week,
          subject_id, group_id, semester_id,
          subject:subjects(id, name_tg, code),
          group:groups(id, name),
          semester:semesters(id, type, academic_year:academic_years(name))
        `)
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const stats = {
    totalSubjects: new Set(loads.map(l => l.subject?.id).filter(Boolean)).size,
    totalGroups: new Set(loads.map(l => l.group?.id).filter(Boolean)).size,
    totalHours: loads.reduce((acc, l) => acc + (Number(l.lecture_hours) || 0) + (Number(l.seminar_hours) || 0) + (Number(l.lab_hours) || 0), 0),
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="space-y-1">
        <h1 className="smart-page-h1">Сарбории таълимӣ (Workload)</h1>
        <p className="smart-page-subtitle">Рӯйхати фанҳо ва гурӯҳҳои таъинотшуда барои семестри ҷорӣ</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <PremiumCard title="Ҳамаи фанҳо" icon={BookOpen} iconColor="text-blue-500">
           <div className="text-3xl font-black">{isLoading ? <Skeleton className="h-9 w-12" /> : stats.totalSubjects}</div>
        </PremiumCard>
        <PremiumCard title="Гурӯҳҳо" icon={Users} iconColor="text-emerald-500">
           <div className="text-3xl font-black">{isLoading ? <Skeleton className="h-9 w-12" /> : stats.totalGroups}</div>
        </PremiumCard>
        <PremiumCard title="Соатҳои умумӣ" icon={Clock} iconColor="text-amber-500">
           <div className="text-3xl font-black">{isLoading ? <Skeleton className="h-9 w-12" /> : stats.totalHours}</div>
        </PremiumCard>
      </div>

      <PremiumCard title="Рӯйхати фанҳо ва гурӯҳҳо" icon={BookOpen} className="p-0 overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <table className="smart-table">
            <thead>
              <tr>
                <th>Фан</th>
                <th>Гурӯҳ</th>
                <th>Семестр</th>
                <th className="text-center">Соат</th>
                <th className="text-right">Амал</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td><Skeleton className="h-4 w-48" /></td>
                    <td><Skeleton className="h-4 w-12" /></td>
                    <td><Skeleton className="h-4 w-24" /></td>
                    <td className="text-center"><Skeleton className="h-4 w-8 mx-auto" /></td>
                    <td className="text-right"><Skeleton className="h-7 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : loads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted-foreground font-medium">Шумо сарборӣ надоред</td>
                </tr>
              ) : (
                loads.map((r) => {
                  const total = (Number(r.lecture_hours) || 0) + (Number(r.seminar_hours) || 0) + (Number(r.lab_hours) || 0);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                      <td>
                        <div className="font-bold text-slate-800">{r.subject?.name_tg}</div>
                        <div className="text-[10px] text-muted-foreground font-mono font-bold uppercase">{r.subject?.code}</div>
                      </td>
                      <td className="font-black text-sm text-primary">{r.group?.name}</td>
                      <td className="text-xs text-muted-foreground font-medium">
                        {r.semester?.academic_year?.name} · {r.semester?.type === "autumn" ? "Тирамоҳ" : "Баҳор"}
                      </td>
                      <td className="text-center">
                        <Badge variant="secondary" className="bg-blue-50 text-blue-600 font-black border-none px-2 py-0.5 text-[11px]">
                          {total} соат
                        </Badge>
                      </td>
                      <td className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 text-[11px] font-black tracking-widest text-primary uppercase hover:bg-primary/5"
                          onClick={() => navigate(`/teacher/journal?group=${r.group?.id}&subject=${r.subject?.id}&load=${r.id}`)}
                        >
                          Журнал <ChevronRight className="h-3.5 w-3.5 ml-1" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </PremiumCard>
    </div>
  );
}
