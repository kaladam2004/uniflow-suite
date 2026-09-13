import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { logAudit } from "@/lib/auditLog";
import {
  ArrowLeft, Loader2, Users, Play, ArrowRight, Flag, Crown, Radio,
  CheckCircle2, Trophy, Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function TeacherLiveSessionPage() {
  const { id: quizId, sessionId } = useParams<{ id: string; sessionId: string }>();
  const navigate = useNavigate();

  const [session, setSession] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [participants, setParticipants] = useState<any[]>([]);
  const [answers, setAnswers] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      const [{ data: s }, { data: parts }] = await Promise.all([
        (supabase as any).from("live_sessions").select("*").eq("id", sessionId).maybeSingle(),
        (supabase as any).from("live_session_participants").select("*").eq("session_id", sessionId),
      ]);
      if (!s) { toast.error("Дарс ёфт нашуд"); navigate(`/teacher/quizzes/${quizId}`); return; }
      setSession(s);
      setParticipants(parts ?? []);
      const { data: qs } = await supabase.from("quiz_set_questions").select("*").eq("quiz_set_id", s.quiz_set_id).order("position");
      setQuestions(qs ?? []);
    })();
  }, [sessionId, quizId, navigate]);

  useEffect(() => {
    if (!sessionId) return;
    const sessionCh = supabase
      .channel(`teacher-live-session-${sessionId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "live_sessions", filter: `id=eq.${sessionId}` }, (payload) => setSession(payload.new))
      .subscribe();

    const rosterCh = supabase
      .channel(`teacher-live-roster-${sessionId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "live_session_participants", filter: `session_id=eq.${sessionId}` }, (payload) => {
        setParticipants((prev) => {
          if (payload.eventType === "INSERT") return [...prev, payload.new];
          if (payload.eventType === "UPDATE") return prev.map((p) => (p.id === (payload.new as any).id ? payload.new : p));
          if (payload.eventType === "DELETE") return prev.filter((p) => p.id !== (payload.old as any).id);
          return prev;
        });
      })
      .subscribe();

    const answersCh = supabase
      .channel(`teacher-live-answers-${sessionId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_session_answers", filter: `session_id=eq.${sessionId}` }, (payload) => {
        setAnswers((prev) => [...prev, payload.new]);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(sessionCh);
      supabase.removeChannel(rosterCh);
      supabase.removeChannel(answersCh);
    };
  }, [sessionId]);

  const currentQuestion = questions[session?.current_question_index ?? -1] ?? null;
  const activeParticipants = participants.filter((p) => !p.kicked);
  const currentAnswers = useMemo(
    () => answers.filter((a) => a.question_index === session?.current_question_index),
    [answers, session?.current_question_index],
  );

  // Auto-advance once everyone has answered the live question.
  useEffect(() => {
    if (session?.status !== "question" || activeParticipants.length === 0) return;
    if (currentAnswers.length >= activeParticipants.length) {
      advance(session.current_question_index, "results");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAnswers.length, activeParticipants.length, session?.status]);

  // Countdown derived from the server timestamp, matching the student side —
  // shown on the teacher's own screen (often projected) so the class can see
  // how much time is left without the teacher having to announce it.
  useEffect(() => {
    if (session?.status !== "question" || !session?.current_question_started_at) { setTimeLeft(null); return; }
    const startMs = new Date(session.current_question_started_at).getTime();
    const limitMs = (session.time_per_question_sec ?? 30) * 1000;
    const tick = () => setTimeLeft(Math.max(0, Math.ceil((startMs + limitMs - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [session?.status, session?.current_question_started_at, session?.time_per_question_sec]);

  // Auto-advance to results once time actually runs out — previously the
  // question only ever ended when every participant had answered, so a
  // single student who never answers could stall the whole class forever.
  useEffect(() => {
    if (session?.status !== "question" || timeLeft !== 0) return;
    advance(session.current_question_index, "results");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, session?.status]);

  const advance = async (index: number, status: "question" | "results" | "waiting") => {
    if (!sessionId || busy) return;
    setBusy(true);
    try {
      const { error } = await (supabase as any).rpc("advance_live_session", { p_session_id: sessionId, p_index: index, p_status: status });
      if (error) throw error;
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
    } finally {
      setBusy(false);
    }
  };

  const handleStart = () => advance(0, "question");
  const handleNext = () => {
    const nextIndex = (session.current_question_index ?? -1) + 1;
    if (nextIndex >= questions.length) { handleFinish(); return; }
    advance(nextIndex, "question");
  };
  const handleShowResults = () => advance(session.current_question_index, "results");

  const handleFinish = async () => {
    if (!sessionId || busy) return;
    setBusy(true);
    try {
      const { error } = await (supabase as any).rpc("finish_live_session", { p_session_id: sessionId });
      if (error) throw error;
      logAudit({ action: "update", resource_type: "live_sessions", resource_id: sessionId, details: { status: "finished" } });
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return <div className="flex items-center justify-center py-24"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>;
  }

  const sortedParticipants = [...participants].sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          to={`/teacher/quizzes/${quizId}`}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium rounded-xl px-2 py-1 -ml-2 transition-colors hover:bg-[hsl(var(--accent))]"
          style={{ color: "hsl(var(--muted-foreground))" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Бозгашт
        </Link>
        <span
          className="inline-flex items-center gap-2 text-[20px] font-black px-5 py-2.5 rounded-xl tracking-[0.2em]"
          style={{ background: "hsl(0 84% 55% / 0.1)", color: "hsl(0 84% 45%)" }}
        >
          <Radio className="h-5 w-5" />{session.session_code}
        </span>
      </div>

      {session.status === "waiting" && (
        <div className="rounded-2xl p-10 text-center space-y-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-14 w-14 mx-auto rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Users className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <div>
            <p className="text-[22px] font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{participants.length} донишҷӯ ҳамроҳ шуд</p>
            <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Рамзи пайвастшавӣ — ба донишҷӯён диҳед:</p>
          </div>
          <p className="text-[64px] leading-none font-black tracking-[0.3em]" style={{ color: "hsl(0 84% 50%)" }}>
            {session.session_code}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {participants.map((p) => (
              <span key={p.id} className="text-[12px] font-semibold px-3 py-1.5 rounded-xl" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{p.display_name}</span>
            ))}
          </div>
          <Button size="lg" onClick={handleStart} disabled={busy || participants.length === 0} className="gap-2 rounded-xl">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Оғоз кардани дарс
          </Button>
        </div>
      )}

      {(session.status === "question" || session.status === "results") && currentQuestion && (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-4">
            <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Савол {session.current_question_index + 1} аз {questions.length}
                </span>
                <div className="flex items-center gap-2">
                  {session.status === "question" && timeLeft !== null && (
                    <span
                      className={cn("inline-flex items-center gap-1 text-[13px] font-black px-2.5 py-1 rounded-lg")}
                      style={{ background: timeLeft <= 5 ? "hsl(0 84% 55% / 0.12)" : "hsl(var(--muted))", color: timeLeft <= 5 ? "hsl(0 84% 45%)" : "hsl(var(--foreground))" }}
                    >
                      <Clock className="h-3.5 w-3.5" />{timeLeft}с
                    </span>
                  )}
                  <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    {currentAnswers.length}/{activeParticipants.length} ҷавоб доданд
                  </span>
                </div>
              </div>
              <p className="text-[16px] font-bold leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>{currentQuestion.question_text}</p>

              {/* While the question is live (often on a projector), no per-option
                  counts/percentages are shown — that would hand the room a live
                  hint toward whichever option is leading. The breakdown, and
                  which option was correct, only appears once results are shown. */}
              {(currentQuestion.question_type === "mcq" || currentQuestion.question_type === "true_false") && (
                <div className="mt-4 space-y-2">
                  {(currentQuestion.question_type === "mcq" ? currentQuestion.payload?.options ?? [] : ["Дуруст", "Нодуруст"]).map((label: string, i: number) => {
                    if (session.status !== "results") {
                      return (
                        <div key={i} className="px-3 py-2.5 rounded-xl text-[13px] font-semibold" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                          {label}
                        </div>
                      );
                    }
                    const isCorrect = currentQuestion.question_type === "mcq"
                      ? i === currentQuestion.payload?.correct_index
                      : (i === 0) === currentQuestion.payload?.correct_bool;
                    const count = currentAnswers.filter((a) =>
                      currentQuestion.question_type === "mcq" ? a.answer_payload?.selected_index === i : a.answer_payload?.selected_bool === (i === 0)
                    ).length;
                    const pct = currentAnswers.length ? Math.round((count / currentAnswers.length) * 100) : 0;
                    return (
                      <div key={i} className="rounded-xl overflow-hidden relative" style={{ border: "1px solid hsl(var(--border))" }}>
                        <div
                          className="absolute inset-y-0 left-0 transition-all duration-500"
                          style={{ width: `${pct}%`, background: isCorrect ? "hsl(160 70% 36% / 0.25)" : "hsl(var(--muted))" }}
                        />
                        <div className="relative flex items-center justify-between px-3 py-2.5 text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                          <span className="flex items-center gap-1.5">
                            {isCorrect && <CheckCircle2 className="h-3.5 w-3.5" style={{ color: "hsl(160 68% 30%)" }} />}
                            {label}
                          </span>
                          <span>{count} · {pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {(currentQuestion.question_type === "short_answer" || currentQuestion.question_type === "drag_drop") && session.status === "results" && (
                <p className="mt-4 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {currentAnswers.filter((a) => a.is_correct).length} аз {currentAnswers.length} дуруст ҷавоб доданд
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              {session.status === "question" && (
                <Button variant="outline" onClick={handleShowResults} disabled={busy} className="gap-1.5 rounded-xl">Натиҷаро нишон диҳед</Button>
              )}
              {session.status === "results" && (
                <Button onClick={handleNext} disabled={busy} className="gap-1.5 rounded-xl">
                  {session.current_question_index + 1 >= questions.length
                    ? <><Flag className="h-4 w-4" />Хотима додан</>
                    : <>Саволи навбатӣ<ArrowRight className="h-4 w-4" /></>}
                </Button>
              )}
            </div>
          </div>

          <Leaderboard participants={sortedParticipants} />
        </div>
      )}

      {session.status === "finished" && (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2 rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <Trophy className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(38 92% 50%)" }} />
            <p className="text-[20px] font-black" style={{ color: "hsl(var(--foreground))" }}>Дарс хотима ёфт</p>
            <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{participants.length} донишҷӯ иштирок кард</p>
          </div>
          <Leaderboard participants={sortedParticipants} />
        </div>
      )}
    </div>
  );
}

function Leaderboard({ participants }: { participants: any[] }) {
  return (
    <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <p className="text-[11px] font-bold uppercase tracking-wide mb-3 px-1" style={{ color: "hsl(var(--muted-foreground))" }}>Рейтинг</p>
      <div className="space-y-1.5">
        {participants.map((p, i) => (
          <div key={p.id} className="flex items-center justify-between px-3 py-2 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)" }}>
            <span className="flex items-center gap-2 text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              {i === 0 ? <Crown className="h-3.5 w-3.5" style={{ color: "hsl(38 92% 50%)" }} /> : <span className="w-3.5 text-center text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</span>}
              {p.display_name}
            </span>
            <span className="text-[12.5px] font-black tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{p.score}</span>
          </div>
        ))}
        {participants.length === 0 && (
          <p className="text-[12px] text-center py-4" style={{ color: "hsl(var(--muted-foreground))" }}>Иштирокчӣ нест</p>
        )}
      </div>
    </div>
  );
}
