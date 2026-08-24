import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import {
  Users, GraduationCap, AlertTriangle, CalendarDays, FileCheck, TrendingUp,
  ArrowUpRight, Activity, ShieldCheck, Megaphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useParentChildren, childName, childInitials } from "./parent/parentData";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

export default function ParentDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { children, loading } = useParentChildren();

  const studentIds = children.map((c) => c.id);
  const groupIds = [...new Set(children.map((c) => c.group_id).filter(Boolean))] as string[];

  const { data: attendance = [] } = useQuery({
    queryKey: ["parent-dash-attendance", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("attendance").select("student_id, status").in("student_id", studentIds);
      return data ?? [];
    },
  });

  const { data: upcomingExams = 0 } = useQuery({
    queryKey: ["parent-dash-exams", groupIds.join(",")],
    enabled: groupIds.length > 0,
    queryFn: async () => {
      const { count } = await supabase.from("exams").select("id", { count: "exact", head: true })
        .in("group_id", groupIds).gte("exam_date", new Date().toISOString().slice(0, 10));
      return count ?? 0;
    },
  });

  const childStats = children.map((c) => {
    const recs = attendance.filter((a) => a.student_id === c.id);
    const present = recs.filter((a) => a.status === "present" || a.status === "late" || a.status === "excused").length;
    const pct = recs.length > 0 ? Math.round((present / recs.length) * 100) : null;
    return { ...c, pct };
  });

  const avgAttendance = childStats.filter((c) => c.pct !== null).length > 0
    ? Math.round(childStats.filter((c) => c.pct !== null).reduce((a, c) => a + c.pct!, 0) / childStats.filter((c) => c.pct !== null).length)
    : 0;

  const avgGpa = children.filter((c) => c.gpa).length > 0
    ? children.filter((c) => c.gpa).reduce((a, c) => a + Number(c.gpa), 0) / children.filter((c) => c.gpa).length
    : 0;

  const atRisk = childStats.filter((c) => (c.pct !== null && c.pct < 70) || (c.gpa !== null && Number(c.gpa) < 50 && Number(c.gpa) > 0));

  const mainStats = [
    { label: t('parent.statChildren'), value: children.length, icon: Users, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Иштироки миёна", value: `${avgAttendance}%`, icon: Activity, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "GPA миёна", value: avgGpa > 0 ? avgGpa.toFixed(1) : "0.0", icon: GraduationCap, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('parent.statExams'), value: upcomingExams, icon: CalendarDays, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  ];

  const quickLinks = [
    { label: t('parent.childrenLink'), icon: Users, path: "/parent/children" },
    { label: t('parent.scheduleLink'), icon: CalendarDays, path: "/parent/schedule" },
    { label: t('parent.attendanceLink'), icon: Activity, path: "/parent/attendance" },
    { label: t('parent.performanceLink'), icon: TrendingUp, path: "/parent/performance" },
    { label: t('parent.contractsLink'), icon: FileCheck, path: "/parent/contracts" },
    { label: t('parent.announcementsLink'), icon: Megaphone, path: "/parent/announcements" },
  ];

  const quickInsights: QuickInsight[] = [];
  if (children.length > 0) {
    if (atRisk.length > 0) quickInsights.push({ text: `${atRisk.length} фарзанд дар ҳолати хатарнок (иштирок ё бахо паст)`, tone: "critical" });
    if (avgAttendance > 0) quickInsights.push({ text: `Иштироки миёнаи фарзандон: ${avgAttendance}%`, tone: avgAttendance >= 80 ? "good" : avgAttendance >= 60 ? "warning" : "critical" });
    if (avgGpa > 0) quickInsights.push({ text: `GPA-и миёна: ${avgGpa.toFixed(1)}`, tone: avgGpa >= 75 ? "good" : avgGpa >= 50 ? "warning" : "critical" });
  }
  const aiPrompt = children.length > 0
    ? `Ту ёрдамчии волидайн ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: ${children.length} фарзанд, иштироки миёна ${avgAttendance}%, GPA миёна ${avgGpa.toFixed(1)}, ${atRisk.length} фарзанд дар ҳолати хатар. Танҳо матн, бе рӯйхат.`
    : null;

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="max-w-md mx-auto py-32 text-center space-y-5">
        <div className="h-16 w-16 rounded-3xl flex items-center justify-center mx-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
          <ShieldCheck className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Фарзанд пайваст нашудааст</h2>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Барои пайваст кардани фарзанд ба маъмурият муроҷиат кунед.</p>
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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('parent.portal')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">{t('parent.cabinet')}</h1>
            <p className="text-slate-400 text-sm">{t('parent.cabinetSub')}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#34d399", "#38bdf8", "#f87171"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#38bdf8", "#f87171"][i] }}>{s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/parent/children")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <Users className="h-4 w-4" />{t('parent.childrenLink')}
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
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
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
          {/* Children roster */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                  <Users className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('parent.myChildren')}</h3>
              </div>
            </div>
            <div className="p-2">
              {childStats.map((c) => (
                <div key={c.id} onClick={() => navigate(`/shared/students/${c.id}`)}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl cursor-pointer transition-colors"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center font-bold text-[11px] flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                      {c.profile?.avatar_url ? <img src={c.profile.avatar_url} className="h-full w-full object-cover" alt="" /> : <span>{childInitials(c)}</span>}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{childName(c)}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{c.group?.name ?? "—"} · {c.course ? `${c.course}-курс` : "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-5 flex-shrink-0">
                    <div className="text-right">
                      <p className="text-[9px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>Иштирок</p>
                      <p className="text-[13px] font-bold" style={{ color: c.pct !== null && c.pct < 70 ? "hsl(0 72% 44%)" : "hsl(var(--foreground))" }}>{c.pct !== null ? `${c.pct}%` : "—"}</p>
                    </div>
                    <div className="text-right min-w-[42px]">
                      <p className="text-[9px] font-semibold uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>GPA</p>
                      <p className="text-[13px] font-bold" style={{ color: c.gpa !== null && Number(c.gpa) < 50 && Number(c.gpa) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--foreground))" }}>{c.gpa ? Number(c.gpa).toFixed(1) : "—"}</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dashboard.quickActions')}</p>
            <div className="space-y-1.5">
              {quickLinks.map((l) => (
                <button key={l.path} type="button" onClick={() => navigate(l.path)}
                  className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
                  style={{ background: "hsl(var(--muted)/0.5)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                  <div className="flex items-center gap-2.5">
                    <l.icon className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
                    <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{l.label}</span>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                </button>
              ))}
            </div>
          </div>

          {atRisk.length > 0 && (
            <div className="rounded-2xl p-4" style={{ background: "hsl(0 78% 52% / 0.06)", border: "1px solid hsl(0 78% 52% / 0.2)" }}>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4" style={{ color: "hsl(0 72% 44%)" }} />
                <h4 className="text-[12.5px] font-bold" style={{ color: "hsl(0 72% 44%)" }}>Ниёз ба таваҷҷуҳ</h4>
              </div>
              <p className="text-[12px]" style={{ color: "hsl(var(--foreground))" }}>
                {atRisk.map((c) => childName(c)).join(", ")} — иштирок ё натиҷа поён аз меъёр аст.
              </p>
              <Button variant="ghost" className="w-full mt-2 text-[12px] font-semibold h-8" style={{ color: "hsl(0 72% 44%)" }} onClick={() => navigate("/parent/performance")}>
                Дидани тафсилот
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
