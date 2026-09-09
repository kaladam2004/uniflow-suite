import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  TrendingUp,
  Bell,
  GraduationCap,
  Clock,
  ChevronRight,
  AlertTriangle,
  ScrollText,
  FileSpreadsheet,
  UserCheck,
  Zap,
  MapPin,
  Award,
  BellRing,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

export default function StudentDashboardPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: d, isLoading } = useQuery({
    queryKey: ["student-dashboard-premium", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      const { data: student } = await supabase
        .from("students")
        .select("id, group_id, course, total_credits_earned, gpa, group:groups(id, name, faculty:faculties(name_tg))")
        .eq("user_id", profile.user_id)
        .maybeSingle();

      if (!student) return null;

      // schedule_lessons rows persist across semesters (old semesters are
      // never deleted), so a weekday-only filter without a semester_id
      // filter merges stale past-semester lessons into "today" whenever
      // they happen to share a weekday with the real current-semester ones.
      const { data: semesters } = await supabase
        .from("semesters")
        .select("id, is_current")
        .order("start_date", { ascending: false });
      const currentSemesterId = (semesters as any[] | null)?.find((s) => s.is_current)?.id ?? semesters?.[0]?.id ?? null;

      const [
        { data: attendance },
        { data: contract },
        { data: homework },
        { data: schedule },
        { data: results },
        { data: notifs },
        { data: risks },
      ] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", student.id),
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount, status").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id, title, due_date, status, subject:subjects(name_tg)").eq("group_id", student.group_id).eq("status", "published").order("due_date", { ascending: true }).limit(5),
        currentSemesterId
          ? supabase.from("schedule_lessons").select("id, weekday, lesson_kind, slot:time_slots(start_time, end_time, slot_number), subject:subjects(name_tg), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name), classroom:classrooms(building, number)").eq("group_id", student.group_id).eq("semester_id", currentSemesterId)
          : Promise.resolve({ data: [] as any[] }),
        currentSemesterId
          ? supabase.from("final_results").select("final_score, subject:subjects(name_tg), letter_grade").eq("student_id", student.id).eq("semester_id", currentSemesterId).order("created_at", { ascending: false }).limit(5)
          : Promise.resolve({ data: [] as any[] }),
        supabase.from("notifications").select("*").eq("user_id", profile?.user_id || "").eq("status", "unread").order("created_at", { ascending: false }).limit(3),
        supabase.from("risk_alerts").select("*").eq("student_id", student.id).eq("is_resolved", false),
      ]);

      const totalAtt = attendance?.length || 0;
      const present = attendance?.filter((a) => a.status === "present").length || 0;
      const attRate = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : 100;

      // GPA is the real, authoritative students.gpa column (spans every
      // semester she's completed) — NOT an average of the current
      // semester's final_results, which is legitimately empty this early
      // in a new semester (exams haven't happened yet) and would show a
      // misleading "0.0" despite a real, non-zero GPA already on record.
      const gpa = student.gpa != null ? Number(student.gpa).toFixed(1) : "0.0";

      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today = weekdays[new Date().getDay()];
      const todayLessons = schedule
        ?.filter((s) => s.weekday === today)
        .sort((a: any, b: any) => (a.slot?.start_time || "").localeCompare(b.slot?.start_time || "")) || [];

      return { student, gpa, attRate, contract, homework: homework || [], todayLessons, recentResults: results || [], notifications: notifs || [], risks: risks || [] };
    },
    enabled: !!profile?.id,
  });

  const gpaNum = parseFloat(d?.gpa || "0");
  const gpaAccent = gpaNum >= 90 ? "nx-accent-emerald" : gpaNum >= 70 ? "nx-accent-cyan" : gpaNum >= 50 ? "nx-accent-amber" : "nx-accent-rose";
  const attRate = d?.attRate ?? 100;
  const attAccent = attRate >= 90 ? "nx-accent-emerald" : attRate >= 75 ? "nx-accent-amber" : "nx-accent-rose";

  const notifCount = d?.notifications.length ?? 0;

  const aiPrompt = useMemo(() => {
    if (!d) return null;
    const dataSummary = [
      `GPA: ${d.gpa ?? "0.0"}`,
      `Ҳозирӣ: ${attRate}%`,
      `Огоҳиҳои хатар: ${d.risks?.length ?? 0}`,
    ].join("\n");
    return `Ту як AI Coach барои донишҷӯи Smart UMS ҳастӣ. Бе даъвати ягон tool, танҳо дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи бо забони тоҷикӣ бинавис — маслиҳати мушаххас барои беҳтар кардани таҳсил. Бе сарлавҳа, бе рӯйхат, танҳо матни равон, оҳанги дӯстона:\n\n${dataSummary}`;
  }, [d, attRate]);

  const aiQuickInsights: QuickInsight[] = useMemo(() => {
    if (!d) return [];
    const out: QuickInsight[] = [
      { text: `GPA ${d.gpa ?? "0.0"}`, tone: gpaNum >= 70 ? "good" : gpaNum >= 50 ? "warning" : "critical" },
      { text: `${t('student.statAttendance')} ${attRate}%`, tone: attRate >= 90 ? "good" : attRate >= 75 ? "warning" : "critical" },
    ];
    if (d.risks && d.risks.length > 0) out.push({ text: t('student.riskAlert', { count: d.risks.length }), tone: "critical" });
    return out;
  }, [d, gpaNum, attRate, t]);

  const mainStats = [
    { label: t('student.statGpa'), value: d?.gpa || "0.0", icon: TrendingUp, accent: gpaAccent, sub: t('student.statGpaSub') },
    { label: t('student.statAttendance'), value: `${attRate}%`, icon: UserCheck, accent: attAccent, sub: t('student.statAttendanceSub') },
    { label: t('student.statCredits'), value: d?.student?.total_credits_earned ?? 0, icon: GraduationCap, accent: "nx-accent-violet", sub: t('student.statCreditsSub') },
    { label: t('student.statNotifs'), value: notifCount, icon: Bell, accent: notifCount > 0 ? "nx-accent-rose" : "nx-accent-indigo", sub: t('student.statNotifsSub') },
  ];

  const quickActions = [
    { label: t('student.scheduleLink'), icon: CalendarDays, href: "/student/schedule", accent: "nx-accent-indigo" },
    { label: t('student.homeworkLink'), icon: BookOpen, href: "/student/homework", accent: "nx-accent-violet" },
    { label: t('student.gradesLink'), icon: FileSpreadsheet, href: "/student/ratings", accent: "nx-accent-emerald" },
    { label: t('student.contractLink'), icon: CreditCard, href: "/student/contracts", accent: "nx-accent-rose" },
    { label: t('student.transcriptLink'), icon: ScrollText, href: "/student/transcript", accent: "nx-accent-amber" },
    { label: t('student.journalLink'), icon: CheckCircle2, href: "/student/journal", accent: "nx-accent-cyan" },
  ];

  const contract = d?.contract as { balance_amount: number; paid_amount: number; amount: number; status: string } | null | undefined;
  const paidPct = contract?.amount > 0 ? Math.min(100, Math.round((contract.paid_amount / contract.amount) * 100)) : 0;

  const hwUrgency = (dueDate: string | null) => {
    if (!dueDate) return { accent: "nx-accent-indigo", badge: "nx-badge-indigo", color: "hsl(var(--nx-indigo))" };
    const days = Math.ceil((new Date(dueDate).getTime() - Date.now()) / 86400000);
    if (days <= 0) return { accent: "nx-accent-rose", badge: "nx-badge-rose", color: "hsl(var(--nx-rose))", days };
    if (days <= 2) return { accent: "nx-accent-amber", badge: "nx-badge-amber", color: "hsl(var(--nx-amber))", days };
    return { accent: "nx-accent-indigo", badge: "nx-badge-indigo", color: "hsl(var(--nx-indigo))", days };
  };

  const gradeAccent = (score: number | null) => {
    if (score == null) return { badge: "nx-badge-indigo", color: "hsl(var(--nx-indigo))" };
    if (score >= 87) return { badge: "nx-badge-emerald", color: "hsl(var(--nx-emerald))" };
    if (score >= 71) return { badge: "nx-badge-indigo", color: "hsl(var(--nx-indigo))" };
    if (score >= 55) return { badge: "nx-badge-amber", color: "hsl(var(--nx-amber))" };
    return { badge: "nx-badge-rose", color: "hsl(var(--nx-rose))" };
  };

  const riskLevelLabel = (level: string) =>
    level === "critical" ? "Ниҳоят баланд" : level === "high" ? "Баланд" : level === "medium" ? "Миёна" : "Паст";

  return (
    <div className="space-y-5 max-w-7xl">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 flex-wrap nx-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl nx-accent-indigo flex items-center justify-center">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dashboard.welcome')}
            </p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {d?.student?.group?.name || t('students.group')} · {d?.student?.group?.faculty?.name_tg || t('roles.student')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {d?.risks && d.risks.length > 0 && (
            <span className="nx-badge nx-badge-rose animate-pulse flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              {t('student.riskAlert', { count: d.risks.length })}
            </span>
          )}
          <Link
            to="/student/schedule"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-bold text-white transition-transform hover:scale-[1.02]"
            style={{ background: "var(--gradient-primary)", boxShadow: "0 2px 10px hsl(262 83% 58% / 0.3)" }}
          >
            <CalendarDays className="h-4 w-4" />
            {t('dashboard.scheduleButton')}
          </Link>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {mainStats.map((s, i) => (
          <div key={s.label} className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <div className="flex items-start justify-between mb-4">
              <div className={cn("nx-stat-icon", s.accent)}>
                <s.icon className="h-5 w-5" />
              </div>
            </div>
            <div className="nx-stat-value mb-1">{isLoading ? "—" : s.value}</div>
            <div className="flex items-center justify-between">
              <div className="nx-stat-label">{s.label}</div>
              <span className="text-[9px] font-semibold uppercase tracking-tighter" style={{ color: "hsl(var(--nx-t4))" }}>{s.sub}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ── Risk alerts detail ────────────────────────────────── */}
      {!!d?.risks?.length && (
        <div
          className="nx-card overflow-hidden nx-fade-up"
          style={{ animationDelay: "90ms", borderColor: "hsl(var(--nx-rose) / 0.25)" }}
        >
          <div
            className="px-5 py-3.5 flex items-center gap-3"
            style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-rose) / 0.06)" }}
          >
            <div className="w-8 h-8 rounded-lg nx-accent-rose flex items-center justify-center">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>
              {t('student.riskAlert', { count: d.risks.length })}
            </p>
          </div>
          <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
            {d.risks.map((r: any) => (
              <div key={r.id} className="p-4 flex items-start gap-3">
                <span className="nx-badge nx-badge-rose flex-shrink-0 mt-0.5">{riskLevelLabel(r.risk_level)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] leading-relaxed" style={{ color: "hsl(var(--nx-t2))" }}>{r.reason}</p>
                  <p className="text-[10px] font-semibold mt-1" style={{ color: "hsl(var(--nx-t4))" }}>
                    {new Date(r.created_at).toLocaleDateString("tg-TJ", { day: "2-digit", month: "2-digit", year: "numeric" })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {/* Today's Lessons */}
          <div className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: "120ms" }}>
            <div
              className="px-5 py-3.5 flex items-center justify-between"
              style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg nx-accent-indigo flex items-center justify-center">
                  <Clock className="h-4 w-4" />
                </div>
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('dashboard.todaySchedule')}</p>
              </div>
              <Link to="/student/schedule" className="flex items-center gap-1 text-[11px] font-bold" style={{ color: "hsl(var(--nx-indigo))" }}>
                {t('dashboard.viewAll')} <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="p-5 space-y-3">
                <div className="h-16 w-full rounded-xl animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
                <div className="h-16 w-full rounded-xl animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
              </div>
            ) : !d?.todayLessons?.length ? (
              <div className="p-14 flex flex-col items-center justify-center gap-3">
                <CalendarDays className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
                <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>{t('dashboard.noLessonsToday')}</p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
                {d.todayLessons.map((lesson: any, i: number) => (
                  <div
                    key={lesson.id}
                    className="flex items-center gap-4 p-4 cursor-pointer hover:bg-[hsl(var(--nx-overlay)/0.3)] transition-colors"
                    onClick={() => navigate("/student/schedule")}
                    style={{ borderColor: "hsl(var(--nx-line))" }}
                  >
                    <div className="flex flex-col items-center flex-shrink-0 w-12">
                      <span className="font-black text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>{lesson.slot?.start_time?.slice(0, 5)}</span>
                      <span className="text-[9px] font-bold" style={{ color: "hsl(var(--nx-t4))" }}>{lesson.slot?.end_time?.slice(0, 5)}</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[13px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>{lesson.subject?.name_tg}</p>
                      <p className="text-[11px] truncate" style={{ color: "hsl(var(--nx-t3))" }}>{lesson.teacher?.last_name} {lesson.teacher?.first_name}</p>
                    </div>

                    <span className={cn("nx-badge flex-shrink-0", lesson.lesson_kind === "lab" ? "nx-badge-rose" : lesson.lesson_kind === "seminar" ? "nx-badge-emerald" : "nx-badge-indigo")}>
                      {lesson.lesson_kind === "lab" ? t('dashboard.lessonLab') : lesson.lesson_kind === "seminar" ? t('dashboard.lessonSeminar') : t('dashboard.lessonLecture')}
                    </span>

                    <div className="hidden sm:flex items-center gap-1 text-[11px] font-semibold flex-shrink-0" style={{ color: "hsl(var(--nx-t3))" }}>
                      <MapPin className="h-3 w-3" />
                      {lesson.classroom?.building}-{lesson.classroom?.number}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Grades */}
          <div className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: "150ms" }}>
            <div
              className="px-5 py-3.5 flex items-center justify-between"
              style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg nx-accent-emerald flex items-center justify-center">
                  <Award className="h-4 w-4" />
                </div>
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('student.gradesLink')}</p>
              </div>
              <Link to="/student/ratings" className="flex items-center gap-1 text-[11px] font-bold" style={{ color: "hsl(var(--nx-indigo))" }}>
                {t('dashboard.viewAll')} <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="p-5 space-y-3">
                <div className="h-12 w-full rounded-xl animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
                <div className="h-12 w-full rounded-xl animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
              </div>
            ) : !d?.recentResults?.length ? (
              <div className="p-10 flex flex-col items-center justify-center gap-2">
                <Award className="h-8 w-8 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
                <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--nx-t4))" }}>Дар ин семестр ҳанӯз натиҷае сабт нашудааст</p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
                {d.recentResults.map((r: any, i: number) => {
                  const ga = gradeAccent(r.final_score);
                  return (
                    <div key={i} className="flex items-center gap-3 p-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[12.5px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>{r.subject?.name_tg}</p>
                      </div>
                      {r.letter_grade && (
                        <span className={cn("nx-badge flex-shrink-0", ga.badge)}>{r.letter_grade}</span>
                      )}
                      <span className="text-[13px] font-black flex-shrink-0 w-9 text-right" style={{ color: ga.color }}>
                        {r.final_score ?? "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Insight & Contract */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="nx-fade-up space-y-2" style={{ animationDelay: "180ms" }}>
              <AIInsightCard prompt={aiPrompt} insights={aiQuickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
              <Link to="/student/transcript" className="flex items-center gap-1 text-[11px] font-bold px-1" style={{ color: "hsl(var(--nx-indigo))" }}>
                {t('dashboard.fullAnalysis')} <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="nx-card p-5 nx-fade-up" style={{ animationDelay: "240ms" }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl nx-accent-rose flex items-center justify-center">
                  <CreditCard className="h-4.5 w-4.5" />
                </div>
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('student.contractLink')}</p>
              </div>
              <div className="mb-4">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>{t('dashboard.payment')}</span>
                  <span className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{contract ? `${paidPct}%` : "—"}</span>
                </div>
                <div className="nx-progress-track">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${paidPct}%`, background: "var(--nx-grad-indigo)" }} />
                </div>
              </div>
              <Link
                to="/student/contracts"
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[12px] font-bold text-white"
                style={{ background: "var(--gradient-primary)" }}
              >
                {t('dashboard.makePayment')}
              </Link>
            </div>
          </div>
        </div>

        {/* ── Side panel ─────────────────────────────────────── */}
        <div className="space-y-4">
          <div className="nx-card p-5 nx-fade-up" style={{ animationDelay: "120ms" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl nx-accent-violet flex items-center justify-center">
                <Zap className="h-4.5 w-4.5" />
              </div>
              <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('dashboard.quickActions')}</p>
            </div>
            <div className="space-y-2">
              {quickActions.map((a) => (
                <QuickLink key={a.label} label={a.label} icon={a.icon} href={a.href} accent={a.accent} />
              ))}
            </div>
          </div>

          <div className="nx-card p-5 nx-fade-up" style={{ animationDelay: "150ms" }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl nx-accent-rose flex items-center justify-center">
                  <BellRing className="h-4.5 w-4.5" />
                </div>
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('student.statNotifs')}</p>
              </div>
              <span className="nx-badge nx-badge-rose">{notifCount}</span>
            </div>
            {!d?.notifications?.length ? (
              <p className="text-center py-4 text-[11px] font-semibold" style={{ color: "hsl(var(--nx-t4))" }}>Огоҳиномаи нав нест</p>
            ) : (
              <div className="space-y-2">
                {d.notifications.map((n: any) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-xl cursor-pointer hover:bg-[hsl(var(--nx-overlay)/0.4)] transition-colors"
                    onClick={() => navigate("/student/notifications")}
                  >
                    <p className="font-semibold text-[12px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>{n.title}</p>
                    {n.body && (
                      <p className="text-[10.5px] truncate mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>{n.body}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
            <Link
              to="/student/notifications"
              className="flex items-center justify-center gap-1 mt-3 text-[11px] font-bold"
              style={{ color: "hsl(var(--nx-t3))" }}
            >
              {t('dashboard.viewAll')}
            </Link>
          </div>

          <div className="nx-card p-5 nx-fade-up" style={{ animationDelay: "180ms" }}>
            <div className="flex items-center justify-between mb-4">
              <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('student.homeworkLink')}</p>
              <span className="nx-badge nx-badge-indigo">{d?.homework?.length || 0}</span>
            </div>
            <div className="space-y-2">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 w-full rounded-xl animate-pulse" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }} />
                ))
              ) : !d?.homework?.length ? (
                <p className="text-center py-4 text-[11px] font-semibold" style={{ color: "hsl(var(--nx-t4))" }}>{t('dashboard.noActiveHomework')}</p>
              ) : (
                d.homework.map((hw: any) => {
                  const urgency = hwUrgency(hw.due_date);
                  return (
                    <div
                      key={hw.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl cursor-pointer hover:bg-[hsl(var(--nx-overlay)/0.4)] transition-colors"
                      onClick={() => navigate("/student/homework")}
                    >
                      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", urgency.accent)}>
                        <BookOpen className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[12px] truncate" style={{ color: "hsl(var(--nx-t1))" }}>{hw.title}</p>
                        <p className="text-[10px] truncate" style={{ color: "hsl(var(--nx-t4))" }}>{hw.subject?.name_tg}</p>
                      </div>
                      {hw.due_date && (
                        <span className="text-[10px] font-bold flex-shrink-0" style={{ color: urgency.color }}>
                          {new Date(hw.due_date).toLocaleDateString("tg-TJ", { day: "2-digit", month: "2-digit" })}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <Link
              to="/student/homework"
              className="flex items-center justify-center gap-1 mt-4 text-[11px] font-bold"
              style={{ color: "hsl(var(--nx-t3))" }}
            >
              {t('dashboard.allHomework')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickLink({ label, icon: Icon, href, accent }: { label: string; icon: any; href: string; accent: string }) {
  return (
    <Link
      to={href}
      className="flex items-center justify-between p-3 rounded-xl transition-colors group hover:bg-[hsl(var(--nx-overlay)/0.4)]"
    >
      <div className="flex items-center gap-3">
        <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", accent)}>
          <Icon className="h-4.5 w-4.5" />
        </div>
        <span className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t2))" }}>{label}</span>
      </div>
      <ChevronRight className="h-4 w-4" style={{ color: "hsl(var(--nx-t4))" }} />
    </Link>
  );
}
