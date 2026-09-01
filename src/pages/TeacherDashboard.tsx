import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Activity, ArrowUpRight, BookOpen, CalendarDays, ChevronRight, ClipboardList,
  Clock, GraduationCap, History, Library, MapPin, Sparkles, Target, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export default function TeacherDashboard() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const teacherId = user?.id;

  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () =>
      (await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle()).data,
  });

  const { data: loads = [], isLoading: loadsL } = useQuery({
    queryKey: ["td-loads", teacherId, semester?.id],
    enabled: !!teacherId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, hours_per_week, subject:subjects(id,name_tg,code), group:groups(id,name)")
        .eq("teacher_id", teacherId!).eq("semester_id", semester!.id).is("deleted_at", null);
      return data ?? [];
    },
  });

  const todayKey = WEEKDAY_KEYS[new Date().getDay()];
  const { data: today = [], isLoading: todayL } = useQuery({
    queryKey: ["td-today", teacherId, semester?.id, todayKey],
    enabled: !!teacherId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`id, lesson_kind,
          subject:subjects(name_tg,code),
          group:groups(name),
          classroom:classrooms(building,number),
          time_slot:time_slots(start_time,end_time,slot_number)`)
        .eq("teacher_id", teacherId!).eq("semester_id", semester!.id).eq("weekday", todayKey as never);
      return (data ?? []).sort((a: any, b: any) =>
        (a.time_slot?.start_time ?? "").localeCompare(b.time_slot?.start_time ?? ""));
    },
  });

  const isLoading = loadsL || todayL;

  const stats = useMemo(() => {
    const subjects = new Set(loads.map((l: any) => l.subject?.id));
    const groups = new Set(loads.map((l: any) => l.group?.id));
    const hours = loads.reduce((s: number, l: any) => s + (l.hours_per_week ?? 0), 0);
    return { subjects: subjects.size, groups: groups.size, hours, today: today.length };
  }, [loads, today]);

  const groupRows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; subjects: Set<string> }>();
    (loads as any[]).forEach((load) => {
      if (!load.group?.id) return;
      const r = map.get(load.group.id) ?? { id: load.group.id, name: load.group.name ?? "", subjects: new Set<string>() };
      if (load.subject?.name_tg) r.subjects.add(load.subject.name_tg);
      map.set(load.group.id, r);
    });
    return Array.from(map.values());
  }, [loads]);

  const mainStats = [
    { label: t('teacher.statTodayLessons'), value: stats.today, icon: CalendarDays, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: t('teacher.statActiveGroups'), value: stats.groups, icon: Users, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: t('teacher.statMySubjects'), value: stats.subjects, icon: BookOpen, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: t('teacher.statHoursWeek'), value: stats.hours, icon: Clock, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  const quickLinks = [
    { label: t('teacher.journalLink'), icon: ClipboardList, path: "/teacher/journal" },
    { label: t('teacher.scheduleLink'), icon: CalendarDays, path: "/teacher/schedule" },
    { label: "Фанҳои ман", icon: BookOpen, path: "/teacher/subjects" },
    { label: t('dashboard.groups'), icon: Users, path: "/teacher/groups" },
    { label: "Тестҳо", icon: GraduationCap, path: "/teacher/quizzes" },
    { label: "Ирсол ба китобхона", icon: Library, path: "/teacher/library" },
    { label: t('teacher.reportsLink'), icon: History, path: "/teacher/reports" },
  ];

  const quickInsights: QuickInsight[] = [];
  if (!isLoading) {
    quickInsights.push({ text: `Имрӯз (${t(`weekday.${todayKey}`)}) шумо ${stats.today} дарс доред`, tone: stats.today > 0 ? "good" : "neutral" });
    if (stats.groups > 0) quickInsights.push({ text: `Шумо дар ${stats.groups} гурӯҳ ва аз рӯи ${stats.subjects} фан таълим медиҳед`, tone: "good" });
    quickInsights.push({ text: `Сарбории ҳафтаинаи шумо ${stats.hours} соат аст`, tone: stats.hours > 20 ? "warning" : "good" });
  }
  const aiPrompt = !isLoading
    ? `Ту ёрдамчии омӯзгор ҳастӣ. Дар асоси ин рақамҳо дар 2 ҷумлаи кӯтоҳи тоҷикӣ як маслиҳати амалӣ пешниҳод кун: имрӯз ${stats.today} дарс, ${stats.groups} гурӯҳи фаъол, ${stats.subjects} фан, сарбории ҳафтаина ${stats.hours} соат. Танҳо матн, бе рӯйхат.`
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
              <span className="text-[11px] font-black text-indigo-300 uppercase tracking-[0.25em]">{t('teacher.portal')}</span>
            </div>
            <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-none">
              {profile?.first_name ? t('common.greeting', { name: profile.first_name }) : t('dashboard.welcome')}
            </h1>
            <p className="text-slate-400 text-sm">
              Идоракунии дарсҳо, гурӯҳҳо ва баҳодиҳии донишҷӯён • {format(new Date(), "EEEE, d MMMM")}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {mainStats.map((s, i) => (
                <div key={s.label} className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: ["#818cf8", "#34d399", "#a78bfa", "#f87171"][i] }} />
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-white/40">{s.label}</div>
                    <span className="text-lg font-black leading-none" style={{ color: ["#818cf8", "#34d399", "#a78bfa", "#f87171"][i] }}>{isLoading ? "—" : s.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={() => navigate("/teacher/journal")}
            className="h-12 px-8 rounded-2xl font-black gap-2 flex items-center justify-center text-sm flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
            <ClipboardList className="h-4 w-4" />{t('dashboard.journalButton')}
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
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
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
          {/* Today's Schedule */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                  <CalendarDays className="h-4.5 w-4.5" style={{ color: "hsl(217 80% 48%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('dashboard.todaySchedule')}</h3>
              </div>
              <Button variant="ghost" className="text-[12px] font-semibold h-8" style={{ color: "hsl(258 76% 50%)" }} onClick={() => navigate("/teacher/schedule")}>
                {t('dashboard.viewAll')} <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="overflow-x-auto">
              {todayL ? (
                <div className="p-5 space-y-3">
                  <div className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />
                  <div className="h-14 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />
                </div>
              ) : today.length === 0 ? (
                <div className="py-14 text-center">
                  <div className="h-12 w-12 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: "hsl(var(--muted))" }}>
                    <Clock className="h-5 w-5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                  <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dashboard.noLessonsToday')}</p>
                </div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr style={{ background: "hsl(var(--muted)/0.4)" }}>
                      <th className="py-3 px-5 text-left text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dashboard.tableTime')}</th>
                      <th className="py-3 text-left text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dashboard.tableSubjectGroup')}</th>
                      <th className="py-3 text-center text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dashboard.tableType')}</th>
                      <th className="py-3 px-5 text-right text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{t('dashboard.tableClassroom')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {today.map((lesson: any, idx: number) => (
                      <tr key={lesson.id} className="cursor-pointer transition-colors"
                        style={{ borderTop: idx > 0 ? "1px solid hsl(var(--border))" : undefined }}
                        onClick={() => navigate("/teacher/journal")}
                        onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                        <td className="py-4 px-5">
                          <div className="flex flex-col">
                            <span className="font-bold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{lesson.time_slot?.start_time?.slice(0, 5)}</span>
                            <span className="text-[10px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{lesson.time_slot?.end_time?.slice(0, 5)}</span>
                          </div>
                        </td>
                        <td className="py-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{lesson.subject?.name_tg}</span>
                            <span className="text-[11px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>{lesson.group?.name}</span>
                          </div>
                        </td>
                        <td className="py-4 text-center">
                          <Badge variant="secondary" className="border-none font-black text-[10px] px-2.5 py-1 uppercase tracking-widest" style={{
                            background: lesson.lesson_kind === "lab" ? "hsl(346 74% 58% / 0.12)" : lesson.lesson_kind === "seminar" ? "hsl(160 70% 36% / 0.12)" : "hsl(217 91% 60% / 0.12)",
                            color: lesson.lesson_kind === "lab" ? "hsl(346 74% 48%)" : lesson.lesson_kind === "seminar" ? "hsl(160 68% 30%)" : "hsl(217 80% 48%)",
                          }}>
                            {lesson.lesson_kind === "lab" ? t('dashboard.lessonLab') : lesson.lesson_kind === "seminar" ? t('dashboard.lessonSeminar') : t('dashboard.lessonLecture')}
                          </Badge>
                        </td>
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>
                            <MapPin className="h-3 w-3" />{lesson.classroom?.building}-{lesson.classroom?.number}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Groups */}
          <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                  <Users className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} />
                </div>
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('dashboard.groups')}</h3>
              </div>
              <Badge className="rounded-lg font-black border-none" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>{groupRows.length}</Badge>
            </div>
            {loadsL ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />)}</div>
            ) : groupRows.length === 0 ? (
              <p className="text-center py-6 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ ёфт нашуд</p>
            ) : (
              <div className="space-y-1.5">
                {groupRows.slice(0, 5).map((g) => (
                  <button key={g.id} type="button" onClick={() => navigate("/teacher/groups")}
                    className="w-full flex items-center justify-between p-3 rounded-xl transition-colors"
                    style={{ background: "hsl(var(--muted)/0.5)" }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.6)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--muted)/0.5)"; }}>
                    <div className="flex items-center gap-2.5">
                      <div className="h-7 w-7 rounded-lg flex items-center justify-center" style={{ background: "hsl(var(--card))" }}>
                        <Users className="h-3.5 w-3.5" style={{ color: "hsl(258 76% 50%)" }} />
                      </div>
                      <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{g.name}</span>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </button>
                ))}
              </div>
            )}
            <Button variant="ghost" className="w-full mt-3 text-[12px] font-semibold h-8" style={{ color: "hsl(var(--muted-foreground))" }} onClick={() => navigate("/teacher/groups")}>
              {t('dashboard.allGroups')}
            </Button>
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

          <div className="rounded-2xl p-5 text-white overflow-hidden relative" style={{ background: "linear-gradient(135deg, #0f172a, #1e1b4b)" }}>
            <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: "radial-gradient(circle, #6366f1, transparent)" }} />
            <div className="relative z-10 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-white/10">
                  <Target className="h-4.5 w-4.5 text-indigo-300" />
                </div>
                <h4 className="text-[14px] font-bold">{t('dashboard.teacherResults')}</h4>
              </div>
              <p className="text-[12px] text-white/60 leading-relaxed">{t('dashboard.teacherResultsDesc')}</p>
              <Button variant="outline" className="w-full border-white/15 hover:bg-white/10 text-white font-black text-[12px] h-9 rounded-xl" onClick={() => navigate("/teacher/results")}>
                {t('dashboard.viewResults')}
              </Button>
            </div>
          </div>

          <div className="rounded-2xl p-5 text-white overflow-hidden relative" style={{ background: "linear-gradient(135deg, #4338ca, #7c3aed)" }}>
            <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: "radial-gradient(circle, #ffffff, transparent)" }} />
            <div className="relative z-10 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-white/15">
                  <Sparkles className="h-4.5 w-4.5 text-white" />
                </div>
                <h4 className="text-[14px] font-bold">Тести AI</h4>
              </div>
              <p className="text-[12px] text-white/80 leading-relaxed">{t('dashboard.aiQuizDesc')}</p>
              <Button className="w-full bg-white text-indigo-700 hover:bg-white/90 font-black text-[12px] h-9 rounded-xl" onClick={() => navigate("/teacher/quizzes/new")}>
                {t('dashboard.startQuiz')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
