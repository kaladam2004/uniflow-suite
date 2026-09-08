import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { BookOpen, Search, User, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const ACCENTS = ["nx-accent-indigo", "nx-accent-violet", "nx-accent-emerald", "nx-accent-amber", "nx-accent-rose", "nx-accent-cyan", "nx-accent-blue"];

export default function StudentCoursesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const { data: semester } = useQuery({
    queryKey: ["scp-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });
  const semesterId = semester?.id;

  const { data: student } = useQuery({
    queryKey: ["scp-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      (await supabase.from("students").select("id, group_id, course, group:groups(id, name)").eq("user_id", user!.id).maybeSingle()).data,
  });

  const { data: courses = [], isLoading } = useQuery({
    queryKey: ["scp-courses", student?.group_id, semesterId],
    enabled: !!student?.id && !!semesterId,
    queryFn: async () => {
      const { data: loads } = await supabase
        .from("teacher_loads")
        .select("id, teacher_id, subject:subjects(id, name_tg, code)")
        .eq("group_id", student!.group_id)
        .eq("semester_id", semesterId!)
        .is("deleted_at", null);
      if (!loads) return [];

      const teacherIds = [...new Set(loads.map((l: any) => l.teacher_id).filter(Boolean))];
      const [{ data: attendance }, { data: ratings }, { data: teacherProfiles }] = await Promise.all([
        supabase
          .from("attendance")
          .select("status, lesson_instance:lesson_instances!inner(schedule_lesson:schedule_lessons!inner(subject_id, semester_id))")
          .eq("student_id", student!.id),
        supabase.from("ratings").select("score, subject_id, semester_id").eq("student_id", student!.id),
        teacherIds.length
          ? supabase.from("profiles").select("user_id, first_name, last_name, avatar_url").in("user_id", teacherIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);
      const teacherMap = new Map((teacherProfiles ?? []).map((p: any) => [p.user_id, p]));

      const seen = new Set<string>();
      const result: any[] = [];
      for (const load of loads) {
        const subject = (Array.isArray(load.subject) ? load.subject[0] : load.subject) as any;
        const teacher = teacherMap.get((load as any).teacher_id);
        const subId = subject?.id;
        if (!subId || seen.has(subId)) continue;
        seen.add(subId);

        const subAtt = (attendance ?? []).filter(
          (a: any) => a.lesson_instance?.schedule_lesson?.subject_id === subId && a.lesson_instance?.schedule_lesson?.semester_id === semesterId,
        );
        const attPct = subAtt.length > 0 ? (subAtt.filter((a: any) => a.status === "present").length / subAtt.length) * 100 : 0;

        const subRatings = (ratings ?? []).filter((r: any) => r.subject_id === subId && r.semester_id === semesterId && r.score !== -1);
        const avgRating = subRatings.length > 0
          ? subRatings.reduce((acc: number, r: any) => acc + (r.score || 0), 0) / subRatings.length
          : 0;

        result.push({
          id: subId,
          name: subject?.name_tg,
          code: subject?.code,
          teacher: teacher ? `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() : "Номаълум",
          avatar: teacher?.avatar_url,
          progress: Math.min(Math.round(attPct * 0.4 + avgRating * 0.6), 100),
        });
      }
      return result;
    },
  });

  const filtered = courses.filter(
    (c: any) => c.name?.toLowerCase().includes(search.toLowerCase()) || c.code?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-5 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap nx-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl nx-accent-indigo flex items-center justify-center">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Курсҳои ман</p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {(student as any)?.group?.name ? `Гурӯҳи ${(student as any).group.name} · ${courses.length} фан` : "…"}
            </p>
          </div>
        </div>
        <div className="relative w-full sm:w-[280px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--nx-t4))" }} />
          <input
            type="text"
            placeholder="Ҷустуҷӯи фан..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-8 text-[12.5px] rounded-xl outline-none"
            style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t1))" }}
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center justify-center h-4 w-4" style={{ color: "hsl(var(--nx-t4))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="nx-card h-52 animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
          <BookOpen className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>
            {search ? "Ягон фан ёфт нашуд" : "Барои семестри ҷорӣ ягон фан тайин нашудааст"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((course: any, i: number) => {
            const accent = ACCENTS[i % ACCENTS.length];
            return (
              <div
                key={course.id}
                onClick={() => navigate(`/student/courses/${course.id}`)}
                className="nx-card nx-card-lift overflow-hidden flex flex-col cursor-pointer nx-fade-up"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    {course.code && <span className={cn("nx-badge", "nx-badge-indigo")}>{course.code}</span>}
                  </div>
                  <p className="text-[14px] font-bold leading-snug line-clamp-2 min-h-[2.4rem]" style={{ color: "hsl(var(--nx-t1))" }}>
                    {course.name}
                  </p>
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl mt-auto" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }}>
                    <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0", accent)}>
                      {course.avatar ? <img src={course.avatar} alt="" className="h-full w-full object-cover" /> : <User className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--nx-t4))" }}>Омӯзгор</p>
                      <p className="text-[11.5px] font-bold truncate" style={{ color: "hsl(var(--nx-t1))" }}>{course.teacher}</p>
                    </div>
                  </div>
                </div>
                <div className="px-4 py-3 space-y-1.5" style={{ borderTop: "1px solid hsl(var(--nx-line))" }}>
                  <div className="flex justify-between items-end">
                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>Пешрафт</span>
                    <span className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-indigo))" }}>{course.progress}%</span>
                  </div>
                  <div className="nx-progress-track">
                    <div className="h-full rounded-full" style={{ width: `${course.progress}%`, background: "var(--nx-grad-indigo)" }} />
                  </div>
                  <div className="flex justify-end pt-1">
                    <span className="text-[11px] font-semibold flex items-center gap-0.5" style={{ color: "hsl(var(--nx-indigo))" }}>
                      Дидан <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
