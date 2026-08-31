import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";
import {
  Activity, Calendar, GanttChartSquare, Users, Building2, ShieldAlert,
  ClipboardCheck, RotateCcw, Archive, ArrowUpRight, ChevronRight, Clock,
  AlertTriangle, CheckCircle2, UserX,
} from "lucide-react";

// Copied verbatim from ExamSessionsPage.tsx for visual consistency.
const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_TONES: Record<string, string> = {
  regular: "violet",
  retake1: "info",
  retake2: "warn",
  commission: "rose",
};

// Real exam_status enum values only — draft/scheduled/active/completed/archived.
const STATUS_LABELS: Record<string, string> = {
  draft: "Лоиҳа",
  scheduled: "Банақша гирифташуда",
  active: "Ҷараён дорад",
  completed: "Тамомшуда",
  archived: "Бойгонӣ",
};

const STATUS_TONES: Record<string, string> = {
  draft: "neutral",
  scheduled: "info",
  active: "warn",
  completed: "success",
  archived: "neutral",
};

const TONE_STYLES: Record<string, { color: string; bg: string }> = {
  info: { color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  success: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  warn: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  rose: { color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  violet: { color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
  neutral: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

const tone = (t: string) => TONE_STYLES[t] ?? TONE_STYLES.neutral;

const displayTitle = (e: any) => `${e.subject?.name_tg ?? "—"} — ${e.group?.name ?? "—"}`;

export default function ExamManagerDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["exam-manager-dashboard"],
    queryFn: async () => {
      const todayStr = new Date().toISOString().split("T")[0];
      const weekEndDate = new Date();
      weekEndDate.setDate(weekEndDate.getDate() + 7);
      const weekEndStr = weekEndDate.toISOString().split("T")[0];

      const [
        { data: upcoming, error: upcomingErr },
        { count: activeCount },
        { data: staffingExams, error: staffingErr },
        { count: pendingClassroomCount },
        { count: nbAlertCount },
      ] = await Promise.all([
        // Same select shape as ExamSessionsPage.tsx, scoped to today .. +7 days.
        supabase
          .from("exams")
          .select(
            "id, semester_id, subject_id, group_id, examiner_id, classroom_id, exam_date, duration_minutes, session, status, is_published, notes, group:groups(name), subject:subjects(name_tg, code), classroom:classrooms(building, number)"
          )
          .gte("exam_date", todayStr)
          .lt("exam_date", weekEndStr)
          .neq("status", "archived")
          .order("exam_date", { ascending: true }),
        supabase.from("exams").select("id", { count: "exact", head: true }).eq("status", "active"),
        // Same staffing-gap candidate set as ExamProctorsPage.tsx: upcoming, scheduled/active exams.
        supabase
          .from("exams")
          .select("id, exam_date, status")
          .gte("exam_date", todayStr)
          .in("status", ["scheduled", "active"]),
        // Same signal as ExamRetakesPage.tsx's "Ниёз ба таъини толор" stat.
        supabase.from("exams").select("id", { count: "exact", head: true }).eq("session", "retake1").is("classroom_id", null),
        supabase.from("nb_records").select("id", { count: "exact", head: true }).eq("is_nb", true),
      ]);
      if (upcomingErr) throw upcomingErr;
      if (staffingErr) throw staffingErr;

      const upcomingExams = upcoming ?? [];
      const staffing = staffingExams ?? [];

      // exam_proctors has no declared FK to profiles/exams-embedding here — a
      // plain id-scoped fetch, same two-step pattern used across this module.
      const idsNeedingProctorCheck = [...new Set([...upcomingExams.map((e: any) => e.id), ...staffing.map((e: any) => e.id)])];
      let proctorRows: any[] = [];
      if (idsNeedingProctorCheck.length) {
        const { data, error } = await supabase.from("exam_proctors").select("exam_id").in("exam_id", idsNeedingProctorCheck);
        if (error) throw error;
        proctorRows = data ?? [];
      }
      const staffedIds = new Set(proctorRows.map((r: any) => r.exam_id));

      const unassignedProctorCount = staffing.filter((e: any) => !staffedIds.has(e.id)).length;
      const todayExams = upcomingExams.filter((e: any) => e.exam_date.slice(0, 10) === todayStr);

      const alerts = upcomingExams
        .map((e: any) => {
          const missingClassroom = !e.classroom_id;
          const missingProctor = ["scheduled", "active"].includes(e.status) && !staffedIds.has(e.id);
          return { ...e, missingClassroom, missingProctor };
        })
        .filter((e: any) => e.missingClassroom || e.missingProctor);

      return {
        upcomingExams,
        todayCount: todayExams.length,
        todayMissingClassroom: todayExams.filter((e: any) => !e.classroom_id).length,
        weekCount: upcomingExams.length,
        activeCount: activeCount ?? 0,
        unassignedProctorCount,
        pendingClassroomCount: pendingClassroomCount ?? 0,
        nbAlertCount: nbAlertCount ?? 0,
        alerts,
      };
    },
  });

  const statCards = [
    { label: "Имрӯз", value: stats?.todayCount ?? 0, icon: Calendar, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Ин ҳафта", value: stats?.weekCount ?? 0, icon: GanttChartSquare, color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
    { label: "Бе назоратчӣ", value: stats?.unassignedProctorCount ?? 0, icon: UserX, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
    { label: "Ниёз ба толор", value: stats?.pendingClassroomCount ?? 0, icon: Building2, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
    { label: "Донишҷӯёни НБ", value: stats?.nbAlertCount ?? 0, icon: ShieldAlert, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.12)" },
  ];

  const quickLinks = [
    { title: "Сесияҳои имтиҳон", desc: "Ҷадвал ва идоракунии ҳамаи имтиҳонҳо", path: "/exam-manager/sessions", icon: GanttChartSquare },
    { title: "Ҷадвали умумӣ", desc: "Нақшаи имтиҳонот аз рӯи вақт", path: "/exam-manager/schedule", icon: Calendar },
    { title: "Роҳёбӣ (НБ)", desc: "Донишҷӯёни манъшуда ба имтиҳон", path: "/exam-manager/eligibility", icon: ClipboardCheck },
    { title: "Имтиҳонҳои такрорӣ", desc: "Такрорӣ-1/2 ва комиссия", path: "/exam-manager/retakes", icon: RotateCcw },
    { title: "Назоратчиён", desc: "Таъини ҳайати комиссия", path: "/exam-manager/proctors", icon: Users },
    { title: "Бойгонӣ", desc: "Имтиҳонҳои бойгонишуда", path: "/exam-manager/archive", icon: Archive },
  ];

  const alertLink = (e: any): { path: string; text: string; icon: typeof Building2 } => {
    if (e.session === "retake1" && e.missingClassroom) {
      return { path: "/exam-manager/retakes", text: "Толор таъин нашуд (такрорӣ-1)", icon: Building2 };
    }
    if (e.missingProctor) {
      return { path: "/exam-manager/proctors", text: "Назоратчӣ таъин нашудааст", icon: Users };
    }
    return { path: `/exam-manager/sessions/${e.id}`, text: "Толор таъин нашуд", icon: Building2 };
  };

  const quickInsights: QuickInsight[] = useMemo(() => {
    const list: QuickInsight[] = [];
    if (!stats) return list;
    if (stats.todayCount > 0) {
      list.push({
        text: stats.todayMissingClassroom > 0
          ? `${stats.todayCount} сессия имрӯз баргузор мешавад, аз онҳо ${stats.todayMissingClassroom} толор надоранд`
          : `${stats.todayCount} сессия имрӯз баргузор мешавад`,
        tone: stats.todayMissingClassroom > 0 ? "warning" : "neutral",
      });
    }
    if (stats.unassignedProctorCount > 0) {
      list.push({ text: `${stats.unassignedProctorCount} имтиҳони наздик бе назоратчии таъиншуда мондааст`, tone: stats.unassignedProctorCount > 3 ? "critical" : "warning" });
    }
    if (stats.pendingClassroomCount > 0) {
      list.push({ text: `${stats.pendingClassroomCount} имтиҳони такрорӣ (Такрорӣ-1) ба толор ниёз дорад`, tone: "warning" });
    }
    if (stats.nbAlertCount > 0) {
      list.push({ text: `${stats.nbAlertCount} донишҷӯ дар рӯйхати НБ (манъи роҳёбӣ ба имтиҳон) қарор дорад`, tone: stats.nbAlertCount > 10 ? "critical" : "warning" });
    }
    return list;
  }, [stats]);

  const aiPrompt = stats
    ? `Ту ёрдамчии маркази имтиҳонот ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: ${stats.todayCount} сессия имрӯз, ${stats.weekCount} сессия дар 7 рӯзи оянда, ${stats.unassignedProctorCount} имтиҳон бе назоратчӣ, ${stats.pendingClassroomCount} имтиҳони такрорӣ бе толор, ${stats.nbAlertCount} донишҷӯи НБ. Танҳо матн, бе рӯйхат.`
    : null;

  return (
    <div className="space-y-5 w-full pb-6">
      {/* ── Aurora Hero ── */}
      <div className="relative overflow-hidden rounded-3xl p-7 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #1e0a3c 70%, #0f172a 100%)" }}>
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, #8b5cf6, transparent)" }} />
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-500/30 bg-indigo-500/10">
              <Activity className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">Маркази имтиҳонот</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">
              {profile?.first_name ? `Хуш омадед, ${profile.first_name}` : "Идоракунии имтиҳонот"}
            </h1>
            <p className="text-slate-400 text-sm">Назорати сесияҳо, толорҳо, ҳайати назоратчиён ва роҳёбии донишҷӯён</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {[
                { label: "Имрӯз", value: stats?.todayCount ?? 0 },
                { label: "Ин ҳафта", value: stats?.weekCount ?? 0 },
                { label: "Ҳозир ҷараён дорад", value: stats?.activeCount ?? 0 },
              ].map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#34d399", "#fbbf24"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#fbbf24"][i] }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/exam-manager/sessions")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <GanttChartSquare className="h-4 w-4" />Сесияҳои имтиҳон
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {statCards.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                {isLoading ? <Skeleton className="h-5 w-8" /> : s.value}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {quickInsights.length > 0 && (
        <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Upcoming sessions */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(263 80% 60% / 0.12)" }}>
                  <Calendar className="h-4.5 w-4.5" style={{ color: "hsl(263 76% 52%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Сесияҳои имрӯз ва ҳафтаи оянда</h3>
              </div>
              <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(263 76% 52%)" }} onClick={() => navigate("/exam-manager/sessions")}>
                Ҳама <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
            <div className="p-2">
              {isLoading ? (
                <div className="p-3 space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}
                </div>
              ) : (stats?.upcomingExams?.length ?? 0) === 0 ? (
                <div className="py-14 flex flex-col items-center gap-3">
                  <GanttChartSquare className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дар 7 рӯзи оянда сессия нест</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {(stats?.upcomingExams ?? []).map((e: any) => {
                    const sTone = tone(SESSION_TONES[e.session]);
                    const stTone = tone(STATUS_TONES[e.status]);
                    return (
                      <div
                        key={e.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl transition-colors cursor-pointer hover:bg-[hsl(var(--accent)/0.4)]"
                        onClick={() => navigate(`/exam-manager/sessions/${e.id}`)}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: sTone.bg }}>
                            <GanttChartSquare className="h-4 w-4" style={{ color: sTone.color }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{displayTitle(e)}</p>
                            <p className="text-[11px] flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                              <Building2 className="h-3 w-3" />
                              {e.classroom ? `${(e.classroom as any).building}-${(e.classroom as any).number}` : "Толор нест"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge className="font-semibold rounded-lg text-[9px] border-0" style={{ background: sTone.bg, color: sTone.color }}>
                            {SESSION_LABELS[e.session] ?? e.session}
                          </Badge>
                          <Badge className="font-semibold rounded-lg text-[9px] border-0" style={{ background: stTone.bg, color: stTone.color }}>
                            {STATUS_LABELS[e.status] ?? e.status}
                          </Badge>
                          <div className="text-right">
                            <p className="text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
                              {e.exam_date ? format(new Date(e.exam_date), "dd.MM HH:mm") : "—"}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Conflict / alert panel */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(0 78% 52% / 0.12)" }}>
                <AlertTriangle className="h-4.5 w-4.5" style={{ color: "hsl(0 72% 44%)" }} />
              </div>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Проблемаҳои фаврӣ (7 рӯзи оянда)</h3>
              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg ml-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                {stats?.alerts?.length ?? 0}
              </span>
            </div>
            <div className="p-2">
              {isLoading ? (
                <div className="p-3 space-y-2">
                  {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}
                </div>
              ) : (stats?.alerts?.length ?? 0) === 0 ? (
                <div className="py-10 flex flex-col items-center gap-2.5">
                  <CheckCircle2 className="h-7 w-7" style={{ color: "hsl(160 68% 30%)" }} />
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Проблемаи фаврӣ нест — ҳама сессияҳо тайёранд</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {(stats?.alerts ?? []).map((e: any) => {
                    const link = alertLink(e);
                    return (
                      <div
                        key={e.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl transition-colors cursor-pointer hover:bg-[hsl(var(--accent)/0.4)]"
                        onClick={() => navigate(link.path)}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(0 78% 52% / 0.1)" }}>
                            <link.icon className="h-3.5 w-3.5" style={{ color: "hsl(0 72% 44%)" }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{displayTitle(e)}</p>
                            <p className="text-[11px] flex items-center gap-1" style={{ color: "hsl(0 72% 44%)" }}>
                              <Clock className="h-3 w-3" />
                              {e.exam_date ? format(new Date(e.exam_date), "dd.MM.yyyy HH:mm") : "—"} · {link.text}
                            </p>
                          </div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>Дастрасии зуд</p>
            <div className="space-y-1.5">
              {quickLinks.map((l) => (
                <button key={l.path} type="button" onClick={() => navigate(l.path)}
                  className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
                  style={{ background: "hsl(var(--muted)/0.5)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <l.icon className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(263 76% 52%)" }} />
                    <div className="min-w-0 text-left">
                      <span className="block text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{l.title}</span>
                      <span className="block text-[10px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{l.desc}</span>
                    </div>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Ҳушдори НБ</h4>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: (stats?.nbAlertCount ?? 0) > 0 ? "hsl(0 78% 52% / 0.1)" : "hsl(var(--muted))", color: (stats?.nbAlertCount ?? 0) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>
                {stats?.nbAlertCount ?? 0}
              </span>
            </div>
            {isLoading ? (
              <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-10 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}</div>
            ) : !stats?.nbAlertCount ? (
              <p className="text-center py-4 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯи НБ нест</p>
            ) : (
              <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "hsl(0 78% 52% / 0.08)", border: "1px solid hsl(0 78% 52% / 0.2)" }}>
                <ShieldAlert className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(0 72% 44%)" }} />
                <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{stats.nbAlertCount} донишҷӯ бе иҷозат ба имтиҳон мондаанд</span>
              </div>
            )}
            <Button variant="ghost" className="w-full mt-3 text-[12px] font-semibold h-8" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/exam-manager/eligibility")}>
              Дидани рӯйхати роҳёбӣ
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
