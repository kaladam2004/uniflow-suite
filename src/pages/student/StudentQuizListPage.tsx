import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Sparkles, Clock, FileText, Play, RotateCcw, ListChecks, Trophy, Percent, Radio, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

export default function StudentQuizListPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);

  const handleJoin = async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 6) { toast.error(t('studentQuiz.liveCodeInvalid')); return; }
    setJoining(true);
    try {
      const { data, error } = await (supabase as any).rpc("join_live_session", { p_code: code });
      if (error) throw error;
      const sessionId = (data as any)?.session?.id;
      if (!sessionId) throw new Error(t('studentQuiz.liveCodeInvalid'));
      setJoinOpen(false);
      setJoinCode("");
      navigate(`/student/quizzes/live/${sessionId}`);
    } catch (e: any) {
      toast.error(e.message ?? t('studentQuiz.liveCodeInvalid'));
    } finally {
      setJoining(false);
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ["student-available-quizzes", user?.id],
    queryFn: async () => {
      const { data: student } = await supabase
        .from("students")
        .select("id, group_id")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (!student) return { quizzes: [], attempts: [] };

      const { data: semester } = await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle();

      // quiz_sets.semester_id is nullable and, as of today, no create flow
      // (teacher builder or the AI generator) ever sets it — every real quiz
      // set has semester_id = null. Scoping to "null OR current semester"
      // shows exactly what's live today and stays correct if that changes.
      let quizQuery = supabase
        .from("quiz_sets")
        .select("id, title, description, total_questions, time_limit_min, language, max_attempts, subjects(code,name_tg), groups(code)")
        .eq("status", "published")
        .eq("group_id", student.group_id)
        .is("deleted_at", null);
      quizQuery = semester?.id
        ? quizQuery.or(`semester_id.is.null,semester_id.eq.${semester.id}`)
        : quizQuery.is("semester_id", null);
      const { data: quizzes } = await quizQuery.order("published_at", { ascending: false });

      const { data: attempts } = await supabase
        .from("quiz_attempts")
        .select("id, quiz_set_id, attempt_number, status, percent, is_passed")
        .eq("student_id", student.id);

      return { quizzes: quizzes ?? [], attempts: attempts ?? [] };
    },
    enabled: !!user,
  });

  const attemptsByQuiz = new Map<string, any[]>();
  for (const a of data?.attempts ?? []) {
    const arr = attemptsByQuiz.get(a.quiz_set_id) ?? [];
    arr.push(a);
    attemptsByQuiz.set(a.quiz_set_id, arr);
  }

  const totalQuizzes = data?.quizzes.length ?? 0;
  const gradedAttempts = (data?.attempts ?? []).filter((a: any) => a.status === "graded");
  const avgScore = gradedAttempts.length
    ? Math.round(gradedAttempts.reduce((s: number, a: any) => s + (a.percent ?? 0), 0) / gradedAttempts.length)
    : null;

  return (
    <div className="space-y-5 max-w-6xl w-full mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap nx-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl nx-accent-violet flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              {t('studentQuiz.aiTitle')}
            </p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {t('studentQuiz.aiSubtitle')}
            </p>
          </div>
        </div>

        <button
          onClick={() => setJoinOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-bold text-white transition-transform hover:scale-[1.02]"
          style={{ background: "var(--gradient-primary)", boxShadow: "0 4px 14px hsl(262 83% 58% / 0.3)" }}
        >
          <Radio className="h-3.5 w-3.5" />
          {t('studentQuiz.lifeTestTitle')}
        </button>
      </div>

      <Dialog open={joinOpen} onOpenChange={(o) => { setJoinOpen(o); if (!o) setJoinCode(""); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[15px]">{t('studentQuiz.liveJoinTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            <p className="text-[12px]" style={{ color: "hsl(var(--nx-t3))" }}>{t('studentQuiz.liveJoinDesc')}</p>
            <input
              autoFocus
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
              onKeyDown={(e) => { if (e.key === "Enter" && joinCode.length === 6) handleJoin(); }}
              placeholder="ABCXYZ"
              maxLength={6}
              className="w-full text-center text-[26px] font-black tracking-[0.35em] uppercase rounded-xl py-3 bg-transparent"
              style={{ border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t1))" }}
            />
            <button
              onClick={handleJoin}
              disabled={joinCode.length !== 6 || joining}
              className="nx-btn-primary w-full justify-center disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {joining ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
              {t('studentQuiz.liveJoinBtn')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="nx-card nx-stat p-5 nx-fade-up">
          <div className="nx-stat-icon nx-accent-violet mb-2"><ListChecks className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{isLoading ? "—" : totalQuizzes}</div>
          <div className="nx-stat-label">{t('studentQuiz.statAvailable')}</div>
        </div>
        <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "60ms" }}>
          <div className="nx-stat-icon nx-accent-indigo mb-2"><Trophy className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{isLoading ? "—" : gradedAttempts.length}</div>
          <div className="nx-stat-label">{t('studentQuiz.statAttempts')}</div>
        </div>
        <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "120ms" }}>
          <div className="nx-stat-icon nx-accent-emerald mb-2"><Percent className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{isLoading ? "—" : avgScore != null ? `${avgScore}%` : "—"}</div>
          <div className="nx-stat-label">{t('studentQuiz.statAvgScore')}</div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="nx-card p-5 animate-pulse h-24" />
          ))}
        </div>
      ) : !data?.quizzes.length ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
          <Sparkles className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>
            {t('studentQuiz.noActiveQuiz')}
          </p>
          <p className="text-xs" style={{ color: "hsl(var(--nx-t4))" }}>
            {t('studentQuiz.noActiveQuizDesc')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.quizzes.map((q: any, i: number) => {
            const att = attemptsByQuiz.get(q.id) ?? [];
            const inProg = att.find((a: any) => a.status === "in_progress");
            const best = att
              .filter((a: any) => a.status === "graded")
              .sort((a: any, b: any) => (b.percent ?? 0) - (a.percent ?? 0))[0];
            const used = att.filter((a: any) => a.status !== "in_progress").length;
            const canStart = used < q.max_attempts || inProg;

            return (
              <div
                key={q.id}
                className="nx-card p-5 flex items-center justify-between gap-4 flex-wrap nx-fade-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <p className="font-bold text-[14px]" style={{ color: "hsl(var(--nx-t1))" }}>
                      {q.title}
                    </p>
                    {q.subjects?.code && (
                      <span className="nx-badge nx-badge-indigo">{q.subjects.code}</span>
                    )}
                    {inProg && (
                      <span className="nx-badge nx-badge-amber">{t('studentQuiz.inProgress')}</span>
                    )}
                  </div>
                  {q.description && (
                    <p className="text-[12px] line-clamp-1 mb-2" style={{ color: "hsl(var(--nx-t3))" }}>
                      {q.description}
                    </p>
                  )}
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>
                      <FileText className="h-3 w-3" />{q.total_questions} {t('studentQuiz.questions')}
                    </span>
                    <span className="flex items-center gap-1 text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>
                      <Clock className="h-3 w-3" />{q.time_limit_min} {t('studentQuiz.minutes')}
                    </span>
                    <span className="text-[11px] uppercase font-mono" style={{ color: "hsl(var(--nx-t4))" }}>
                      {q.language}
                    </span>
                  </div>
                  {best && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>{t('studentQuiz.best')}:</span>
                      <span
                        className="text-[12px] font-bold"
                        style={{ color: best.is_passed ? "hsl(var(--nx-emerald))" : "hsl(var(--nx-rose))" }}
                      >
                        {best.percent}%
                      </span>
                      <span className="text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>
                        · {used}/{q.max_attempts} {t('studentQuiz.attempts')}
                      </span>
                    </div>
                  )}
                </div>

                <Link
                  to={canStart ? `/student/quizzes/${q.id}/play` : "#"}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-xl text-[12px] font-bold transition-all duration-200 flex-shrink-0",
                    canStart
                      ? "text-white"
                      : "opacity-40 cursor-not-allowed"
                  )}
                  style={canStart ? { background: "var(--gradient-primary)", boxShadow: "0 4px 14px hsl(262 83% 58% / 0.3)" } : { background: "hsl(var(--nx-overlay))", color: "hsl(var(--nx-t3))" }}
                  onClick={!canStart ? (e) => e.preventDefault() : undefined}
                >
                  {inProg
                    ? <><RotateCcw className="h-3.5 w-3.5" /> {t('studentQuiz.continueBtn')}</>
                    : <><Play className="h-3.5 w-3.5" /> {t('studentQuiz.startBtn')}</>
                  }
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
