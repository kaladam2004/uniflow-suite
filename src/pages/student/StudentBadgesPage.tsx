import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { SmartCard, SmartStatCard } from "@/components/smart";
import { Award, Trophy, Star, Flame, BookOpen, Shield } from "lucide-react";

interface Badge {
  id: string;
  icon: React.ElementType;
  title: string;
  description: string;
  earned: boolean;
  color: string;
}

export default function StudentBadgesPage() {
  const { user } = useAuth();

  const { data: student } = useQuery({
    queryKey: ["badges-student", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const { data: attRecords = [] } = useQuery({
    queryKey: ["badges-att", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance")
        .select("status")
        .eq("student_id", student!.id);
      return data ?? [];
    },
  });

  const { data: ratings = [] } = useQuery({
    queryKey: ["badges-ratings", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select("score, kind")
        .eq("student_id", student!.id);
      return data ?? [];
    },
  });

  const { data: quizAttempts = [] } = useQuery({
    queryKey: ["badges-quiz", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("quiz_attempts")
        .select("is_passed")
        .eq("student_id", student!.id);
      return data ?? [];
    },
  });

  const { data: results = [] } = useQuery({
    queryKey: ["badges-results", student?.id],
    enabled: !!student?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select("is_passed, letter_grade")
        .eq("student_id", student!.id);
      return data ?? [];
    },
  });

  // ── compute badge conditions ──────────────────────────────────
  const totalAtt    = attRecords.length;
  const presentAtt  = (attRecords as any[]).filter((a) => a.status === "present").length;
  const attPct      = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 0;
  const zeroAbsent  = totalAtt > 0 && presentAtt === totalAtt;

  const avgRating   = ratings.length > 0
    ? (ratings as any[]).reduce((s, r) => s + (r.score ?? 0), 0) / ratings.length
    : 0;
  const hasR1andR2  = (ratings as any[]).some((r) => r.kind === "R1") &&
                      (ratings as any[]).some((r) => r.kind === "R2");

  const passedQuiz  = (quizAttempts as any[]).filter((a) => a.is_passed).length;
  const passedExams = (results as any[]).filter((r) => r.is_passed).length;
  const hasAGrade   = (results as any[]).some((r) => r.letter_grade === "A");

  const earnedCount = [
    attPct >= 90, zeroAbsent, avgRating >= 85, hasR1andR2,
    passedQuiz >= 3, passedExams >= 1, hasAGrade,
  ].filter(Boolean).length;

  const badges: Badge[] = [
    {
      id: "attendant",
      icon: Flame,
      title: "Давомдор",
      description: "Иштирок ≥ 90% (ҳозир: " + attPct + "%)",
      earned: attPct >= 90,
      color: "text-orange-500",
    },
    {
      id: "perfect",
      icon: Shield,
      title: "Беайб",
      description: "Ягон ғоибии бесабаб нест",
      earned: zeroAbsent,
      color: "text-blue-500",
    },
    {
      id: "excellent",
      icon: Star,
      title: "Аъло",
      description: "Миёнаи баҳо ≥ 85 (ҳозир: " + avgRating.toFixed(1) + ")",
      earned: avgRating >= 85,
      color: "text-yellow-500",
    },
    {
      id: "rated",
      icon: BookOpen,
      title: "Рейтингӣ",
      description: "R1 ва R2 ҳарду дода шудаанд",
      earned: hasR1andR2,
      color: "text-green-500",
    },
    {
      id: "quiz",
      icon: Trophy,
      title: "Тест-чемпион",
      description: "3 ва зиёда тест гузаштааст (ҳозир: " + passedQuiz + ")",
      earned: passedQuiz >= 3,
      color: "text-violet-500",
    },
    {
      id: "exampass",
      icon: Award,
      title: "Имтиҳонгузар",
      description: "Ҳадди аққал 1 имтиҳони ниҳоӣ гузашта",
      earned: passedExams >= 1,
      color: "text-cyan-500",
    },
    {
      id: "agrade",
      icon: Trophy,
      title: "Донишҷӯи аъло (A)",
      description: "Баҳои A дар натиҷаи ниҳоӣ",
      earned: hasAGrade,
      color: "text-amber-500",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Award className="h-6 w-6 text-amber-500" />
        <div>
          <h2 className="text-xl font-bold">Бадҷҳо ва Дастовардҳо</h2>
          <p className="text-sm text-muted-foreground">Дастовардҳои шумо дар асоси омори воқеӣ</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамааш"      value={badges.length} icon={Award}  tone="violet" />
        <SmartStatCard label="Гирифтаед"   value={earnedCount}   icon={Trophy} tone="amber"  />
        <SmartStatCard label="Боқимонда"   value={badges.length - earnedCount} icon={Star} tone="blue" />
        <SmartStatCard label="Иштирок %"   value={`${attPct}%`}  icon={Flame}  tone="green"  />
      </div>

      <SmartCard title="Бадҷҳои шумо" number="01">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {badges.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.id}
                className={`relative flex items-start gap-4 rounded-xl border p-4 transition-all ${
                  b.earned
                    ? "border-primary/30 bg-primary/5 shadow-sm"
                    : "opacity-40 grayscale"
                }`}
              >
                <div className={`mt-0.5 flex-shrink-0 rounded-full border p-2.5 ${b.earned ? "border-primary/20 bg-primary/10" : "border-muted bg-muted"}`}>
                  <Icon className={`h-5 w-5 ${b.earned ? b.color : "text-muted-foreground"}`} />
                </div>
                <div>
                  <div className="font-semibold text-sm">{b.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{b.description}</div>
                  {b.earned && (
                    <div className="mt-1.5 text-xs font-medium text-green-600">✓ Гирифта шуд</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </SmartCard>
    </div>
  );
}
