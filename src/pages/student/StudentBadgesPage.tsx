import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Award, Trophy, Star, Flame, BookOpen, Shield, Sparkles, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

interface BadgeProgress {
  current: string;
  target: string;
  pct: number;
}

interface BadgeDef {
  id: string;
  icon: React.ElementType;
  title: string;
  description: string;
  earned: boolean;
  accent: string;
  badge: string;
  glow: string;
  grad: string;
  progress?: BadgeProgress;
}

const clampPct = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export default function StudentBadgesPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data: student } = useQuery({
    queryKey: ["badges-student", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
  });

  const { data: attRecords = [] } = useQuery({
    queryKey: ["badges-att", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase.from("attendance").select("status").eq("student_id", student!.id);
      return data ?? [];
    },
  });

  const { data: ratings = [] } = useQuery({
    queryKey: ["badges-ratings", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase.from("ratings").select("score, kind").eq("student_id", student!.id);
      return data ?? [];
    },
  });

  const { data: quizAttempts = [] } = useQuery({
    queryKey: ["badges-quiz", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase.from("quiz_attempts").select("is_passed").eq("student_id", student!.id);
      return data ?? [];
    },
  });

  const { data: results = [] } = useQuery({
    queryKey: ["badges-results", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("is_passed, letter_grade").eq("student_id", student!.id);
      return data ?? [];
    },
  });

  const totalAtt   = attRecords.length;
  const presentAtt = (attRecords as any[]).filter((a) => a.status === "present").length;
  const attPct     = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 0;
  const zeroAbsent = totalAtt > 0 && presentAtt === totalAtt;
  const avgRating  = (ratings as any[]).length > 0
    ? (ratings as any[]).reduce((s, r) => s + (r.score ?? 0), 0) / (ratings as any[]).length
    : 0;
  const hasR1 = (ratings as any[]).some((r) => r.kind === "R1");
  const hasR2 = (ratings as any[]).some((r) => r.kind === "R2");
  const hasR1andR2 = hasR1 && hasR2;
  const passedQuiz = (quizAttempts as any[]).filter((a) => a.is_passed).length;
  const passedExams = (results as any[]).filter((r) => r.is_passed).length;
  const hasAGrade  = (results as any[]).some((r) => r.letter_grade === "A");

  const badges: BadgeDef[] = [
    {
      id: "attendant", icon: Flame, title: t('studentBadges.attendant'),
      description: t('studentBadges.attendantDesc', { pct: attPct }),
      earned: attPct >= 90, accent: "nx-accent-amber", badge: "nx-badge-amber",
      glow: "hsl(38 90% 50%)", grad: "var(--nx-grad-amber)",
      progress: totalAtt > 0 ? { current: `${attPct}%`, target: "90%", pct: clampPct((attPct / 90) * 100) } : undefined,
    },
    {
      id: "perfect", icon: Shield, title: t('studentBadges.perfect'),
      description: t('studentBadges.perfectDesc'),
      earned: zeroAbsent, accent: "nx-accent-cyan", badge: "nx-badge-indigo",
      glow: "hsl(187 92% 55%)", grad: "var(--nx-grad-cyan)",
    },
    {
      id: "excellent", icon: Star, title: t('studentBadges.excellent'),
      description: t('studentBadges.excellentDesc', { avg: avgRating.toFixed(1) }),
      earned: avgRating >= 85, accent: "nx-accent-amber", badge: "nx-badge-amber",
      glow: "hsl(38 90% 50%)", grad: "var(--nx-grad-amber)",
      progress: (ratings as any[]).length > 0 ? { current: avgRating.toFixed(1), target: "85", pct: clampPct((avgRating / 85) * 100) } : undefined,
    },
    {
      id: "rated", icon: BookOpen, title: t('studentBadges.rated'),
      description: t('studentBadges.ratedDesc'),
      earned: hasR1andR2, accent: "nx-accent-emerald", badge: "nx-badge-emerald",
      glow: "hsl(160 84% 39%)", grad: "var(--nx-grad-emerald)",
      progress: !hasR1andR2 ? { current: `${(hasR1 ? 1 : 0) + (hasR2 ? 1 : 0)}`, target: "2", pct: clampPct(((hasR1 ? 1 : 0) + (hasR2 ? 1 : 0)) / 2 * 100) } : undefined,
    },
    {
      id: "quiz", icon: Trophy, title: t('studentBadges.quizChamp'),
      description: t('studentBadges.quizChampDesc', { count: passedQuiz }),
      earned: passedQuiz >= 3, accent: "nx-accent-violet", badge: "nx-badge-indigo",
      glow: "hsl(263 90% 72%)", grad: "var(--nx-grad-violet)",
      progress: passedQuiz > 0 && passedQuiz < 3 ? { current: `${passedQuiz}`, target: "3", pct: clampPct((passedQuiz / 3) * 100) } : undefined,
    },
    {
      id: "exampass", icon: Award, title: t('studentBadges.examPass'),
      description: t('studentBadges.examPassDesc'),
      earned: passedExams >= 1, accent: "nx-accent-cyan", badge: "nx-badge-indigo",
      glow: "hsl(187 92% 55%)", grad: "var(--nx-grad-cyan)",
    },
    {
      id: "agrade", icon: Trophy, title: t('studentBadges.topStudent'),
      description: t('studentBadges.topStudentDesc'),
      earned: hasAGrade, accent: "nx-accent-amber", badge: "nx-badge-amber",
      glow: "hsl(38 90% 50%)", grad: "var(--nx-grad-amber)",
    },
  ];
  const earnedCount = badges.filter((b) => b.earned).length;

  const stats = [
    { label: t('studentBadges.totalLabel'),     value: badges.length,               accent: "nx-accent-violet" },
    { label: t('studentBadges.earnedLabel'),    value: earnedCount,                 accent: "nx-accent-amber"  },
    { label: t('studentBadges.remainingLabel'), value: badges.length - earnedCount, accent: "nx-accent-rose"   },
    { label: t('studentBadges.attendanceLabel'), value: `${attPct}%`,               accent: attPct >= 90 ? "nx-accent-emerald" : "nx-accent-amber" },
  ];

  return (
    <div className="space-y-5 max-w-6xl w-full mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-amber flex items-center justify-center">
          <Award className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t('studentBadges.title')}
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {t('studentBadges.subtitle')}
          </p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s, i) => (
          <div key={i} className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <div className={cn("nx-stat-icon mb-4", s.accent)}>
              <Award className="h-5 w-5" />
            </div>
            <div className="nx-stat-value mb-1">{s.value}</div>
            <div className="nx-stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Badge grid */}
      <div className="nx-card p-5 nx-fade-up nx-fade-up-2">
        <div className="flex items-center justify-between mb-5">
          <p className="nx-section-title">{t('studentBadges.sectionTitle')}</p>
          <span className="nx-badge nx-badge-amber">{earnedCount} / {badges.length}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {badges.map((b, i) => {
            const Icon = b.icon;
            return (
              <div
                key={b.id}
                className={cn(
                  "relative flex items-start gap-3 rounded-xl p-4 transition-all duration-200 overflow-hidden",
                  !b.earned && "opacity-55"
                )}
                style={{
                  background: b.earned ? `linear-gradient(135deg, ${b.glow.replace(")", " / 0.10)")} 0%, hsl(var(--nx-overlay) / 0.5) 65%)` : "hsl(var(--nx-overlay) / 0.2)",
                  border: b.earned ? `1px solid ${b.glow.replace(")", " / 0.35)")}` : "1px dashed hsl(var(--nx-line))",
                  boxShadow: b.earned ? `0 4px 18px ${b.glow.replace(")", " / 0.18)")}` : "none",
                  animationDelay: `${i * 50 + 200}ms`,
                }}
              >
                {b.earned && (
                  <Sparkles
                    className="absolute -top-1 -right-1 h-14 w-14 opacity-[0.08] pointer-events-none"
                    style={{ color: b.glow }}
                  />
                )}
                <div
                  className={cn("relative w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5", b.earned ? b.accent : "")}
                  style={b.earned ? { boxShadow: `0 0 0 3px ${b.glow.replace(")", " / 0.12)")}` } : undefined}
                >
                  <Icon className="h-5 w-5" />
                  {b.earned && (
                    <span
                      className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full flex items-center justify-center border-2"
                      style={{ background: b.grad, borderColor: "hsl(var(--card))" }}
                    >
                      <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1 relative">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>
                      {b.title}
                    </p>
                    {b.earned && (
                      <span className={cn("nx-badge text-[9px]", b.badge)}>{t('studentBadges.earnedBadge')}</span>
                    )}
                  </div>
                  <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--nx-t3))" }}>
                    {b.description}
                  </p>
                  {!b.earned && b.progress && (
                    <div className="mt-2.5">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--nx-t4))" }}>
                          {t('studentBadges.progressLabel')}
                        </span>
                        <span className="text-[10px] font-bold" style={{ color: "hsl(var(--nx-t3))" }}>
                          {b.progress.current} / {b.progress.target}
                        </span>
                      </div>
                      <div className="nx-progress-track">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${b.progress.pct}%`, background: b.grad }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
