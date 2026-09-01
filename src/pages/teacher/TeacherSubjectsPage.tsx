import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { BookOpen, Users2, Clock, ChevronRight } from "lucide-react";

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
    <div className="space-y-5 w-full">

      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Фанҳои ман</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Рӯйхати фанҳо ва гурӯҳҳои таъинотшуда барои семестри ҷорӣ
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { icon: BookOpen, label: "Ҳамаи фанҳо",   value: stats.totalSubjects, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Users2,   label: "Гурӯҳҳо",        value: stats.totalGroups,   color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: Clock,    label: "Соатҳои умумӣ", value: stats.totalHours,    color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)"  },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                {isLoading ? <Skeleton className="h-6 w-10" /> : s.value}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-4 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide"
          style={{ borderBottom: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
          <span className="flex-[2] min-w-0">Фан</span>
          <span className="w-24 flex-shrink-0">Гурӯҳ</span>
          <span className="flex-1 min-w-0 hidden sm:block">Семестр</span>
          <span className="w-16 flex-shrink-0 text-center">Соат</span>
          <span className="w-24 flex-shrink-0" />
        </div>

        {isLoading ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5" style={{ borderColor: "hsl(var(--border))" }}>
                <div className="flex-[2] min-w-0"><Skeleton className="h-4 w-48" /></div>
                <div className="w-24 flex-shrink-0"><Skeleton className="h-4 w-12" /></div>
                <div className="flex-1 min-w-0 hidden sm:block"><Skeleton className="h-4 w-24" /></div>
                <div className="w-16 flex-shrink-0 flex justify-center"><Skeleton className="h-4 w-8" /></div>
                <div className="w-24 flex-shrink-0 flex justify-end"><Skeleton className="h-7 w-16" /></div>
              </div>
            ))}
          </div>
        ) : loads.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="h-14 w-14 flex items-center justify-center rounded-3xl" style={{ background: "hsl(var(--muted))" }}>
              <BookOpen className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Шумо сарборӣ надоред</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {loads.map((r) => {
              const total = (Number(r.lecture_hours) || 0) + (Number(r.seminar_hours) || 0) + (Number(r.lab_hours) || 0);
              return (
                <div
                  key={r.id}
                  className="flex items-center gap-4 px-4 py-3 transition-colors"
                  style={{ borderColor: "hsl(var(--border))" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = ""; }}
                >
                  <div className="flex-[2] min-w-0 flex items-center gap-3">
                    <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                      <BookOpen style={{ width: 15, height: 15, color: "hsl(217 80% 48%)" }} strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{r.subject?.name_tg}</p>
                      <p className="text-[10px] font-mono font-bold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>{r.subject?.code}</p>
                    </div>
                  </div>

                  <span className="w-24 flex-shrink-0 text-[13px] font-black truncate" style={{ color: "hsl(var(--primary))" }}>
                    {r.group?.name}
                  </span>

                  <span className="flex-1 min-w-0 hidden sm:block text-[12px] font-medium truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {r.semester?.academic_year?.name} · {r.semester?.type === "autumn" ? "Тирамоҳ" : r.semester?.type === "summer" ? "Тобистон" : "Баҳор"}
                  </span>

                  <div className="w-16 flex-shrink-0 flex justify-center">
                    <span className="inline-flex items-center justify-center text-[11px] font-black px-2 py-0.5 rounded-lg"
                      style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                      {total}
                    </span>
                  </div>

                  <div className="w-24 flex-shrink-0 flex justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-[11px] font-black tracking-widest uppercase rounded-lg"
                      style={{ color: "hsl(var(--primary))" }}
                      onClick={() => navigate(`/teacher/journal?group=${r.group?.id}&subject=${r.subject?.id}&load=${r.id}`)}
                    >
                      Журнал <ChevronRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
