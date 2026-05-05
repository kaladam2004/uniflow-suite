import { motion, AnimatePresence } from "framer-motion";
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
  Clock,
  ArrowRight,
  UserCheck,
  Zap,
  Brain,
  ChevronRight,
  AlertTriangle,
  Target,
  ArrowUpRight,
  Activity,
  ScrollText,
  FileSpreadsheet,
  Shield,
  Star,
  BookMarked,
  MessageSquare,
} from "lucide-react";
import { SmartStatCard } from "@/components/smart/SmartStatCard";

/* ─── tiny helper ─────────────────────────────────────── */
function gradeClass(g: number | null | undefined) {
  if (!g) return "nx-grade-f";
  if (g >= 90) return "nx-grade-a";
  if (g >= 75) return "nx-grade-b";
  if (g >= 60) return "nx-grade-c";
  if (g >= 50) return "nx-grade-d";
  return "nx-grade-f";
}
function gradeLetter(g: number | null | undefined) {
  if (!g) return "F";
  if (g >= 90) return "A";
  if (g >= 75) return "B";
  if (g >= 60) return "C";
  if (g >= 50) return "D";
  return "F";
}

const FADE_UP = {
  hidden:  { opacity: 0, y: 24 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.07, duration: 0.5, ease: [0.16, 1, 0.3, 1] } }),
};

/* ─── Main Component ──────────────────────────────────── */
export default function StudentDashboardPage() {
  const { profile } = useAuth();

  const { data: d, isLoading } = useQuery({
    queryKey: ["student-dashboard-nx2", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      const { data: student } = await supabase
        .from("students")
        .select("id, group_id, course, total_credits_earned, group:groups(id, name, faculty:faculties(name_tg))")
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
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount, status").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id, title, due_date, status, subject:subjects(name_tg)").eq("group_id", student.group_id).eq("status", "published").order("due_date", { ascending: true }).limit(5),
        supabase.from("schedule_lessons").select("id, weekday, slot:time_slots(start_time, end_time), subject:subjects(name_tg), teacher:profiles!schedule_lessons_teacher_id_fkey(first_name, last_name)").eq("group_id", student.group_id),
        supabase.from("final_results").select("numeric_grade, subject:subjects(name_tg), letter_grade").eq("student_id", student.id).order("created_at", { ascending: false }).limit(5),
        supabase.from("notifications").select("*").eq("user_id", profile?.user_id || "").eq("status", "unread").order("created_at", { ascending: false }).limit(3),
        supabase.from("risk_alerts").select("*").eq("student_id", student.id).eq("is_resolved", false),
      ]);

      const totalAtt  = attendance?.length || 0;
      const present   = attendance?.filter((a) => a.status === "present").length || 0;
      const attRate   = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : 100;

      const validGrades = results?.filter((r) => r.numeric_grade != null) || [];
      const gpa = validGrades.length > 0
        ? (validGrades.reduce((s, r) => s + (r.numeric_grade || 0), 0) / validGrades.length).toFixed(1)
        : "0.0";

      const weekdays  = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today     = weekdays[new Date().getDay()];
      const todayLessons = schedule
        ?.filter((s) => s.weekday === today)
        .sort((a: any, b: any) => (a.slot?.start_time || "").localeCompare(b.slot?.start_time || "")) || [];

      return { student, gpa, attRate, contract, homework: homework || [], todayLessons, recentResults: results || [], notifications: notifs || [], risks: risks || [] };
    },
    enabled: !!profile?.id,
  });

  /* ── Loading ──────────────────────────────────────────── */
  if (isLoading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-6">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-2xl bg-[hsl(var(--nx-indigo))/0.2] animate-ping" />
          <div className="relative w-16 h-16 rounded-2xl bg-[hsl(var(--nx-void))] border border-white/10 flex items-center justify-center">
            <Zap className="h-7 w-7 text-[hsl(var(--nx-indigo))]" />
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <p className="text-[10px] font-black tracking-[0.4em] uppercase text-white/30">Initializing</p>
          <div className="h-1 w-32 bg-white/5 rounded-full overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-[hsl(var(--nx-indigo))] to-[hsl(var(--nx-violet))] animate-[nx-scan_1.5s_ease-in-out_infinite]" />
          </div>
        </div>
      </div>
    </div>
  );

  const gpaNum  = parseFloat(d?.gpa || "0");
  const paidPct = d?.contract?.amount > 0
    ? Math.min(100, Math.round((d.contract.paid_amount / d.contract.amount) * 100)) : 0;
  const firstName = profile?.first_name || "Донишҷӯ";
  const groupName = d?.student?.group?.name || "";
  const facultyName = d?.student?.group?.faculty?.name_tg || "";

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      className="space-y-6 pb-24 md:pb-8"
    >

      {/* ═══ 1. HERO BANNER ══════════════════════════════ */}
      <motion.div custom={0} variants={FADE_UP} className="nx-hero-card">
        {/* Decorative orbs */}
        <div className="absolute top-6 right-16 w-40 h-40 rounded-full bg-[hsl(var(--nx-indigo))/0.06] blur-3xl pointer-events-none nx-float" />
        <div className="absolute bottom-4 right-6 w-28 h-28 rounded-full bg-[hsl(var(--nx-violet))/0.06] blur-2xl pointer-events-none nx-float-slow" />
        {/* Grid pattern */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.025]"
          style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <p className="text-[10px] font-black tracking-[0.35em] uppercase text-[hsl(var(--nx-indigo))/0.8] mb-3 flex items-center gap-2">
              <span className="inline-block w-4 h-px bg-[hsl(var(--nx-indigo))]" />
              SMART UMS — AI-POWERED OS
            </p>
            <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">
              Салом, <span className="nx-gradient-text">{firstName}!</span>
            </h1>
            {groupName && (
              <p className="mt-2 text-sm font-medium text-white/40 flex items-center gap-2">
                <GraduationCap className="h-3.5 w-3.5 opacity-60" />
                {facultyName && <span>{facultyName} ·</span>}
                <span>Гурӯҳ {groupName}</span>
                {d?.student?.course && <span>· Курс {d.student.course}</span>}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <span className="nx-ai-chip">
                <Sparkles className="h-3.5 w-3.5" />
                AI Таҳлил: Фаъол
              </span>
              <span className="nx-ai-chip" style={{ borderColor: "hsla(160,84%,39%,0.3)", color: "hsl(160,84%,58%)", background: "hsla(160,84%,39%,0.12)" }}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Давра 1 · Баҳор {new Date().getFullYear()}
              </span>
            </div>
          </div>

          {/* Quick nav pills — desktop */}
          <div className="hidden sm:flex flex-col gap-2 shrink-0">
            {[
              { to: "/student/schedule",    label: "Ҷадвал",   icon: CalendarDays },
              { to: "/student/homework",    label: "Вазифаҳо", icon: BookOpen     },
              { to: "/student/results",     label: "Баҳоҳо",   icon: Star         },
            ].map((item) => (
              <Link key={item.to} to={item.to}
                className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-white/5 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/10 transition-all duration-300 text-white/60 hover:text-white text-sm font-semibold"
              >
                <item.icon className="h-4 w-4 opacity-60" />
                {item.label}
                <ChevronRight className="h-3 w-3 ml-auto opacity-30" />
              </Link>
            ))}
          </div>
        </div>
      </motion.div>

      {/* ═══ 2. STATS ROW ════════════════════════════════ */}
      <motion.div custom={1} variants={FADE_UP} className="nx-bento nx-bento-sm">
        <SmartStatCard
          label="GPA МИЁНА"
          value={d?.gpa || "0.0"}
          icon={TrendingUp}
          tone={gpaNum >= 4.0 ? "green" : gpaNum >= 3.0 ? "blue" : "amber"}
          delta={{ value: "+0.2", direction: "up" }}
        />
        <SmartStatCard
          label="ДАВОМОТ"
          value={`${d?.attRate ?? 100}%`}
          icon={UserCheck}
          tone={(d?.attRate ?? 100) >= 90 ? "green" : (d?.attRate ?? 100) >= 75 ? "amber" : "rose"}
          delta={{ value: "2.4%", direction: "up" }}
        />
        <SmartStatCard
          label="КРЕДИТҲО"
          value={d?.student?.total_credits_earned ?? 0}
          icon={GraduationCap}
          tone="violet"
          delta={{ value: "12 ин сол", direction: "up" }}
        />
        <SmartStatCard
          label="ОГОҲИҲО"
          value={d?.notifications.length ?? 0}
          icon={Bell}
          tone={(d?.notifications.length ?? 0) > 0 ? "rose" : "neutral"}
        />
      </motion.div>

      {/* ═══ 3. SCHEDULE + AI PANEL ══════════════════════ */}
      <div className="grid grid-cols-12 gap-5">

        {/* ── Today's Schedule (7 cols) ─────────────────── */}
        <motion.div custom={2} variants={FADE_UP} className="col-span-12 lg:col-span-7 nx-panel">
          <div className="nx-panel-header">
            <div className="flex items-center gap-3">
              <div className="nx-accent-indigo flex h-8 w-8 items-center justify-center rounded-xl">
                <CalendarDays className="h-4 w-4" />
              </div>
              <span className="nx-panel-title">Ҷадвали Имрӯз</span>
            </div>
            <Link to="/student/schedule" className="flex items-center gap-1 text-[11px] font-bold text-white/30 hover:text-[hsl(var(--nx-indigo))] transition-colors uppercase tracking-widest">
              Ҳама <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="nx-panel-body space-y-3">
            {!d?.todayLessons.length ? (
              <div className="flex flex-col items-center gap-4 py-10 text-center">
                <div className="h-14 w-14 rounded-2xl border border-white/5 bg-white/[0.02] flex items-center justify-center">
                  <CalendarDays className="h-7 w-7 text-white/20" />
                </div>
                <div>
                  <p className="text-sm font-black text-white/30 uppercase tracking-widest">Имрӯз дарс нест</p>
                  <p className="text-xs text-white/20 mt-1">Рӯзи истироҳат</p>
                </div>
              </div>
            ) : (
              d.todayLessons.map((lesson: any, i: number) => (
                <motion.div key={lesson.id} custom={i} variants={FADE_UP} className="nx-lesson group">
                  <div className="nx-lesson-time">
                    <span className="text-[9px] font-black text-white/25 uppercase tracking-widest">Оғоз</span>
                    <span className="text-[15px] font-black text-[hsl(var(--nx-indigo))]">
                      {lesson.slot?.start_time?.slice(0, 5)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-bold text-white/90 truncate leading-snug group-hover:text-white transition-colors">
                      {lesson.subject?.name_tg}
                    </p>
                    <div className="flex items-center gap-3 mt-1.5">
                      {lesson.teacher && (
                        <p className="text-[11px] text-white/35 font-medium">
                          {lesson.teacher.first_name} {lesson.teacher.last_name}
                        </p>
                      )}
                      <span className="text-white/15">·</span>
                      <p className="text-[11px] text-white/25 font-mono">
                        {lesson.slot?.start_time?.slice(0, 5)}–{lesson.slot?.end_time?.slice(0, 5)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowUpRight className="h-4 w-4 text-[hsl(var(--nx-indigo))/0.6]" />
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>

        {/* ── AI Analysis Panel (5 cols) ─────────────────── */}
        <motion.div custom={3} variants={FADE_UP} className="col-span-12 lg:col-span-5 nx-panel">
          <div className="nx-panel-header">
            <div className="flex items-center gap-3">
              <div className="nx-accent-violet flex h-8 w-8 items-center justify-center rounded-xl">
                <Brain className="h-4 w-4" />
              </div>
              <span className="nx-panel-title">AI Таҳлил</span>
            </div>
            <span className="text-[10px] font-black text-[hsl(var(--nx-indigo))] uppercase tracking-widest px-2 py-1 rounded-lg bg-[hsl(var(--nx-indigo))/0.1] border border-[hsl(var(--nx-indigo))/0.2]">
              LIVE
            </span>
          </div>
          <div className="nx-panel-body space-y-5">
            {/* GPA Progress */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-white/40 uppercase tracking-widest">GPA Прогресс</span>
                <span className="text-[11px] font-black text-white/60">{d?.gpa} / 5.0</span>
              </div>
              <div className="nx-progress">
                <motion.div
                  className="nx-progress-bar"
                  initial={{ width: 0 }}
                  animate={{ width: `${(gpaNum / 5) * 100}%` }}
                  transition={{ duration: 1.2, ease: [0.16,1,0.3,1], delay: 0.4 }}
                />
              </div>
            </div>
            {/* Attendance Progress */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-white/40 uppercase tracking-widest">Давомот</span>
                <span className="text-[11px] font-black text-white/60">{d?.attRate ?? 100}%</span>
              </div>
              <div className="nx-progress">
                <motion.div
                  className="nx-progress-bar"
                  style={{ background: "linear-gradient(90deg, hsl(160,84%,42%), hsl(160,84%,55%))" }}
                  initial={{ width: 0 }}
                  animate={{ width: `${d?.attRate ?? 100}%` }}
                  transition={{ duration: 1.2, ease: [0.16,1,0.3,1], delay: 0.55 }}
                />
              </div>
            </div>
            {/* AI Recommendation */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[hsl(var(--nx-indigo))/0.08] to-[hsl(var(--nx-violet))/0.06] border border-[hsl(var(--nx-indigo))/0.15]">
              <div className="flex gap-3">
                <div className="nx-accent-indigo flex h-8 w-8 shrink-0 rounded-xl items-center justify-center">
                  <Sparkles className="h-4 w-4" />
                </div>
                <p className="text-[12px] font-medium text-white/65 leading-relaxed">
                  {gpaNum >= 4.0
                    ? "Шумо дар топи синф ҳастед! Идома диҳед — натиҷаҳои олӣ рост дар пеш аст."
                    : gpaNum >= 3.0
                    ? "Дар фанҳои асосӣ беҳтар кор кунед — GPA шуморо метавон ба 4+ расонд."
                    : "Бо омӯзгорон мулоқот кунед ва вазифаҳои иловагӣ иҷро намоед."}
                </p>
              </div>
            </div>
            {/* Risk alert */}
            {(d?.risks.length ?? 0) > 0 && (
              <div className="p-4 rounded-2xl bg-[hsl(var(--nx-rose))/0.08] border border-[hsl(var(--nx-rose))/0.2]">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-4 w-4 text-[hsl(var(--nx-rose))]" />
                  <p className="text-[12px] font-bold text-[hsl(var(--nx-rose))/0.9]">
                    {d!.risks.length} огоҳии хатар мавҷуд аст
                  </p>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* ═══ 4. HOMEWORK + RESULTS + FINANCE ════════════ */}
      <div className="grid grid-cols-12 gap-5">

        {/* ── Homework ──────────────────────────────────── */}
        <motion.div custom={4} variants={FADE_UP} className="col-span-12 md:col-span-6 xl:col-span-4 nx-panel">
          <div className="nx-panel-header">
            <div className="flex items-center gap-3">
              <div className="nx-accent-amber flex h-8 w-8 items-center justify-center rounded-xl">
                <BookOpen className="h-4 w-4" />
              </div>
              <span className="nx-panel-title">Вазифаҳо</span>
            </div>
            <Link to="/student/homework" className="flex items-center gap-1 text-[11px] font-bold text-white/30 hover:text-[hsl(var(--nx-indigo))] transition-colors uppercase tracking-widest">
              Ҳама <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="nx-panel-body space-y-2">
            {!d?.homework.length ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500/40 mx-auto mb-2" />
                <p className="text-xs font-black text-white/20 uppercase tracking-widest">Вазифа нест</p>
              </div>
            ) : (
              d.homework.map((hw: any) => {
                const due = hw.due_date ? new Date(hw.due_date) : null;
                const isOverdue = due ? due < new Date() : false;
                return (
                  <div key={hw.id} className="flex items-start gap-3 p-3 rounded-xl border border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.04] transition-colors group">
                    <div className={cn(
                      "mt-0.5 h-2 w-2 shrink-0 rounded-full mt-2",
                      isOverdue ? "bg-[hsl(var(--nx-rose))]" : "bg-[hsl(var(--nx-indigo))]"
                    )} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-white/80 truncate leading-snug group-hover:text-white transition-colors">
                        {hw.title}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {hw.subject?.name_tg && (
                          <span className="text-[10px] font-bold text-white/25 truncate">{hw.subject.name_tg}</span>
                        )}
                        {due && (
                          <span className={cn(
                            "text-[10px] font-bold shrink-0 ml-auto",
                            isOverdue ? "text-[hsl(var(--nx-rose))/0.8]" : "text-white/30"
                          )}>
                            {due.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </motion.div>

        {/* ── Recent Results ────────────────────────────── */}
        <motion.div custom={5} variants={FADE_UP} className="col-span-12 md:col-span-6 xl:col-span-4 nx-panel">
          <div className="nx-panel-header">
            <div className="flex items-center gap-3">
              <div className="nx-accent-violet flex h-8 w-8 items-center justify-center rounded-xl">
                <Activity className="h-4 w-4" />
              </div>
              <span className="nx-panel-title">Охирин Баҳоҳо</span>
            </div>
            <Link to="/student/results" className="flex items-center gap-1 text-[11px] font-bold text-white/30 hover:text-[hsl(var(--nx-indigo))] transition-colors uppercase tracking-widest">
              Ҳама <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="nx-panel-body space-y-2">
            {!d?.recentResults.length ? (
              <div className="py-8 text-center">
                <FileSpreadsheet className="h-8 w-8 text-white/10 mx-auto mb-2" />
                <p className="text-xs font-black text-white/20 uppercase tracking-widest">Баҳо нест</p>
              </div>
            ) : (
              d.recentResults.map((r: any, i: number) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-xl border border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.04] transition-colors group">
                  <span className={cn(
                    "shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-xl text-[13px] font-black border",
                    gradeClass(r.numeric_grade)
                  )}>
                    {gradeLetter(r.numeric_grade)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-white/80 truncate group-hover:text-white transition-colors">
                      {r.subject?.name_tg || "Фан"}
                    </p>
                    <p className="text-[11px] text-white/30 mt-0.5 font-mono">
                      {r.numeric_grade ? `${r.numeric_grade} балл` : "—"}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>

        {/* ── Finance / Contract ────────────────────────── */}
        <motion.div custom={6} variants={FADE_UP} className="col-span-12 xl:col-span-4 nx-panel">
          <div className="nx-panel-header">
            <div className="flex items-center gap-3">
              <div className="nx-accent-emerald flex h-8 w-8 items-center justify-center rounded-xl">
                <CreditCard className="h-4 w-4" />
              </div>
              <span className="nx-panel-title">Молия</span>
            </div>
            <Link to="/student/contracts" className="flex items-center gap-1 text-[11px] font-bold text-white/30 hover:text-[hsl(var(--nx-indigo))] transition-colors uppercase tracking-widest">
              Ҷузъиёт <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="nx-panel-body space-y-5">
            {!d?.contract ? (
              <div className="py-8 text-center">
                <Shield className="h-8 w-8 text-white/10 mx-auto mb-2" />
                <p className="text-xs font-black text-white/20 uppercase tracking-widest">Шартнома нест</p>
              </div>
            ) : (
              <>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-black text-white/30 uppercase tracking-widest mb-1">Пардохт шуд</p>
                    <p className="text-2xl font-black text-emerald-400 leading-none">
                      {(d.contract.paid_amount || 0).toLocaleString()}
                      <span className="text-sm ml-1 opacity-60">TJS</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black text-white/30 uppercase tracking-widest mb-1">Қарз</p>
                    <p className="text-lg font-black text-[hsl(var(--nx-rose))] leading-none">
                      {(d.contract.balance_amount || 0).toLocaleString()}
                      <span className="text-xs ml-1 opacity-60">TJS</span>
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                    <span className="text-white/30">Иҷро</span>
                    <span className="text-emerald-400">{paidPct}%</span>
                  </div>
                  <div className="nx-progress">
                    <motion.div
                      className="nx-progress-bar"
                      style={{ background: "linear-gradient(90deg, hsl(160,84%,42%), hsl(160,84%,55%))" }}
                      initial={{ width: 0 }}
                      animate={{ width: `${paidPct}%` }}
                      transition={{ duration: 1.4, ease: [0.16,1,0.3,1], delay: 0.6 }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                  <span className="text-[11px] font-bold text-white/40">Умумӣ</span>
                  <span className="text-[13px] font-black text-white/60">
                    {(d.contract.amount || 0).toLocaleString()} TJS
                  </span>
                </div>
              </>
            )}
          </div>
        </motion.div>
      </div>

      {/* ═══ 5. QUICK ACTIONS ════════════════════════════ */}
      <motion.div custom={7} variants={FADE_UP}>
        <div className="nx-divider mb-5">ЗУДИ ГУЗАРИШ</div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {[
            { to: "/student/schedule",    icon: CalendarDays, label: "Ҷадвал",    color: "var(--nx-indigo)" },
            { to: "/student/journal",     icon: ScrollText,   label: "Журнал",    color: "var(--nx-cyan)"   },
            { to: "/student/exams",       icon: Target,       label: "Имтиҳонҳо", color: "var(--nx-rose)"   },
            { to: "/student/library",     icon: BookMarked,   label: "Китобхона", color: "var(--nx-violet)" },
            { to: "/student/forum",       icon: MessageSquare,label: "Форум",     color: "38,96%,54%"       },
            { to: "/student/profile",     icon: UserCheck,    label: "Профил",    color: "var(--nx-gold)"   },
          ].map((item) => (
            <Link key={item.to} to={item.to} className="nx-quick-action">
              <div
                className="nx-quick-action-icon"
                style={{ background: `hsla(${item.color.startsWith("var") ? `var(${item.color})` : item.color}, 0.15)` }}
              >
                <item.icon
                  className="h-5 w-5"
                  style={{ color: `hsl(${item.color.startsWith("var") ? `var(${item.color})` : item.color})` }}
                />
              </div>
              <span className="text-[11px] font-black text-white/50 uppercase tracking-widest group-hover:text-white/80 transition-colors">
                {item.label}
              </span>
            </Link>
          ))}
        </div>
      </motion.div>

    </motion.div>
  );
}
