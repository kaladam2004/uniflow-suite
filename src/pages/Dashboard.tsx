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
} from "lucide-react";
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

  const isStudent = primaryRole === "student";

  const { data: studentData } = useQuery({
    queryKey: ["dashboard-student-data", profile?.id],
    queryFn: async () => {
      if (!isStudent) return null;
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
      ] = await Promise.all([
        supabase.from("attendance").select("status").eq("student_id", student.id),
        supabase.from("student_contracts").select("balance_amount, paid_amount, amount").eq("student_id", student.id).maybeSingle(),
        supabase.from("homework_assignments").select("id").eq("group_id", student.group_id).eq("status", "published"),
        supabase.from("schedule_lessons").select("id, weekday, slot:time_slots(start_time, end_time), subject:subjects(name_tg)").eq("group_id", student.group_id),
        supabase.from("notifications").select("*").eq("user_id", profile?.id).eq("status", "unread").order("created_at", { ascending: false }).limit(5),
        supabase.from("final_results").select("numeric_grade").eq("student_id", student.id),
      ]);

      const totalLessons = attendance?.length || 0;
      const presentCount = attendance?.filter((a) => a.status === "present").length || 0;
      const attPct = totalLessons > 0 ? Math.round((presentCount / totalLessons) * 100) : 100;

      const validGrades = results?.filter((r) => r.numeric_grade != null) || [];
      const gpa =
        validGrades.length > 0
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
        hwCount: homework?.length || 0,
        todayLessons,
        notifications: notifs || [],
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
    return (
      <div className="space-y-6 pb-10">

        {/* Hero */}
        <SmartHero
          eyebrow="Донишгоҳи давлатии ҳуқуқ, бизнес ва сиёсати Тоҷикистон"
          title={`Салом, ${profile?.first_name || "Донишҷӯ"}!`}
          subtitle={`Гурӯҳи ${studentData.student.group?.name} · Курси ${studentData.student.course}`}
          actions={
            <>
              <Button
                asChild
                size="lg"
                className="rounded-full bg-white text-[hsl(var(--sm-sidebar))] hover:bg-white/90 border-0 shadow-md"
              >
                <Link to="/student/profile">
                  <Users className="h-4 w-4" />
                  Профили ман
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20 backdrop-blur-md"
              >
                <Link to="/student/notifications">
                  <Bell className="h-4 w-4" />
                  Огоҳиҳо
                </Link>
              </Button>
            </>
          }
        />

        {/* 8-block grid */}
        <EightBlockGrid>

          {/* GPA */}
          <SmartCard title="GPA" description="Нишондиҳандаи миёна" icon={TrendingUp} tone="violet">
            <div className="flex items-end justify-between mt-1">
              <span className="text-4xl font-black text-violet-600">{studentData.gpa}</span>
              <Badge variant="outline" className="bg-violet-50 border-violet-200 text-violet-700 text-[10px]">Аъло</Badge>
            </div>
          </SmartCard>

          {/* Attendance */}
          <SmartCard title="Иштирок" description="Давомот дар дарсҳо" icon={CheckCircle2} tone="green">
            <div className="mt-1 flex flex-col gap-3">
              <div className="flex items-end justify-between">
                <span className="text-4xl font-black text-emerald-600">{studentData.attendance}%</span>
                <span className="text-xs font-bold text-emerald-700">Муқаррарӣ</span>
              </div>
              <Progress value={studentData.attendance} className="h-1.5 bg-emerald-100" />
            </div>
          </SmartCard>

          {/* Contract */}
          <SmartCard title="Шартнома" description="Бақияи қарз" icon={CreditCard} tone="rose">
            <div className="mt-1 flex items-end justify-between">
              <span className="text-3xl font-black text-rose-600">
                {studentData.balance} <small className="text-sm font-semibold">TJS</small>
              </span>
              <Link
                to="/student/contracts"
                className="text-xs font-bold text-rose-700 flex items-center hover:underline"
              >
                Пардохт <ChevronRight className="h-3 w-3 ml-0.5" />
              </Link>
            </div>
          </SmartCard>

          {/* Homework */}
          <SmartCard title="Вазифаҳо" description="Вазифаҳои фаъол" icon={BookOpen} tone="amber">
            <div className="mt-1 flex items-end justify-between">
              <span className="text-4xl font-black text-amber-600">{studentData.hwCount}</span>
              <Link
                to="/student/homework"
                className="text-xs font-bold text-amber-700 flex items-center hover:underline"
              >
                Ҳамааш <ChevronRight className="h-3 w-3 ml-0.5" />
              </Link>
            </div>
          </SmartCard>

          {/* Today's schedule — spans 2 cols */}
          <SmartCard
            title="Ҷадвали имрӯз"
            glass
            className="lg:col-span-2"
            actions={
              <Button variant="ghost" size="sm" asChild className="text-xs font-semibold">
                <Link to="/student/schedule">Ҳамааш <ArrowUpRight className="h-3 w-3 ml-1" /></Link>
              </Button>
            }
          >
            {studentData.todayLessons.length === 0 ? (
              <div className="py-8 text-center text-[hsl(var(--sm-text-muted))] italic text-sm">
                Имрӯз дарс нест. Истироҳат кунед!
              </div>
            ) : (
              <div className="space-y-2">
                {studentData.todayLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center gap-4 rounded-lg border border-[hsl(var(--sm-border))] p-3 hover:bg-[hsl(var(--sm-surface-2))] transition-colors"
                  >
                    <div className="flex h-10 w-16 items-center justify-center rounded-lg bg-[hsl(var(--sm-surface-2))] text-sm font-bold text-[hsl(var(--sm-text))]">
                      {lesson.slot?.start_time?.slice(0, 5)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-sm text-[hsl(var(--sm-text))]">
                        {lesson.subject?.name_tg}
                      </p>
                      <p className="text-xs text-[hsl(var(--sm-text-muted))]">
                        {lesson.slot?.start_time?.slice(0, 5)} – {lesson.slot?.end_time?.slice(0, 5)}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] shrink-0">Дарсӣ</Badge>
                  </div>
                ))}
              </div>
            )}
          </SmartCard>

          {/* Quick actions */}
          <SmartCard title="Амалҳои зуд" tone="blue">
            <div className="flex flex-col gap-2">
              <Button asChild variant="outline" className="justify-start h-11 bg-white hover:bg-blue-50 border-blue-100 text-blue-700 font-semibold rounded-xl">
                <Link to="/student/homework"><BookOpen className="h-4 w-4" /> Вазифаҳои хонагӣ</Link>
              </Button>
              <Button asChild variant="outline" className="justify-start h-11 bg-white hover:bg-blue-50 border-blue-100 text-blue-700 font-semibold rounded-xl">
                <Link to="/student/contracts"><CreditCard className="h-4 w-4" /> Пардохти таҳсил</Link>
              </Button>
              <Button asChild variant="outline" className="justify-start h-11 bg-white hover:bg-blue-50 border-blue-100 text-blue-700 font-semibold rounded-xl">
                <Link to="/student/courses"><BookOpen className="h-4 w-4" /> Курсҳои ман</Link>
              </Button>
            </div>
          </SmartCard>

          {/* Notifications */}
          <SmartCard
            title="Огоҳиҳо"
            actions={
              <Button variant="ghost" size="sm" asChild className="text-xs">
                <Link to="/student/notifications">Ҳамааш</Link>
              </Button>
            }
          >
            <div className="space-y-2">
              {studentData.notifications.length === 0 ? (
                <p className="py-4 text-center text-xs text-[hsl(var(--sm-text-muted))]">Огоҳии нав нест</p>
              ) : (
                studentData.notifications.map((n) => (
                  <div key={n.id} className="flex gap-3 rounded-lg p-2 text-xs hover:bg-[hsl(var(--sm-surface-2))] transition-colors">
                    <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[hsl(var(--sm-blue))]" />
                    <div className="space-y-0.5">
                      <p className="font-semibold leading-none line-clamp-1">{n.title}</p>
                      <p className="text-[10px] text-[hsl(var(--sm-text-muted))] line-clamp-1">{n.body}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </SmartCard>

          {/* AI analysis */}
          <SmartCard
            title="AI Таҳлил"
            description="Сатҳи дониш"
            icon={Sparkles}
            tone="violet"
          >
            <div className="space-y-4 mt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[hsl(var(--sm-text-muted))]">Пуррагии курс</span>
                <span className="font-bold text-violet-600">65%</span>
              </div>
              <Progress value={65} className="h-1.5 bg-violet-100" />
              <p className="text-[10px] text-[hsl(var(--sm-text-muted))] leading-relaxed">
                Шумо дар фанни <b>Математика</b> пешрафти хуб доред. Барои баланд бардоштани GPA ба вазифаҳои фанни <b>Физика</b> диққат диҳед.
              </p>
            </div>
          </SmartCard>

        </EightBlockGrid>
      </div>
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
