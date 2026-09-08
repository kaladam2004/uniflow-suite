import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ChevronLeft, BookOpen, FileText, FileIcon, Clock, CheckCircle, User, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "topics", label: "Мавзӯъҳо" },
  { id: "materials", label: "Маводҳо" },
  { id: "homework", label: "Вазифаҳо" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function StudentCourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tab, setTab] = useState<TabId>("topics");

  const { data: student } = useQuery({
    queryKey: ["scd-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () =>
      (await supabase.from("students").select("id, group_id").eq("user_id", user!.id).maybeSingle()).data,
  });

  const { data: course, isLoading } = useQuery({
    queryKey: ["scd-course", id],
    enabled: !!id,
    queryFn: async () => {
      const { data: subject } = await supabase
        .from("subjects")
        .select("*, teacher_loads:teacher_loads(teacher_id)")
        .eq("id", id!)
        .maybeSingle();
      if (!subject) return null;
      const teacherIds = [...new Set((subject.teacher_loads ?? []).map((l: any) => l.teacher_id).filter(Boolean))];
      let teacherProfile: any = null;
      if (teacherIds.length) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name, avatar_url").in("user_id", teacherIds);
        teacherProfile = profs?.[0] ?? null;
      }
      return { ...subject, teacherProfile };
    },
  });

  // syllabi is one row per (subject_id, group_id) — without the group filter
  // this can pick a different group's syllabus, or throw on maybeSingle()
  // when the same subject has multiple groups' syllabi.
  const { data: topics = [] } = useQuery({
    queryKey: ["scd-topics", id, student?.group_id],
    enabled: !!id && !!student?.group_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("syllabi")
        .select("*, topics:syllabus_topics(*)")
        .eq("subject_id", id!)
        .eq("group_id", student!.group_id)
        .maybeSingle();
      return data?.topics || [];
    },
  });

  // No attachment column exists on syllabus_topics — this is a real, honest
  // empty state, not a bug to paper over with invented data.
  const materials: { id: string; name: string; url: string; week_number: number }[] = [];

  const { data: homework = [] } = useQuery({
    queryKey: ["scd-homework", id, student?.group_id, student?.id],
    enabled: !!id && !!student?.group_id && !!student?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_assignments")
        .select("*, submissions:homework_submissions(status, score, student_id)")
        .eq("subject_id", id!)
        .eq("group_id", student!.group_id)
        .eq("status", "published");
      return (data ?? []).map((hw: any) => ({
        ...hw,
        submissions: (hw.submissions ?? []).filter((s: any) => s.student_id === student!.id),
      }));
    },
  });

  if (isLoading) {
    return <div className="p-12 text-center"><div className="w-8 h-8 rounded-xl nx-accent-indigo animate-pulse mx-auto" /></div>;
  }
  if (!course) {
    return (
      <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
        <BookOpen className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
        <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Фан ёфт нашуд</p>
      </div>
    );
  }

  const teacher = (course as any).teacherProfile;
  const teacherName = teacher ? `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() || "Номаълум" : "Номаълум";

  return (
    <div className="space-y-5 max-w-6xl">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12.5px] font-medium transition-colors hover:opacity-80"
        style={{ color: "hsl(var(--nx-t3))" }}
      >
        <ChevronLeft className="h-4 w-4" /> Баргаштан
      </button>

      {/* Header */}
      <div className="nx-card p-5 flex items-start gap-4 flex-wrap nx-fade-up">
        <div className="w-12 h-12 rounded-2xl nx-accent-indigo flex items-center justify-center flex-shrink-0">
          <BookOpen className="h-6 w-6" />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {course.code && <span className="nx-badge nx-badge-indigo">{course.code}</span>}
            <span className="text-[12px]" style={{ color: "hsl(var(--nx-t4))" }}>Фанни таълимӣ</span>
          </div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--nx-t1))" }}>{course.name_tg}</p>
          <div className="flex items-center gap-1.5 text-[13px]" style={{ color: "hsl(var(--nx-t3))" }}>
            <User className="h-3.5 w-3.5" />
            <span>Омӯзгор: {teacherName}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex gap-1 p-1 rounded-xl nx-fade-up w-fit"
        style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))" }}
      >
        {TABS.map((tb) => (
          <button
            key={tb.id}
            onClick={() => setTab(tb.id)}
            className={cn(
              "px-4 py-2 rounded-lg text-[12px] font-bold transition-all duration-200",
              tab === tb.id ? "text-white" : "text-[hsl(var(--nx-t3))] hover:text-[hsl(var(--nx-t2))]"
            )}
            style={tab === tb.id ? { background: "var(--gradient-primary)", boxShadow: "0 2px 10px hsl(262 83% 58% / 0.3)" } : {}}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {tab === "topics" && (
        topics.length === 0 ? (
          <div className="nx-card p-12 flex flex-col items-center justify-center gap-3 nx-fade-up">
            <FileText className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
            <p className="text-[13px]" style={{ color: "hsl(var(--nx-t3))" }}>Нақшаи мавзӯъҳо ҳанӯз аз ҷониби омӯзгор илова нашудааст</p>
          </div>
        ) : (
          <div className="space-y-3">
            {topics.slice().sort((a: any, b: any) => a.week_number - b.week_number).map((topic: any, i: number) => (
              <div key={topic.id} className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: `${i * 30}ms` }}>
                <div className="flex flex-col sm:flex-row">
                  <div
                    className="p-4 sm:w-24 flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-0 shrink-0"
                    style={{ background: "hsl(var(--nx-indigo) / 0.06)", borderBottom: "1px solid hsl(var(--nx-line))" }}
                  >
                    <span className="text-[9px] uppercase font-black tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>Ҳафтаи</span>
                    <span className="text-2xl font-black" style={{ color: "hsl(var(--nx-indigo))" }}>{topic.week_number}</span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-center gap-2">
                    <p className="font-bold text-[14px]" style={{ color: "hsl(var(--nx-t1))" }}>{topic.topic_tg}</p>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--nx-overlay) / 0.6)", color: "hsl(var(--nx-t2))" }}>
                        {topic.hours || 2} соат
                      </span>
                      {topic.lesson_kind === "lecture" && <span className="nx-badge nx-badge-indigo">Лексия</span>}
                      {topic.lesson_kind === "seminar" && <span className="nx-badge nx-badge-emerald">Семинар</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === "materials" && (
        <div className="nx-card p-12 flex flex-col items-center justify-center gap-3 nx-fade-up">
          <FileIcon className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-[13px]" style={{ color: "hsl(var(--nx-t3))" }}>Маводҳо ҳанӯз илова нашудаанд</p>
        </div>
      )}

      {tab === "homework" && (
        homework.length === 0 ? (
          <div className="nx-card p-12 flex flex-col items-center justify-center gap-3 nx-fade-up">
            <CheckCircle className="h-10 w-10" style={{ color: "hsl(var(--nx-emerald))" }} />
            <p className="text-[13px]" style={{ color: "hsl(var(--nx-t3))" }}>Вазифаи хонагӣ нест. Озод!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {homework.map((hw: any, i: number) => {
              const sub = hw.submissions?.[0];
              const isLate = new Date() > new Date(hw.due_date);
              return (
                <div key={hw.id} className="nx-card p-5 flex items-center justify-between gap-4 flex-wrap nx-fade-up" style={{ animationDelay: `${i * 30}ms` }}>
                  <div className="flex items-center gap-4">
                    <div
                      className="h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={sub ? { background: "hsl(var(--nx-emerald) / 0.12)", color: "hsl(var(--nx-emerald))" } : { background: "hsl(var(--nx-indigo) / 0.1)", color: "hsl(var(--nx-indigo))" }}
                    >
                      {sub ? <CheckCircle className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>{hw.title}</p>
                      <div className="flex items-center gap-3 text-[11px]">
                        <span className="flex items-center gap-1 font-medium" style={{ color: isLate && !sub ? "hsl(var(--nx-rose))" : "hsl(var(--nx-t3))" }}>
                          <Clock className="h-3 w-3" /> Мӯҳлат: {new Date(hw.due_date).toLocaleDateString("tg-TJ")}
                        </span>
                        <span style={{ color: "hsl(var(--nx-t4))" }}>· Макс. {hw.max_score} бал</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    {sub ? (
                      <div className="space-y-1">
                        <span className="nx-badge nx-badge-emerald">Супорида шуд</span>
                        {sub.score !== null && <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-emerald))" }}>{sub.score} бал</p>}
                      </div>
                    ) : (
                      <Button variant="outline" size="sm" className="rounded-lg" onClick={() => navigate("/student/homework")}>
                        Супоридан <ExternalLink className="h-3 w-3 ml-2" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
