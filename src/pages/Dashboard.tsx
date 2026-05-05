import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import {
  Users,
  GraduationCap,
  Building2,
  TrendingUp,
  ShieldOff,
  Sparkles,
  BookOpen,
  CalendarDays,
  CreditCard,
  ChevronRight,
  CheckCircle2,
  Bell,
  AlertCircle,
  ArrowUpRight,
  Clock,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { InsightWidgets } from "@/components/dashboard/InsightWidgets";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { SmartCard } from "@/components/smart/SmartCard";
import { SmartHero } from "@/components/smart/SmartHero";
import { PremiumRoleDashboard } from "@/components/premium/PremiumRoleDashboard";

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profile, primaryRole, roles, signOut } = useAuth();

  useEffect(() => {
    if (primaryRole) {
      const redirectMap: Record<string, string> = {
        super_admin: "/super-admin",
        rector: "/rector",
        dean: "/dean",
        vice_dean: "/vice-dean",
        teacher: "/teacher",
        head_of_department: "/head-of-department",
        curator: "/curator",
        student: "/student",
        parent: "/parent",
        registrar: "/registrar",
        librarian: "/librarian",
        dormitory_manager: "/dormitory-manager",
        exam_manager: "/exam-manager",
        test_center_admin: "/test-center",
        academic_council: "/academic-council",
      };
      const redirectPath = redirectMap[primaryRole];
      if (redirectPath) navigate(redirectPath, { replace: true });
    }
  }, [primaryRole, navigate]);

  /* ── Student Data ───────────────────────────────────────── */
  const isStudent = primaryRole === "student";

  const { data: studentData } = useQuery({
    queryKey: ["dashboard-student-data", profile?.id],
    queryFn: async () => {
      if (!isStudent || !profile?.id) return null;
      const { data: student } = await supabase
        .from("students")
        .select("*, group:groups(id, name)")
        .eq("user_id", profile?.id)
        .maybeSingle();

      if (!student) return null;

      const [
        { data: attendance },
        { data: contract },
        { data: homework },
        { data: schedule },
        { data: notifs },
        { data: results },
        { data: riskAlerts },
      ] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", student.id),
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id").eq("group_id", student.group_id).eq("status", "published"),
        supabase.from("schedule_lessons").select("id, weekday, slot:time_slots(start_time, end_time), subject:subjects(name_tg)").eq("group_id", student.group_id),
        supabase.from("notifications").select("*").eq("user_id", profile?.id).eq("status", "unread").order("created_at", { ascending: false }).limit(5),
        supabase.from("final_results").select("numeric_grade").eq("student_id", student.id),
        supabase.from("risk_alerts").select("*").eq("student_id", student.id).eq("is_resolved", false),
      ]);

      const totalLessons = attendance?.length || 0;
      const presentCount = attendance?.filter((a) => a.status === "present").length || 0;
      const attPct = totalLessons > 0 ? Math.round((presentCount / totalLessons) * 100) : 100;

      const validGrades = results?.filter((r) => r.numeric_grade != null) || [];
      const gpa = validGrades.length > 0
          ? (validGrades.reduce((acc, r) => acc + (r.numeric_grade || 0), 0) / validGrades.length).toFixed(2)
          : "0.00";

      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const today = weekdays[new Date().getDay()];
      const todayLessons = schedule?.filter((s) => s.weekday === today) || [];

      return {
        student,
        gpa,
        attendance: attPct,
        balance: contract?.balance_amount || 0,
        paid: contract?.paid_amount || 0,
        total: contract?.amount || 0,
        hwCount: homework?.length || 0,
        todayLessons,
        notifications: notifs || [],
        riskAlerts: riskAlerts || [],
      };
    },
    enabled: !!profile?.id && isStudent,
  });

  const { data: adminStats } = useQuery({
    queryKey: ["dashboard-admin-stats"],
    queryFn: async () => {
      if (isStudent) return null;
      const [
        { count: facCount },
        { count: depCount },
        { count: riskCount },
        { data: financeData },
      ] = await Promise.all([
        supabase.from("faculties").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("departments").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("risk_alerts").select("*", { count: "exact", head: true }).eq("is_resolved", false),
        supabase.from("student_contracts").select("balance_amount").is("deleted_at", null),
      ]);
      return {
        faculties: facCount ?? 0,
        departments: depCount ?? 0,
        studentsAtRisk: riskCount ?? 0,
        totalDebt: financeData?.reduce((acc, c) => acc + (Number(c.balance_amount) || 0), 0) ?? 0,
      };
    },
    enabled: !!primaryRole && !isStudent,
  });

  const fullName = [profile?.last_name, profile?.first_name].filter(Boolean).join(" ") || profile?.email;

  const handleBackToLogin = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  if (roles.length === 0) {
    return (
      <div className="max-w-2xl mx-auto mt-12">
        <Card className="border-warning/40">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-warning/15 text-warning flex items-center justify-center">
                <ShieldOff className="h-5 w-5" />
              </div>
              <CardTitle>{t("dashboard.noRoleTitle")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t("dashboard.noRoleDescription")}</p>
          </CardContent>
          <CardFooter>
            <Button variant="outline" onClick={handleBackToLogin}>
              {t("dashboard.backToLogin")}
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  /* ── Student UI ─────────────────────────────────────────── */
  if (isStudent && studentData) {
    const stats = [
      { 
        icon: <TrendingUp className="h-5 w-5" />, 
        label: "GPA", 
        value: studentData.gpa, 
        tone: "violet" as const,
        description: "Нишондиҳандаи миёна"
      },
      { 
        icon: <CheckCircle2 className="h-5 w-5" />, 
        label: "Давомот", 
        value: `${studentData.attendance}%`, 
        tone: "success" as const,
        description: "Иштирок дар дарсҳо"
      },
      { 
        icon: <BookOpen className="h-5 w-5" />, 
        label: "Вазифаҳо", 
        value: studentData.hwCount, 
        tone: "warning" as const,
        description: "Вазифаҳои фаъол"
      },
      { 
        icon: <CreditCard className="h-5 w-5" />, 
        label: "Бақия", 
        value: `${studentData.balance} TJS`, 
        tone: "rose" as const,
        description: "Қарзи шартнома"
      },
    ];

    return (
      <PremiumRoleDashboard
        eyebrow="Portal-и Насли Нав"
        title={`Салом, ${profile?.first_name || "Донишҷӯ"}!`}
        subtitle={`Гурӯҳи ${studentData.student.group?.name} · Курси ${studentData.student.course}`}
        stats={stats}
        sections={[
          {
            id: "schedule",
            title: "Ҷадвали имрӯз",
            description: "Дарсҳои дарпешистода",
            icon: <CalendarDays className="h-5 w-5" />,
            span: 2,
            children: (
              <div className="grid sm:grid-cols-2 gap-5">
                {studentData.todayLessons.length === 0 ? (
                  <div className="col-span-2 py-16 text-center bg-[hsl(var(--ng-indigo)/0.03)] rounded-[32px] border border-dashed border-[hsl(var(--ng-indigo)/0.2)] flex flex-col items-center gap-4 group hover:bg-[hsl(var(--ng-indigo)/0.05)] transition-all duration-500">
                    <div className="h-16 w-16 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                      <CalendarDays className="h-8 w-8 text-[hsl(var(--ng-indigo)/0.4)]" />
                    </div>
                    <p className="text-sm font-black text-muted-foreground italic tracking-tight">Имрӯз дарс нест. Истироҳат кунед!</p>
                  </div>
                ) : (
                  studentData.todayLessons.map((lesson: any) => (
                    <div
                      key={lesson.id}
                      className="group relative flex items-center gap-5 rounded-[28px] border border-transparent bg-[hsl(var(--ng-indigo)/0.03)] p-5 hover:bg-white dark:hover:bg-slate-900 hover:border-[hsl(var(--ng-indigo)/0.2)] hover:shadow-2xl hover:shadow-[hsl(var(--ng-indigo)/0.1)] transition-all duration-500"
                    >
                      <div className="relative flex h-16 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-white dark:bg-slate-800 shadow-sm group-hover:shadow-lg transition-all duration-500 overflow-hidden border border-border/50">
                        <div className="absolute top-0 inset-x-0 h-1 bg-[hsl(var(--ng-indigo))]" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">Оғоз</span>
                        <span className="text-lg font-black text-[hsl(var(--ng-indigo))]">{lesson.slot?.start_time?.slice(0, 5)}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-black text-base text-foreground group-hover:text-[hsl(var(--ng-indigo))] transition-colors tracking-tight">
                          {lesson.subject?.name_tg}
                        </p>
                        <p className="text-[11px] font-bold text-muted-foreground mt-1 flex items-center gap-2">
                          <Clock className="h-3 w-3" />
                          {lesson.slot?.start_time?.slice(0, 5)} – {lesson.slot?.end_time?.slice(0, 5)}
                        </p>
                      </div>
                      <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <ArrowUpRight className="h-4 w-4 text-[hsl(var(--ng-indigo))]" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )
          },
          {
            id: "ai-analysis",
            title: "AI Analysis",
            description: "Сатҳи дониш ва тавсияҳо",
            icon: <Sparkles className="h-5 w-5" />,
            children: (
              <div className="space-y-8">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">Пуррагии курс</span>
                    <div className="px-3 py-1 rounded-full bg-[hsl(var(--ng-violet)/0.1)] text-[hsl(var(--ng-violet))] border border-[hsl(var(--ng-violet)/0.2)] text-[10px] font-black">65%</div>
                  </div>
                  <div className="relative h-2.5 w-full bg-[hsl(var(--ng-violet)/0.05)] rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: "65%" }}
                      transition={{ duration: 1.5, ease: "circOut" }}
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-[hsl(var(--ng-indigo))] to-[hsl(var(--ng-violet))] rounded-full" 
                    />
                  </div>
                </div>
                <div className="relative p-6 rounded-[32px] bg-gradient-to-br from-[hsl(var(--ng-violet)/0.05)] to-transparent border border-[hsl(var(--ng-violet)/0.1)] group overflow-hidden">
                  <div className="absolute -right-4 -top-4 h-24 w-24 bg-[hsl(var(--ng-violet)/0.05)] blur-3xl group-hover:bg-[hsl(var(--ng-violet)/0.1)] transition-colors duration-500" />
                  <div className="flex gap-4 relative z-10">
                    <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-slate-800 shadow-xl flex items-center justify-center">
                      <Sparkles className="h-5 w-5 text-[hsl(var(--ng-violet))]" />
                    </div>
                    <p className="text-[12px] font-medium text-foreground/80 leading-relaxed tracking-tight">
                      Шумо дар фанни <b className="text-[hsl(var(--ng-violet))]">Математика</b> пешрафти хуб доред. Барои баланд бардоштани GPA ба вазифаҳои фанни <b className="text-[hsl(var(--ng-rose))]">Физика</b> диққат диҳед.
                    </p>
                  </div>
                </div>
              </div>
            )
          },
          {
            id: "finance",
            title: "Молия",
            description: "Тафсилоти шартнома",
            icon: <CreditCard className="h-5 w-5" />,
            children: (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Пардохт шуд</p>
                    <p className="text-xl font-black text-emerald-500">{(studentData.paid || 0).toLocaleString()} <span className="text-sm">TJS</span></p>
                  </div>
                  <div className="h-12 w-12 rounded-2xl bg-emerald-500/5 flex items-center justify-center border border-emerald-500/10">
                    <TrendingUp className="h-6 w-6 text-emerald-500" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                    <span className="text-muted-foreground">Прогресс</span>
                    <span className="text-emerald-500">{studentData.total > 0 ? Math.round((studentData.paid / studentData.total) * 100) : 0}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-emerald-500/10 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${studentData.total > 0 ? (studentData.paid / studentData.total) * 100 : 0}%` }} />
                  </div>
                </div>
                <div className="pt-4 border-t border-border/50 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-muted-foreground">Қарз:</span>
                  <span className="text-base font-black text-[hsl(var(--ng-rose))]">{studentData.balance.toLocaleString()} TJS</span>
                </div>
              </div>
            )
          },
          {
            id: "risks",
            title: "Огоҳиҳо",
            description: "Масъалаҳои муҳим",
            icon: <AlertCircle className="h-5 w-5" />,
            children: (
              <div className="space-y-4">
                {studentData.riskAlerts.length === 0 ? (
                  <div className="py-10 text-center flex flex-col items-center gap-4 bg-emerald-500/5 rounded-[32px] border border-emerald-500/10">
                    <div className="h-12 w-12 rounded-full bg-emerald-500/10 flex items-center justify-center">
                      <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                    </div>
                    <p className="text-[11px] font-black text-emerald-600 uppercase tracking-[0.2em]">Система бехатар аст</p>
                  </div>
                ) : (
                  studentData.riskAlerts.map((risk: any) => (
                    <div key={risk.id} className="group p-5 rounded-[28px] bg-[hsl(var(--ng-rose)/0.03)] border border-[hsl(var(--ng-rose)/0.1)] hover:bg-white dark:hover:bg-slate-900 hover:border-[hsl(var(--ng-rose)/0.3)] transition-all duration-500 flex items-start gap-4">
                      <div className="h-10 w-10 shrink-0 rounded-xl bg-[hsl(var(--ng-rose)/0.1)] flex items-center justify-center text-[hsl(var(--ng-rose))] group-hover:scale-110 transition-transform">
                        <AlertCircle className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-black text-foreground group-hover:text-[hsl(var(--ng-rose))] transition-colors leading-tight">{risk.alert_type}</p>
                        <p className="text-[11px] font-medium text-muted-foreground opacity-80">{risk.description}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )
          },
          {
            id: "quick-actions",
            title: "Quick Access",
            description: "Амалҳои зуд",
            span: 2,
            children: (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { to: "/student/homework", label: "Вазифаҳо", icon: BookOpen, color: "hsl(var(--ng-indigo))" },
                  { to: "/student/journal", label: "Журнал", icon: CheckCircle2, color: "emerald-500" },
                  { to: "/student/contracts", label: "Шартнома", icon: CreditCard, color: "hsl(var(--ng-rose))" },
                  { to: "/student/courses", label: "Курсҳо", icon: Sparkles, color: "hsl(var(--ng-violet))" },
                ].map((item, i) => (
                  <Button 
                    key={i} 
                    asChild 
                    variant="ghost" 
                    className="h-28 flex-col gap-3 rounded-[32px] bg-muted/20 border border-transparent hover:bg-white dark:hover:bg-slate-900 hover:border-border hover:shadow-xl transition-all duration-500 group"
                  >
                    <Link to={item.to}>
                      <div className={cn("h-12 w-12 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:scale-110 group-hover:-rotate-6", i % 2 === 0 ? "bg-[hsl(var(--ng-indigo)/0.1)] text-[hsl(var(--ng-indigo))]" : "bg-emerald-500/10 text-emerald-500")}>
                        <item.icon className="h-6 w-6" />
                      </div>
                      <span className="font-black text-[11px] uppercase tracking-[0.2em] opacity-60 group-hover:opacity-100">{item.label}</span>
                    </Link>
                  </Button>
                ))}
              </div>
            )
          }
        ]}
      />
    );
  }

  /* ── Admin/staff fallback (Premium) ─────────────────────── */
  const premiumStats = adminStats
    ? [
        { icon: <Building2 className="h-5 w-5" />, label: t("nav.faculties"),    value: adminStats.faculties,       tone: "info"    as const },
        { icon: <GraduationCap className="h-5 w-5" />, label: t("nav.departments"), value: adminStats.departments,     tone: "success" as const },
        { icon: <AlertCircle className="h-5 w-5" />, label: "Донишҷӯён дар хатар", value: adminStats.studentsAtRisk,   tone: "rose"    as const },
        { icon: <TrendingUp className="h-5 w-5" />, label: "Қарзи умумӣ (TJS)",  value: adminStats.totalDebt.toLocaleString(), tone: "warning" as const },
      ]
    : [];

  return (
    <PremiumRoleDashboard
      eyebrow="Smart UMS"
      title={`${t("dashboard.welcome")}, ${fullName}`}
      subtitle={primaryRole ? `${t(`roles.${primaryRole}`)} · Система дар ҳолати муқаррарӣ` : undefined}
      stats={premiumStats}
      sections={[
        {
          id: "insights",
          title: "Таҳлили зеҳнӣ",
          description: "Шохисҳои асосии система",
          icon: <Sparkles className="h-4 w-4" />,
          span: 2,
          children: <InsightWidgets />,
        },
        {
          id: "roles",
          title: t("nav.roles"),
          description: "Масъулиятҳои ҷории шумо",
          children: (
            <div className="flex flex-wrap gap-2">
              {roles.map((r) => (
                <Badge key={r.id} variant="secondary" className="text-xs">
                  {t(`roles.${r.role}`)}
                </Badge>
              ))}
            </div>
          ),
        },
        {
          id: "system",
          title: "Ҳолати система",
          children: (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Сервер</span>
                <Badge className="bg-emerald-500 hover:bg-emerald-600 border-0 text-xs">ONLINE</Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Базаи маълумот</span>
                <Badge className="bg-emerald-500 hover:bg-emerald-600 border-0 text-xs">STABLE</Badge>
              </div>
            </div>
          ),
        },
      ]}
    />
  );
}
