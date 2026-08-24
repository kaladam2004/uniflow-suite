import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import {
  Users, GraduationCap, AlertTriangle,
  CalendarDays, BookOpen, ClipboardCheck, ArrowUpRight, Star, User,
  Activity, ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCuratorGroup } from "./curator/useCuratorGroup";
import { useTranslation } from "react-i18next";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

export default function CuratorDashboardPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { groupId, group, loading } = useCuratorGroup();

  const { data: students = [], isLoading: loadingStudents } = useQuery({
    queryKey: ["curator-dash-students-premium", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`id, student_id_number, status, course,
          profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)`)
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const studentIds = students.map((s) => s.id);

  const { data: attendance = [] } = useQuery({
    queryKey: ["curator-dash-att-premium", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance")
        .select("student_id, status")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  const { data: finals = [] } = useQuery({
    queryKey: ["curator-dash-finals-premium", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select("student_id, final_score")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  const stats = students.map((s) => {
    const att = attendance.filter((a: any) => a.student_id === s.id);
    const present = att.filter((a: any) => a.status === "present" || a.status === "late").length;
    const pct = att.length > 0 ? Math.round((present / att.length) * 100) : null;
    const grades = finals.filter((g: any) => g.student_id === s.id && g.final_score != null);
    const avgGpa = grades.length > 0
      ? grades.reduce((a: number, g: any) => a + Number(g.final_score), 0) / grades.length
      : null;
    return { ...s, pct, avgGpa };
  });

  const avgAttendance = stats.filter((s) => s.pct !== null).length > 0
    ? Math.round(stats.filter((s) => s.pct !== null).reduce((a, s) => a + s.pct!, 0) / stats.filter((s) => s.pct !== null).length)
    : 0;

  const avgGpaVal = stats.filter((s) => s.avgGpa !== null).length > 0
    ? stats.filter((s) => s.avgGpa !== null).reduce((a, s) => a + s.avgGpa!, 0) / stats.filter((s) => s.avgGpa !== null).length
    : 0;

  const atRisk = stats.filter((s) =>
    (s.pct !== null && s.pct < 70) || (s.avgGpa !== null && s.avgGpa < 50)
  );

  const mainStats = [
    { label: t('curator.statStudents'), value: students.length, icon: Users, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: t('curator.statAttendance'), value: `${avgAttendance}%`, icon: ClipboardCheck, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('curator.statGpa'), value: avgGpaVal > 0 ? avgGpaVal.toFixed(1) : "0.0", icon: GraduationCap, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('curator.statAtRisk'), value: atRisk.length, icon: AlertTriangle, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
  ];

  const quickInsights: QuickInsight[] = [];
  if (students.length > 0) {
    if (atRisk.length > 0) quickInsights.push({ text: `${atRisk.length} донишҷӯ дар ҳолати хатарнок (иштирок ё бахо паст)`, tone: "critical" });
    if (avgAttendance > 0) quickInsights.push({ text: `Иштироки миёнаи гурӯҳ: ${avgAttendance}%`, tone: avgAttendance >= 80 ? "good" : avgAttendance >= 60 ? "warning" : "critical" });
    if (avgGpaVal > 0) quickInsights.push({ text: `GPA-и миёнаи гурӯҳ: ${avgGpaVal.toFixed(1)}`, tone: avgGpaVal >= 75 ? "good" : avgGpaVal >= 50 ? "warning" : "critical" });
  }
  const aiPrompt = students.length > 0
    ? `Ту ёрдамчии кураторӣ ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ барои куратор пешниҳод кун: ${students.length} донишҷӯ дар гурӯҳ, иштироки миёна ${avgAttendance}%, GPA миёна ${avgGpaVal.toFixed(1)}, ${atRisk.length} донишҷӯ дар хатар. Танҳо матн, бе рӯйхат.`
    : null;

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('curator.loading')}</p>
      </div>
    );
  }

  if (!groupId) {
    return (
      <div className="max-w-md mx-auto py-32 text-center space-y-5">
        <div className="h-16 w-16 rounded-3xl flex items-center justify-center mx-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
          <ShieldCheck className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('curator.noGroup')}</h2>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t('curator.noGroupDesc')}</p>
        </div>
      </div>
    );
  }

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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('curator.portal')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">{group?.name}</h1>
            <p className="text-slate-400 text-sm">
              {t('curator.course', { num: group?.course })} · {group?.faculty?.name_tg}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#34d399", "#38bdf8", "#f87171"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#38bdf8", "#f87171"][i] }}>{loadingStudents ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/curator/students")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <Users className="h-4 w-4" />{t('curator.groupListBtn')}
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{loadingStudents ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {quickInsights.length > 0 && (
        <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          {/* Risk Analysis */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(0 78% 52% / 0.1)" }}>
                  <AlertTriangle className="h-4.5 w-4.5" style={{ color: "hsl(0 72% 44%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('curator.atRiskSection')}</h3>
              </div>
              <span className="text-[10.5px] font-semibold px-2.5 py-1 rounded-lg" style={{ background: atRisk.length > 0 ? "hsl(0 78% 52% / 0.1)" : "hsl(var(--muted))", color: atRisk.length > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>
                {t('curator.atRiskCount', { count: atRisk.length })}
              </span>
            </div>
            <div className="p-2">
              {atRisk.length === 0 ? (
                <div className="py-14 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {t('curator.allGoodMsg')}
                </div>
              ) : (
                <div className="space-y-1">
                  {atRisk.slice(0, 5).map((s: any) => (
                    <div key={s.id} onClick={() => navigate(`/shared/students/${s.id}`)}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl cursor-pointer transition-colors"
                      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[11px] flex-shrink-0" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
                          {s.profile?.avatar_url ? <img src={s.profile.avatar_url} className="h-full w-full object-cover" alt="" /> : <span>{(s.profile?.first_name?.[0] ?? "")}{(s.profile?.last_name?.[0] ?? "")}</span>}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.profile?.last_name} {s.profile?.first_name}</p>
                          <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>ID: {s.student_id_number}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-5 flex-shrink-0">
                        <div className="text-right">
                          <p className="text-[9px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>{t('curator.statAttendance')}</p>
                          <p className="text-[13px] font-bold" style={{ color: s.pct !== null && s.pct < 70 ? "hsl(0 72% 44%)" : "hsl(var(--foreground))" }}>{s.pct}%</p>
                        </div>
                        <div className="text-right min-w-[42px]">
                          <p className="text-[9px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>GPA</p>
                          <p className="text-[13px] font-bold" style={{ color: s.avgGpa !== null && s.avgGpa < 50 ? "hsl(0 72% 44%)" : "hsl(var(--foreground))" }}>{s.avgGpa?.toFixed(1) ?? "—"}</p>
                        </div>
                        <ArrowUpRight className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {atRisk.length > 5 && (
              <div className="px-2 pb-2">
                <Button variant="ghost" className="w-full text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/curator/students")}>
                  {t('curator.allRiskList')}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dashboard.quickActions')}</p>
            <div className="space-y-1.5">
              <QuickLink label={t('curator.attendanceLink')} icon={ClipboardCheck} onClick={() => navigate("/curator/attendance")} />
              <QuickLink label={t('curator.journalLink')} icon={GraduationCap} onClick={() => navigate("/curator/journal")} />
              <QuickLink label={t('curator.scheduleLink')} icon={CalendarDays} onClick={() => navigate("/curator/schedule")} />
              <QuickLink label={t('curator.homeworkLink')} icon={BookOpen} onClick={() => navigate("/curator/homework")} />
              <QuickLink label={t('curator.performanceLink')} icon={Star} onClick={() => navigate("/curator/performance")} />
              <QuickLink label={t('curator.profileLink')} icon={User} onClick={() => navigate("/curator/profile")} />
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[12.5px] font-bold flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}>
                <Activity className="h-3.5 w-3.5" style={{ color: "hsl(258 76% 50%)" }} />{t('curator.monitoring')}
              </h4>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>LIVE</span>
            </div>
            <div className="flex justify-between text-[10px] font-semibold uppercase mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              <span>{t('curator.totalAttendance')}</span>
              <span>{avgAttendance}%</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden mb-3" style={{ background: "hsl(var(--muted))" }}>
              <div className="h-full rounded-full" style={{ width: `${avgAttendance}%`, background: avgAttendance > 80 ? "hsl(160 84% 39%)" : avgAttendance > 60 ? "hsl(38 92% 50%)" : "hsl(0 84% 60%)" }} />
            </div>
            <p className="text-[11px] italic text-center leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>{t('curator.motto')}</p>
          </div>
        </div>
      </div>

      {/* ── Group roster ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
              <Users className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
            </div>
            <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('curator.groupListBtn')}</h3>
          </div>
          <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(258 76% 50%)" }} onClick={() => navigate("/curator/students")}>
            {t('curator.allRiskList')}
          </Button>
        </div>
        {stats.length === 0 ? (
          <div className="py-14 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t('curator.noGroupDesc')}
          </div>
        ) : (
          <div className="p-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {stats.slice(0, 12).map((s: any) => (
              <div key={s.id} onClick={() => navigate(`/shared/students/${s.id}`)}
                className="flex items-center gap-2.5 p-2.5 rounded-xl cursor-pointer transition-colors"
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[11px] flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                  {s.profile?.avatar_url ? <img src={s.profile.avatar_url} className="h-full w-full object-cover" alt="" /> : <span>{(s.profile?.first_name?.[0] ?? "")}{(s.profile?.last_name?.[0] ?? "")}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.profile?.last_name} {s.profile?.first_name}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-widest truncate" style={{ color: "hsl(var(--muted-foreground))" }}>ID: {s.student_id_number}</p>
                </div>
                {s.pct !== null && (
                  <span className="text-[10.5px] font-bold flex-shrink-0" style={{ color: s.pct < 70 ? "hsl(0 72% 44%)" : "hsl(160 68% 30%)" }}>{s.pct}%</span>
                )}
              </div>
            ))}
          </div>
        )}
        {stats.length > 12 && (
          <div className="px-2 pb-2">
            <Button variant="ghost" className="w-full text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/curator/students")}>
              {t('curator.viewAllStudents', { count: stats.length })}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function QuickLink({ label, icon: Icon, onClick }: { label: string; icon: React.ElementType; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
      style={{ background: "hsl(var(--muted)/0.5)" }}
      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
        <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
      </div>
      <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
    </button>
  );
}
