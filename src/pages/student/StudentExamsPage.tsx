import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, CalendarDays, MapPin, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export default function StudentExamsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");

  const SESSION_LABELS: Record<string, string> = {
    regular: t('studentExams.sessionRegular'),
    retake: t('studentExams.sessionRetake'),
    commission: t('studentExams.sessionCommission'),
  };

  const { data: student } = useQuery({
    queryKey: ["student-self-mini", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id, group_id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: semester } = useQuery({
    queryKey: ["student-exams-semester"],
    queryFn: async () =>
      (await supabase
        .from("semesters")
        .select("id, type, academic_year:academic_years(name)")
        .eq("is_current", true)
        .maybeSingle()).data,
  });
  const semesterId = semester?.id;

  // Fetched across every semester the group has ever had (not just current) —
  // "Гузашта" (past) is a real historical record and needs to see completed
  // exams from prior semesters too, not just this term's. "Оянда" (upcoming)
  // below is still scoped to the current semester only, since an exam from a
  // past term can never legitimately be "upcoming".
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["student-exams-list", student?.group_id, student?.id],
    queryFn: async () => {
      if (!student?.group_id) return [];
      const { data: rows } = await supabase
        .from("exams")
        .select(`
          id, exam_date, duration_minutes, session, is_published, status, examiner_id, semester_id,
          subject:subjects(id, name_tg, code),
          classroom:classrooms(building, number),
          semester:semesters(type, academic_year:academic_years(name))
        `)
        .eq("group_id", student.group_id)
        .eq("is_published", true)
        .order("exam_date", { ascending: false });

      const ids = (rows ?? []).map((e: any) => e.id);
      const { data: results } = ids.length
        ? await supabase.from("exam_results").select("exam_id, score, is_absent").eq("student_id", student.id).in("exam_id", ids)
        : { data: [] };

      // exams.examiner_id has no declared FK (raw "profiles.user_id" by
      // convention only), so an embedded profiles(...) select fails —
      // resolved as a separate query, same pattern used elsewhere in this codebase.
      const examinerIds = [...new Set((rows ?? []).map((e: any) => e.examiner_id).filter(Boolean))];
      let examinerMap = new Map<string, { first_name: string; last_name: string }>();
      if (examinerIds.length) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", examinerIds);
        examinerMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
      }

      return (rows ?? []).map((e: any) => ({
        ...e,
        examiner: examinerMap.get(e.examiner_id) ?? null,
        result: (results ?? []).find((r: any) => r.exam_id === e.id),
      }));
    },
    enabled: !!student?.group_id,
  });

  const semesterLabel = semester
    ? `${semester.type === "autumn" ? "Тирамоҳи" : semester.type === "spring" ? "Баҳори" : "Тобистони"} ${semester.academic_year?.name ?? ""}`.trim()
    : null;

  const now = new Date();
  const upcoming = exams.filter((e: any) => e.semester_id === semesterId && new Date(e.exam_date) >= now && !e.result);
  const past = exams.filter((e: any) => e.semester_id !== semesterId || new Date(e.exam_date) < now || e.result);
  const list = tab === "upcoming" ? upcoming : past;

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-amber flex items-center justify-center">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t('studentExams.title')}
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t('studentExams.subtitle')}{semesterLabel ? ` · ${semesterLabel}` : ""}
          </p>
        </div>
      </div>

      {/* Tab switcher */}
      <div
        className="flex gap-1 p-1 rounded-xl nx-fade-up w-fit"
        style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))" }}
      >
        {(["upcoming", "past"] as const).map((tabKey) => (
          <button
            key={tabKey}
            onClick={() => setTab(tabKey)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-[12px] font-bold transition-all duration-200",
              tab === tabKey
                ? "text-white"
                : "text-[hsl(var(--nx-t3))] hover:text-[hsl(var(--nx-t2))]"
            )}
            style={tab === tabKey ? { background: "var(--gradient-primary)", boxShadow: "0 2px 10px hsl(262 83% 58% / 0.3)" } : {}}
          >
            {tabKey === "upcoming" ? <Clock className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {tabKey === "upcoming" ? t('studentExams.upcomingTab') : t('studentExams.pastTab')}
            {tabKey === "upcoming" && upcoming.length > 0 && (
              <span className="nx-badge nx-badge-rose text-[9px] px-1.5 py-0">{upcoming.length}</span>
            )}
            {tabKey === "past" && past.length > 0 && (
              <span className="nx-badge nx-badge-indigo text-[9px] px-1.5 py-0">{past.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Exam list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="nx-card p-5 animate-pulse h-24" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
          {tab === "upcoming"
            ? <Clock className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
            : <CheckCircle2 className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          }
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>
            {tab === "upcoming" ? t('studentExams.noUpcoming') : t('studentExams.noPast')}
          </p>
          <p className="text-xs text-center max-w-xs" style={{ color: "hsl(var(--nx-t4))" }}>
            {tab === "upcoming" ? t('studentExams.noUpcomingDesc') : t('studentExams.noPastDesc')}
          </p>
        </div>
      ) : tab === "upcoming" ? (
        <div className="space-y-3">
          {list.map((e: any, i: number) => {
            const date = new Date(e.exam_date);
            const daysLeft = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            const isUrgent = daysLeft <= 3;
            const dayLabel = daysLeft === 0 ? t('studentExams.today') : daysLeft === 1 ? t('studentExams.tomorrow') : t('studentExams.daysLeft', { count: daysLeft });
            return (
              <div
                key={e.id}
                className="nx-card p-5 flex items-start justify-between gap-4 flex-wrap nx-fade-up"
                style={{
                  animationDelay: `${i * 60}ms`,
                  ...(isUrgent ? { border: "1px solid hsl(var(--nx-amber) / 0.35)", background: "hsl(var(--nx-amber) / 0.04)" } : {}),
                }}
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    className="h-14 w-14 rounded-xl flex flex-col items-center justify-center flex-shrink-0"
                    style={{ background: isUrgent ? "hsl(var(--nx-amber) / 0.12)" : "hsl(var(--nx-indigo) / 0.12)" }}
                  >
                    <span
                      className="text-[9px] font-black uppercase"
                      style={{ color: isUrgent ? "hsl(var(--nx-amber))" : "hsl(var(--nx-indigo))" }}
                    >
                      {date.toLocaleDateString("tg-TJ", { month: "short" })}
                    </span>
                    <span
                      className="text-xl font-extrabold leading-none"
                      style={{ color: isUrgent ? "hsl(var(--nx-amber))" : "hsl(var(--nx-indigo))" }}
                    >
                      {date.getDate()}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[14px]" style={{ color: "hsl(var(--nx-t1))" }}>
                      {e.subject?.name_tg}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>
                      {e.subject?.code}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-2">
                      <span className="flex items-center gap-1 text-[11px]" style={{ color: "hsl(var(--nx-t3))" }}>
                        <Clock className="h-3 w-3" />
                        {date.toLocaleTimeString("tg-TJ", { hour: "2-digit", minute: "2-digit" })}
                        <span className="opacity-60">({e.duration_minutes} {t('studentExams.minutes')})</span>
                      </span>
                      {e.classroom && (
                        <span className="flex items-center gap-1 text-[11px]" style={{ color: "hsl(var(--nx-t3))" }}>
                          <MapPin className="h-3 w-3" />
                          {e.classroom.building}-{e.classroom.number}
                        </span>
                      )}
                      {e.examiner && (
                        <span className="text-[11px]" style={{ color: "hsl(var(--nx-t3))" }}>
                          {e.examiner.last_name} {e.examiner.first_name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <span className={cn("nx-badge", isUrgent ? "nx-badge-amber" : "nx-badge-indigo")}>
                    {SESSION_LABELS[e.session] ?? e.session}
                  </span>
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: isUrgent ? "hsl(var(--nx-amber))" : "hsl(var(--nx-t4))" }}
                  >
                    {dayLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((e: any, i: number) => {
            const r = e.result;
            const passed = r && r.score !== null && Number(r.score) >= 50;
            return (
              <div
                key={e.id}
                className="nx-card p-4 flex items-center justify-between gap-4 flex-wrap nx-fade-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={cn(
                      "h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0",
                      r?.is_absent ? "nx-accent-rose" : passed ? "nx-accent-emerald" : r ? "nx-accent-rose" : "nx-accent-indigo"
                    )}
                  >
                    {r?.is_absent
                      ? <AlertCircle className="h-4.5 w-4.5" />
                      : passed
                      ? <CheckCircle2 className="h-4.5 w-4.5" />
                      : <GraduationCap className="h-4.5 w-4.5" />
                    }
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>
                      {e.subject?.name_tg}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>
                      {new Date(e.exam_date).toLocaleDateString("tg-TJ")} · {SESSION_LABELS[e.session]}
                      {e.semester_id !== semesterId && e.semester && (
                        <> · {e.semester.type === "autumn" ? "Тирамоҳи" : e.semester.type === "spring" ? "Баҳори" : "Тобистони"} {e.semester.academic_year?.name}</>
                      )}
                    </p>
                  </div>
                </div>

                <div className="text-right flex-shrink-0">
                  {r?.is_absent ? (
                    <span className="nx-badge nx-badge-rose">{t('studentExams.absent')}</span>
                  ) : r?.score !== null && r?.score !== undefined ? (
                    <div className="flex items-center gap-2">
                      <span
                        className="text-xl font-black"
                        style={{ color: passed ? "hsl(var(--nx-emerald))" : "hsl(var(--nx-rose))" }}
                      >
                        {Number(r.score).toFixed(1)}
                      </span>
                      <span className={cn("nx-badge", passed ? "nx-badge-emerald" : "nx-badge-rose")}>
                        {passed ? t('studentExams.passed') : t('studentExams.failed')}
                      </span>
                    </div>
                  ) : (
                    <span className="nx-badge nx-badge-indigo">{t('studentExams.waiting')}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
