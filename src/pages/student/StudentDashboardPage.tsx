import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  TrendingUp,
  Sparkles,
  Bell,
  GraduationCap,
  ScrollText,
  FileSpreadsheet,
  Clock,
  ArrowRight,
  UserCheck,
  Zap,
  Brain,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";

/* ─────────────────────────────── helpers ─── */
function NxStatCard({
  icon,
  label,
  value,
  accent,
  sub,
  delay = 0,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  accent: string;
  sub?: string;
  delay?: number;
}) {
  return (
    <div
      className={cn("nx-card nx-stat p-5 nx-fade-up")}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={cn("nx-stat-icon", accent)}>{icon}</div>
      </div>
      <div className="nx-stat-value mb-1">{value}</div>
      <div className="nx-stat-label">{label}</div>
      {sub && (
        <div className="mt-2 text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>
          {sub}
        </div>
      )}
    </div>
  );
}

function NxCard({
  title,
  desc,
  icon,
  href,
  hrefLabel = "Бештар",
  children,
  className,
  delay = 0,
}: {
  title: string;
  desc?: string;
  icon?: React.ReactNode;
  href?: string;
  hrefLabel?: string;
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <div
      className={cn("nx-card p-5 flex flex-col gap-4 nx-fade-up", className)}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {icon && (
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center nx-accent-indigo"
              style={{ fontSize: 14 }}
            >
              {icon}
            </span>
          )}
          <div>
            <p className="nx-section-title">{title}</p>
            {desc && <p className="nx-section-desc mt-0.5">{desc}</p>}
          </div>
        </div>
        {href && (
          <Link to={href} className="nx-btn-ghost text-[11px]">
            {hrefLabel} <ChevronRight className="h-3 w-3" />
          </Link>
        )}
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

/* ═══════════════════════════════════════════ main page ═══ */
export default function StudentDashboardPage() {
  const { profile } = useAuth();

  const { data: d, isLoading } = useQuery({
    queryKey: ["student-dashboard-nx", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      const { data: student } = await supabase
        .from("students")
        .select(
          "id, group_id, course, total_credits_earned, group:groups(id, name, faculty:faculties(name_tg))"
        )
        .eq("user_id", profile.user_id)
        .maybeSingle();
      if (!student) return null;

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
        supabase
          .from("student_contracts")
          .select("balance_amount, paid_amount, amount, status")
          .eq("student_id", student.id)
          .maybeSingle(),
        supabase
          .from("homework_assignments")
          .select("id, title, due_date, subject:subjects(name_tg)")
          .eq("group_id", student.group_id)
          .eq("status", "published")
          .order("due_date", { ascending: true })
          .limit(4),
        supabase
          .from("schedule_lessons")
          .select(
            "id, weekday, slot:time_slots(start_time, end_time), subject:subjects(name_tg), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name)"
          )
          .eq("group_id", student.group_id),
        supabase
          .from("final_results")
          .select("numeric_grade, subject:subjects(name_tg), letter_grade")
          .eq("student_id", student.id)
          .order("created_at", { ascending: false })
          .limit(4),
        supabase
          .from("notifications")
          .select("*")
          .eq("user_id", profile?.user_id || "")
          .eq("status", "unread")
          .order("created_at", { ascending: false })
          .limit(3),
        supabase
          .from("risk_alerts")
          .select("*")
          .eq("student_id", student.id)
          .eq("is_resolved", false),
      ]);

      const totalAtt = attendance?.length || 0;
      const present = attendance?.filter((a) => a.status === "present").length || 0;
      const attRate = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : 100;

      const validGrades = results?.filter((r) => r.numeric_grade != null) || [];
      const gpa =
        validGrades.length > 0
          ? (
              validGrades.reduce((s, r) => s + (r.numeric_grade || 0), 0) /
              validGrades.length
            ).toFixed(2)
          : "0.00";

      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today = weekdays[new Date().getDay()];
      const todayLessons =
        schedule
          ?.filter((s) => s.weekday === today)
          .sort((a: any, b: any) =>
            (a.slot?.start_time || "").localeCompare(b.slot?.start_time || "")
          ) || [];

      return {
        student,
        gpa,
        attRate,
        contract,
        homework: homework || [],
        todayLessons,
        recentResults: results || [],
        notifications: notifs || [],
        risks: risks || [],
      };
    },
    enabled: !!profile?.id,
  });

  const today = new Date().toLocaleDateString("tg-TJ", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const gpaNum = parseFloat(d?.gpa || "0");
  const paidPct =
    d?.contract?.amount > 0
      ? Math.min(100, Math.round((d.contract.paid_amount / d.contract.amount) * 100))
      : 0;

  const quickActions = [
    {
      label: "Ҷадвал",
      icon: <CalendarDays className="h-5 w-5" />,
      path: "/student/schedule",
      acc: "nx-accent-blue",
      iconCls: "nx-action-icon-blue",
    },
    {
      label: "Вазифаҳо",
      icon: <BookOpen className="h-5 w-5" />,
      path: "/student/homework",
      acc: "nx-accent-amber",
      iconCls: "nx-action-icon-amber",
    },
    {
      label: "Натиҷаҳо",
      icon: <FileSpreadsheet className="h-5 w-5" />,
      path: "/student/results",
      acc: "nx-accent-emerald",
      iconCls: "nx-action-icon-emerald",
    },
    {
      label: "Шартнома",
      icon: <CreditCard className="h-5 w-5" />,
      path: "/student/contracts",
      acc: "nx-accent-rose",
      iconCls: "nx-action-icon-rose",
    },
    {
      label: "Транскрипт",
      icon: <ScrollText className="h-5 w-5" />,
      path: "/student/transcript",
      acc: "nx-accent-violet",
      iconCls: "nx-action-icon-violet",
    },
    {
      label: "Маҷалла",
      icon: <CheckCircle2 className="h-5 w-5" />,
      path: "/student/journal",
      acc: "nx-accent-cyan",
      iconCls: "nx-action-icon-cyan",
    },
  ];

  if (isLoading) {
    return (
      <div className="nx-shell min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div
            className="w-12 h-12 rounded-2xl nx-accent-indigo flex items-center justify-center"
            style={{ animation: "nx-pulse-glow 2s ease-in-out infinite" }}
          >
            <Zap className="h-6 w-6" />
          </div>
          <p className="text-sm" style={{ color: "hsl(var(--nx-t3))" }}>
            Маълумот бор мешавад…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="nx-shell min-h-screen pb-24 md:pb-8">
      {/* ── Hero Banner ───────────────────────────────────── */}
      <div className="nx-hero relative px-6 pt-8 pb-10 md:px-10">
        <div className="nx-hero-grid" />
        <div className="nx-hero-noise" />

        {/* floating orbs */}
        <div
          className="absolute top-4 right-20 w-56 h-56 rounded-full pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, hsl(239 84% 67% / 0.12) 0%, transparent 70%)",
            filter: "blur(40px)",
          }}
        />
        <div
          className="absolute bottom-0 left-1/3 w-40 h-40 rounded-full pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, hsl(187 92% 55% / 0.08) 0%, transparent 70%)",
            filter: "blur(30px)",
          }}
        />

        <div className="relative z-10 max-w-4xl">
          {/* eyebrow */}
          <div className="flex items-center gap-2 mb-4">
            <span className="nx-badge nx-badge-indigo flex items-center gap-1.5">
              <Sparkles className="h-2.5 w-2.5" />
              SMART UMS · AI-POWERED
            </span>
            {(d?.risks?.length || 0) > 0 && (
              <span className="nx-badge nx-badge-rose flex items-center gap-1.5">
                <AlertTriangle className="h-2.5 w-2.5" />
                {d?.risks?.length} ОГОҲӢ
              </span>
            )}
          </div>

          {/* greeting */}
          <h1
            className="text-3xl md:text-4xl font-bold tracking-tight mb-1"
            style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
          >
            Хуш омадед,{" "}
            <span className="nx-text-gradient-aurora">
              {profile?.first_name || "Донишҷӯ"}
            </span>{" "}
            👋
          </h1>
          <p
            className="text-sm md:text-base mt-1"
            style={{ color: "hsl(var(--nx-t3))" }}
          >
            {d?.student?.group?.faculty?.name_tg
              ? `${d.student.group.faculty.name_tg} · Гурӯҳ ${d.student.group.name}`
              : "Системаи идоракунии таълим"}
            {" · "}
            <span style={{ color: "hsl(var(--nx-t4))" }}>{today}</span>
          </p>
        </div>
      </div>

      <div className="px-4 md:px-8 -mt-4 space-y-5 max-w-7xl mx-auto">
        {/* ── Stats Row ─────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <NxStatCard
            icon={<TrendingUp className="h-5 w-5" />}
            label="GPA МИЁНА"
            value={d?.gpa || "0.00"}
            accent={
              gpaNum >= 4.5
                ? "nx-accent-emerald"
                : gpaNum >= 3.5
                ? "nx-accent-cyan"
                : "nx-accent-amber"
            }
            sub="Нишондиҳандаи академӣ"
            delay={0}
          />
          <NxStatCard
            icon={<UserCheck className="h-5 w-5" />}
            label="ДАВОМОТ"
            value={`${d?.attRate ?? 100}%`}
            accent={
              (d?.attRate ?? 100) >= 90
                ? "nx-accent-emerald"
                : (d?.attRate ?? 100) >= 75
                ? "nx-accent-amber"
                : "nx-accent-rose"
            }
            sub="Иштирок дар дарсҳо"
            delay={60}
          />
          <NxStatCard
            icon={<GraduationCap className="h-5 w-5" />}
            label="КРЕДИТҲО"
            value={d?.student?.total_credits_earned ?? 0}
            accent="nx-accent-violet"
            sub="Ҷамъи кредитҳо"
            delay={120}
          />
          <NxStatCard
            icon={<Bell className="h-5 w-5" />}
            label="ОГОҲИҲО"
            value={d?.notifications.length ?? 0}
            accent={
              (d?.notifications.length ?? 0) > 0 ? "nx-accent-rose" : "nx-accent-indigo"
            }
            sub="Хабарҳои нав"
            delay={180}
          />
        </div>

        {/* ── Quick Actions ──────────────────────────────── */}
        <div
          className="nx-card p-5 nx-fade-up nx-fade-up-2"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="nx-section-title">Амалҳои фаврӣ</p>
              <p className="nx-section-desc mt-0.5">Дастрасии тез ба бахшҳои асосӣ</p>
            </div>
            <span className="nx-badge nx-badge-indigo">6 БАХШ</span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {quickActions.map((a, i) => (
              <Link
                key={i}
                to={a.path}
                className="nx-action-btn"
                style={{ animationDelay: `${i * 40 + 200}ms` }}
              >
                <div className={cn("nx-action-icon", a.acc, a.iconCls)}>
                  {a.icon}
                </div>
                <span className="nx-action-label">{a.label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* ── Schedule + AI Coach ────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Today's Schedule (2 col) */}
          <NxCard
            title="Ҷадвали имрӯз"
            desc={today}
            icon={<Clock className="h-3.5 w-3.5" />}
            href="/student/schedule"
            hrefLabel="Пурра"
            className="lg:col-span-2"
            delay={240}
          >
            {d?.todayLessons.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center py-10 rounded-xl gap-3"
                style={{
                  background: "hsl(var(--nx-overlay) / 0.3)",
                  border: "1px dashed hsl(var(--nx-line-2))",
                }}
              >
                <CalendarDays
                  className="h-8 w-8"
                  style={{ color: "hsl(var(--nx-t4))" }}
                />
                <p className="text-xs" style={{ color: "hsl(var(--nx-t3))" }}>
                  Имрӯз дарс нест
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {d?.todayLessons.map((lesson: any, idx: number) => {
                  const colors = [
                    "nx-accent-indigo",
                    "nx-accent-cyan",
                    "nx-accent-violet",
                    "nx-accent-emerald",
                  ];
                  const accent = colors[idx % colors.length];
                  return (
                    <div key={lesson.id} className="nx-slot group">
                      <div
                        className="nx-slot-time"
                        style={{}}
                      >
                        <span
                          className="text-[8px] font-bold uppercase"
                          style={{ color: "hsl(var(--nx-t4))" }}
                        >
                          ОҒОЗ
                        </span>
                        <span
                          className="text-[13px] font-bold"
                          style={{ color: "hsl(var(--nx-t1))" }}
                        >
                          {lesson.slot?.start_time?.slice(0, 5) || "--:--"}
                        </span>
                      </div>
                      <div
                        className="w-1 h-10 rounded-full flex-shrink-0"
                        style={{
                          background: `hsl(var(--nx-${
                            ["indigo", "cyan", "violet", "emerald"][idx % 4]
                          }))`,
                          boxShadow: `0 0 8px hsl(var(--nx-${
                            ["indigo", "cyan", "violet", "emerald"][idx % 4]
                          }) / 0.5)`,
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-sm font-semibold truncate"
                          style={{ color: "hsl(var(--nx-t1))" }}
                        >
                          {lesson.subject?.name_tg}
                        </p>
                        <p
                          className="text-xs truncate mt-0.5"
                          style={{ color: "hsl(var(--nx-t3))" }}
                        >
                          {lesson.teacher?.last_name} {lesson.teacher?.first_name}
                        </p>
                      </div>
                      <span
                        className={cn("nx-badge text-[9px]", accent)}
                        style={{
                          background: `hsl(var(--nx-${
                            ["indigo", "cyan", "violet", "emerald"][idx % 4]
                          }) / 0.12)`,
                          color: `hsl(var(--nx-${
                            ["indigo", "cyan", "violet", "emerald"][idx % 4]
                          }))`,
                          border: `1px solid hsl(var(--nx-${
                            ["indigo", "cyan", "violet", "emerald"][idx % 4]
                          }) / 0.2)`,
                        }}
                      >
                        {lesson.slot?.end_time?.slice(0, 5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </NxCard>

          {/* AI Coach */}
          <div
            className="nx-card p-5 flex flex-col gap-4 nx-fade-up nx-fade-up-3 relative overflow-hidden"
          >
            {/* bg orb */}
            <div
              className="absolute -top-8 -right-8 w-32 h-32 rounded-full pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle, hsl(263 90% 72% / 0.18) 0%, transparent 70%)",
                filter: "blur(20px)",
              }}
            />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-xl nx-accent-violet flex items-center justify-center">
                  <Brain className="h-4 w-4" />
                </div>
                <div>
                  <p className="nx-section-title">AI Машваратчӣ</p>
                  <p className="nx-section-desc">Таҳлили зеҳнӣ</p>
                </div>
              </div>

              <div
                className="rounded-xl p-4 mb-4"
                style={{
                  background:
                    "linear-gradient(135deg, hsl(263 90% 72% / 0.10) 0%, hsl(239 84% 67% / 0.08) 100%)",
                  border: "1px solid hsl(263 90% 72% / 0.18)",
                }}
              >
                <p
                  className="text-[12px] leading-relaxed"
                  style={{ color: "hsl(var(--nx-t2))" }}
                >
                  Салом! GPA-и шумо ин лаҳза{" "}
                  <span
                    className="font-bold"
                    style={{ color: "hsl(var(--nx-violet))" }}
                  >
                    {d?.gpa}
                  </span>{" "}
                  мебошад.{" "}
                  {d?.recentResults[0]
                    ? `Барои баланд бардоштани он, ба фанни "${d.recentResults[0].subject?.name_tg}" диққати бештар диҳед.`
                    : "Натиҷаҳоро мунтазам назорат кунед."}
                </p>
              </div>

              {/* progress bars */}
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--nx-t3))" }}>
                      Давомот
                    </span>
                    <span
                      className="text-[11px] font-bold"
                      style={{ color: "hsl(var(--nx-t2))" }}
                    >
                      {d?.attRate ?? 100}%
                    </span>
                  </div>
                  <div className="nx-progress-track">
                    <div
                      className={cn(
                        "nx-progress-fill",
                        (d?.attRate ?? 100) >= 90
                          ? "nx-progress-fill-emerald"
                          : "nx-progress-fill-amber"
                      )}
                      style={{ width: `${d?.attRate ?? 100}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--nx-t3))" }}>
                      Пардохт
                    </span>
                    <span
                      className="text-[11px] font-bold"
                      style={{ color: "hsl(var(--nx-t2))" }}
                    >
                      {paidPct}%
                    </span>
                  </div>
                  <div className="nx-progress-track">
                    <div
                      className="nx-progress-fill"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Homework + Grades + Finance ────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Homework */}
          <NxCard
            title="Вазифаҳои хонагӣ"
            desc="Муҳлатҳои наздиктарин"
            icon={<BookOpen className="h-3.5 w-3.5" />}
            href="/student/homework"
            delay={300}
          >
            {d?.homework.length === 0 ? (
              <p
                className="text-center text-xs py-8"
                style={{ color: "hsl(var(--nx-t4))" }}
              >
                Вазифаи фаъол нест
              </p>
            ) : (
              <div className="space-y-2">
                {d?.homework.map((hw: any) => {
                  const due = new Date(hw.due_date);
                  const diff = Math.ceil(
                    (due.getTime() - Date.now()) / 86400000
                  );
                  const urgent = diff <= 2;
                  return (
                    <div
                      key={hw.id}
                      className="flex items-start gap-3 p-3 rounded-xl cursor-pointer group"
                      style={{
                        border: "1px solid hsl(var(--nx-line))",
                        background: urgent
                          ? "hsl(38 96% 54% / 0.05)"
                          : "transparent",
                        transition: "all 150ms",
                      }}
                    >
                      <div
                        className="mt-0.5 w-2 h-2 rounded-full flex-shrink-0"
                        style={{
                          background: `hsl(var(--nx-${urgent ? "amber" : "indigo"}))`,
                          boxShadow: `0 0 6px hsl(var(--nx-${urgent ? "amber" : "indigo"}) / 0.5)`,
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-xs font-semibold truncate"
                          style={{ color: "hsl(var(--nx-t1))" }}
                        >
                          {hw.title}
                        </p>
                        <p
                          className="text-[10px] truncate mt-0.5"
                          style={{ color: "hsl(var(--nx-t3))" }}
                        >
                          {hw.subject?.name_tg}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "nx-badge flex-shrink-0",
                          urgent ? "nx-badge-amber" : "nx-badge-indigo"
                        )}
                      >
                        {diff <= 0 ? "ИМРӮЗ" : diff === 1 ? "ПАГОҲ" : `${diff}К`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </NxCard>

          {/* Recent Grades */}
          <NxCard
            title="Баҳоҳои охирин"
            desc="Натиҷаҳои академӣ"
            icon={<TrendingUp className="h-3.5 w-3.5" />}
            href="/student/results"
            hrefLabel="Ҳамаи баҳоҳо"
            delay={360}
          >
            {d?.recentResults.length === 0 ? (
              <p
                className="text-center text-xs py-8"
                style={{ color: "hsl(var(--nx-t4))" }}
              >
                Натиҷа мавҷуд нест
              </p>
            ) : (
              <div className="space-y-2">
                {d?.recentResults.map((res: any, i: number) => {
                  const g = res.numeric_grade || 0;
                  const accent =
                    g >= 90
                      ? "nx-accent-emerald"
                      : g >= 75
                      ? "nx-accent-cyan"
                      : g >= 60
                      ? "nx-accent-amber"
                      : "nx-accent-rose";
                  return (
                    <div
                      key={i}
                      className="flex items-center gap-3 p-3 rounded-xl"
                      style={{
                        border: "1px solid hsl(var(--nx-line))",
                        transition: "all 150ms",
                      }}
                    >
                      <div
                        className={cn(
                          "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-xs font-bold",
                          accent
                        )}
                      >
                        {g}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-xs font-semibold truncate"
                          style={{ color: "hsl(var(--nx-t1))" }}
                        >
                          {res.subject?.name_tg}
                        </p>
                        <p
                          className="text-[10px] mt-0.5"
                          style={{ color: "hsl(var(--nx-t3))" }}
                        >
                          {res.letter_grade || "—"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </NxCard>

          {/* Finance */}
          <NxCard
            title="Шартнома"
            desc="Ҳолати пардохт"
            icon={<CreditCard className="h-3.5 w-3.5" />}
            href="/student/contracts"
            hrefLabel="Пардохт"
            delay={420}
          >
            <div className="flex flex-col gap-4">
              {/* amounts */}
              <div className="grid grid-cols-2 gap-2">
                <div
                  className="rounded-xl p-3"
                  style={{ background: "hsl(160 84% 39% / 0.08)", border: "1px solid hsl(160 84% 39% / 0.18)" }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-1" style={{ color: "hsl(var(--nx-t4))" }}>
                    Пардохт шуд
                  </p>
                  <p className="text-sm font-bold" style={{ color: "hsl(var(--nx-emerald))" }}>
                    {(d?.contract?.paid_amount || 0).toLocaleString()}
                  </p>
                  <p className="text-[9px]" style={{ color: "hsl(var(--nx-t4))" }}>TJS</p>
                </div>
                <div
                  className="rounded-xl p-3"
                  style={{ background: "hsl(38 96% 54% / 0.08)", border: "1px solid hsl(38 96% 54% / 0.18)" }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-1" style={{ color: "hsl(var(--nx-t4))" }}>
                    Бақия
                  </p>
                  <p className="text-sm font-bold" style={{ color: "hsl(var(--nx-amber))" }}>
                    {(d?.contract?.balance_amount || 0).toLocaleString()}
                  </p>
                  <p className="text-[9px]" style={{ color: "hsl(var(--nx-t4))" }}>TJS</p>
                </div>
              </div>

              {/* progress */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--nx-t3))" }}>
                    Иҷрои шартнома
                  </span>
                  <span className="text-[11px] font-bold" style={{ color: "hsl(var(--nx-t2))" }}>
                    {paidPct}%
                  </span>
                </div>
                <div className="nx-progress-track">
                  <div
                    className="nx-progress-fill nx-progress-fill-emerald"
                    style={{ width: `${paidPct}%` }}
                  />
                </div>
              </div>

              {/* status */}
              <span
                className={cn(
                  "nx-badge self-start",
                  (d?.contract?.status as string) === "active" || d?.contract?.status === "paid" ? "nx-badge-emerald" : "nx-badge-rose"
                )}
              >
                {(d?.contract?.status as string) === "active" || d?.contract?.status === "paid" ? "ФАЪОЛ" : "ҚАРЗДОР"}
              </span>

              <Link
                to="/student/contracts"
                className="nx-btn-primary w-full justify-center text-[12px]"
                style={{ background: "var(--nx-grad-emerald)" }}
              >
                Ҳисобнома барои пардохт
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </NxCard>
        </div>

        {/* ── Notifications strip ────────────────────────── */}
        {(d?.notifications.length || 0) > 0 && (
          <div
            className="nx-card p-4 nx-fade-up nx-fade-up-5"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: "hsl(var(--nx-rose))", boxShadow: "0 0 6px hsl(var(--nx-rose) / 0.6)" }} />
                <p className="nx-section-title">Огоҳиҳои нав</p>
              </div>
              <Link to="/notifications" className="nx-btn-ghost text-[11px]">
                Ҳамаашро хонд <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-2">
              {d?.notifications.map((n: any) => (
                <div
                  key={n.id}
                  className="flex items-start gap-3 py-2.5 px-3 rounded-xl"
                  style={{ background: "hsl(var(--nx-overlay) / 0.4)", border: "1px solid hsl(var(--nx-line))" }}
                >
                  <Bell className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "hsl(var(--nx-indigo))" }} />
                  <p className="text-xs flex-1" style={{ color: "hsl(var(--nx-t2))" }}>
                    {n.message || n.title || "Огоҳии нав"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
