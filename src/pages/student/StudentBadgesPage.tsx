import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Award, Trophy, Star, Flame, BookOpen, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface BadgeDef {
  id: string;
  icon: React.ElementType;
  title: string;
  description: string;
  earned: boolean;
  accent: string;
  badge: string;
}

export default function StudentBadgesPage() {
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
  const hasR1andR2 = (ratings as any[]).some((r) => r.kind === "R1") && (ratings as any[]).some((r) => r.kind === "R2");
  const passedQuiz = (quizAttempts as any[]).filter((a) => a.is_passed).length;
  const passedExams = (results as any[]).filter((r) => r.is_passed).length;
  const hasAGrade  = (results as any[]).some((r) => r.letter_grade === "A");

  const badges: BadgeDef[] = [
    { id: "attendant", icon: Flame,    title: "Давомдор",        description: `Иштирок ≥ 90% (ҳозир: ${attPct}%)`,            earned: attPct >= 90,     accent: "nx-accent-amber",   badge: "nx-badge-amber"   },
    { id: "perfect",   icon: Shield,   title: "Беайб",           description: "Ягон ғоибии бесабаб нест",                      earned: zeroAbsent,       accent: "nx-accent-cyan",    badge: "nx-badge-indigo"  },
    { id: "excellent", icon: Star,     title: "Аъло",            description: `Миёнаи баҳо ≥ 85 (ҳозир: ${avgRating.toFixed(1)})`, earned: avgRating >= 85, accent: "nx-accent-amber",  badge: "nx-badge-amber"   },
    { id: "rated",     icon: BookOpen, title: "Рейтингӣ",        description: "R1 ва R2 ҳарду дода шудаанд",                   earned: hasR1andR2,       accent: "nx-accent-emerald", badge: "nx-badge-emerald" },
    { id: "quiz",      icon: Trophy,   title: "Тест-чемпион",    description: `3 ва зиёда тест гузашт (ҳозир: ${passedQuiz})`, earned: passedQuiz >= 3,  accent: "nx-accent-violet",  badge: "nx-badge-indigo"  },
    { id: "exampass",  icon: Award,    title: "Имтиҳонгузар",    description: "Ҳадди аққал 1 имтиҳони ниҳоӣ гузашта",          earned: passedExams >= 1, accent: "nx-accent-cyan",    badge: "nx-badge-indigo"  },
    { id: "agrade",    icon: Trophy,   title: "Донишҷӯи аъло",   description: "Баҳои A дар натиҷаи ниҳоӣ",                    earned: hasAGrade,        accent: "nx-accent-amber",   badge: "nx-badge-amber"   },
  ];
  const earnedCount = badges.filter((b) => b.earned).length;

  const stats = [
    { label: "ҲАМААШ",     value: badges.length,                  accent: "nx-accent-violet" },
    { label: "ГИРИФТЕД",   value: earnedCount,                    accent: "nx-accent-amber"  },
    { label: "БОҚИМОНДА",  value: badges.length - earnedCount,    accent: "nx-accent-rose"   },
    { label: "ИШТИРОК",    value: `${attPct}%`,                   accent: attPct >= 90 ? "nx-accent-emerald" : "nx-accent-amber" },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-amber flex items-center justify-center">
          <Award className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Бадҷҳо ва Дастовардҳо
          </p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Дастовардҳо дар асоси омори воқеӣ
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
          <p className="nx-section-title">Бадҷҳои шумо</p>
          <span className="nx-badge nx-badge-amber">{earnedCount} / {badges.length}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {badges.map((b, i) => {
            const Icon = b.icon;
            return (
              <div
                key={b.id}
                className={cn(
                  "relative flex items-start gap-3 rounded-xl p-4 transition-all duration-200",
                  b.earned ? "" : "opacity-40"
                )}
                style={{
                  background: b.earned ? "hsl(var(--nx-overlay) / 0.5)" : "hsl(var(--nx-overlay) / 0.2)",
                  border: b.earned ? "1px solid hsl(var(--nx-line-2))" : "1px dashed hsl(var(--nx-line))",
                  animationDelay: `${i * 50 + 200}ms`,
                }}
              >
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5", b.earned ? b.accent : "")}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>
                      {b.title}
                    </p>
                    {b.earned && (
                      <span className={cn("nx-badge text-[9px]", b.badge)}>ГИРИФТА</span>
                    )}
                  </div>
                  <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--nx-t3))" }}>
                    {b.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
