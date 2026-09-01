import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Search, User, ChevronRight, GraduationCap, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { useTranslation } from "react-i18next";

// ─── Course palette ─────────────────────────────────────────────────────────

const PAL = [
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
];
const palAt = (i: number) => PAL[i % PAL.length];

export default function MyCoursesPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");

  const { data: student } = useQuery({
    queryKey: ["student-self", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`id, group_id, course, group:groups(id, name)`)
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: courses = [], isLoading } = useQuery({
    queryKey: ["student-courses", student?.group_id],
    queryFn: async () => {
      if (!student?.group_id) return [];

      const { data: loads } = await supabase
        .from("teacher_loads")
        .select(`
          id,
          subject:subjects(id, name_tg, code, credits),
          teacher:profiles!teacher_loads_teacher_id_fkey(first_name, last_name, avatar_url)
        `)
        .eq("group_id", student.group_id)
        .is("deleted_at", null);

      if (!loads) return [];

      const [{ data: attendance }, { data: ratings }] = await Promise.all([
        supabase
          .from("attendance")
          .select(`status, lesson_instance:lesson_instances!inner(schedule_lesson:schedule_lessons!inner(subject_id))`)
          .eq("student_id", student.id),
        supabase.from("ratings").select("score, subject_id").eq("student_id", student.id),
      ]);

      const seen = new Set<string>();
      const result: any[] = [];

      for (const load of loads) {
        const subject = (Array.isArray(load.subject) ? load.subject[0] : load.subject) as any;
        const teacher = (Array.isArray(load.teacher) ? load.teacher[0] : load.teacher) as any;
        const subId = subject?.id;
        if (!subId || seen.has(subId)) continue;
        seen.add(subId);

        const subAtt = attendance?.filter((a: any) => a.lesson_instance?.schedule_lesson?.subject_id === subId) || [];
        const attPct = subAtt.length > 0
          ? (subAtt.filter((a: any) => a.status === "present").length / subAtt.length) * 100
          : 0;

        const subRatings = ratings?.filter((r: any) => r.subject_id === subId && r.score !== -1) || [];
        const avgRating = subRatings.length > 0
          ? subRatings.reduce((acc: number, r: any) => acc + (r.score || 0), 0) / subRatings.length
          : 0;

        const progress = Math.round(attPct * 0.4 + avgRating * 0.6);

        result.push({
          id: subId,
          name: subject?.name_tg,
          code: subject?.code,
          credits: subject?.credits,
          teacher: teacher ? `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() : t('common.unknown'),
          avatar: teacher?.avatar_url,
          progress: Math.min(progress, 100),
        });
      }

      return result;
    },
    enabled: !!student?.id,
  });

  const filteredCourses = courses.filter(
    (c: any) =>
      c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.code?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              {t('myCourses.title')}
            </h1>
            {!isLoading && (
              <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                {t('myCourses.total', { count: courses.length })}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
              style={{ background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" }}>
              {t('myCourses.group')}: {(student?.group as any)?.name || "..."}
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
              style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
              {t('myCourses.course')}: {student?.course || "—"}
            </span>
          </div>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-[280px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input
            type="text"
            placeholder={t('myCourses.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 pl-8 pr-8 text-[12.5px] rounded-xl outline-none"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}
          />
          {searchTerm && (
            <button type="button" onClick={() => setSearchTerm("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center justify-center h-4 w-4 rounded-full hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-52 w-full rounded-2xl" />
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <BookOpen className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
            {t('myCourses.notFound')}
          </p>
          <p className="text-[13px] max-w-sm text-center leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            {searchTerm ? t('myCourses.notFoundSearch') : t('myCourses.notFoundEmpty')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredCourses.map((course: any, i: number) => {
            const a = palAt(i);
            return (
              <div
                key={course.id}
                className="group/card relative flex flex-col rounded-2xl overflow-hidden transition-all duration-200 cursor-pointer"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = a.border; e.currentTarget.style.boxShadow = `0 8px 24px ${a.bg}`; e.currentTarget.style.transform = "translateY(-1px)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.boxShadow = ""; e.currentTarget.style.transform = ""; }}
                onClick={() => navigate(`/course-detail/${course.id}`)}
              >
                {/* Accent strip */}
                <div style={{ height: "3px", background: a.color }} />

                <div className="flex flex-col gap-3 p-4 flex-1">
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-lg"
                      style={{ background: a.bg, color: a.color }}>
                      {course.code || "SC-001"}
                    </span>
                    {course.credits != null && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold flex-shrink-0"
                        style={{ color: "hsl(var(--muted-foreground))" }}>
                        <GraduationCap className="h-3 w-3" style={{ color: a.color }} />
                        {course.credits} {t('myCourses.credits')}
                      </span>
                    )}
                  </div>

                  <h3 className="text-[15px] font-bold leading-snug line-clamp-2 min-h-[2.5rem]"
                    style={{ color: "hsl(var(--foreground))" }}>
                    {course.name}
                  </h3>

                  {/* Teacher */}
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl mt-auto"
                    style={{ background: "hsl(var(--muted)/0.4)" }}>
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0"
                      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                      {course.avatar ? (
                        <img src={course.avatar} alt={course.teacher} className="h-full w-full object-cover" />
                      ) : (
                        <User className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9.5px] font-semibold uppercase tracking-widest leading-none mb-0.5"
                        style={{ color: "hsl(var(--muted-foreground))" }}>{t('myCourses.teacher')}</p>
                      <p className="text-[12px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{course.teacher}</p>
                    </div>
                  </div>
                </div>

                {/* Progress footer */}
                <div className="px-4 py-3 space-y-2" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {t('myCourses.progress')}
                    </span>
                    <span className="text-[13px] font-bold" style={{ color: a.color }}>{course.progress}%</span>
                  </div>
                  <Progress value={course.progress} className="h-1.5" />
                  <div className="flex justify-end pt-1">
                    <span className="text-[11px] font-semibold flex items-center gap-0.5 opacity-0 group-hover/card:opacity-100 transition-opacity"
                      style={{ color: a.color }}>
                      {t('myCourses.view')} <ChevronRight className="h-3.5 w-3.5" />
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
