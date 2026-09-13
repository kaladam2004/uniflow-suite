import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Loader2, Send, Clock, CheckCircle2, XCircle, Users, Trophy, Crown, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Phase = "waiting" | "question" | "results" | "finished";

export default function StudentLiveSessionPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [session, setSession] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [myParticipantId, setMyParticipantId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState<any>(null);
  const [answered, setAnswered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ is_correct: boolean; points_earned: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const lastQuestionIdRef = useRef<string | null>(null);

  // Initial load: session row + full roster + which participant row is mine
  useEffect(() => {
    if (!sessionId || !user) return;
    (async () => {
      const { data: s, error } = await (supabase as any).from("live_sessions").select("*").eq("id", sessionId).maybeSingle();
      if (error || !s) { toast.error("Дарси зинда ёфт нашуд"); navigate("/student/quizzes"); return; }
      setSession(s);

      const { data: student } = await supabase.from("students").select("id").eq("user_id", user.id).maybeSingle();
      const { data: rows } = await (supabase as any).from("live_session_participants").select("*").eq("session_id", sessionId);
      setParticipants(rows ?? []);
      const mine = (rows ?? []).find((p: any) => p.student_id === student?.id);
      if (mine) setMyParticipantId(mine.id);
    })();
  }, [sessionId, user, navigate]);

  // Realtime: session state + roster, delta-applied (not refetched), matching
  // this codebase's one existing Realtime pattern (SuperAdminDashboard.tsx).
  useEffect(() => {
    if (!sessionId) return;
    const sessionCh = supabase
      .channel(`live-session-${sessionId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "live_sessions", filter: `id=eq.${sessionId}` }, (payload) => {
        setSession(payload.new);
        setAnswered(false);
        setFeedback(null);
        setAnswerDraft(null);
      })
      .subscribe();

    const rosterCh = supabase
      .channel(`live-session-roster-${sessionId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "live_session_participants", filter: `session_id=eq.${sessionId}` }, (payload) => {
        setParticipants((prev) => {
          if (payload.eventType === "INSERT") return [...prev, payload.new];
          if (payload.eventType === "UPDATE") return prev.map((p) => (p.id === (payload.new as any).id ? payload.new : p));
          if (payload.eventType === "DELETE") return prev.filter((p) => p.id !== (payload.old as any).id);
          return prev;
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(sessionCh);
      supabase.removeChannel(rosterCh);
    };
  }, [sessionId]);

  const phase: Phase = (session?.status as Phase) ?? "waiting";

  const { data: question } = useQuery({
    queryKey: ["live-question", sessionId, session?.current_question_index, session?.status],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_live_question_public", { p_session_id: sessionId });
      if (error) throw error;
      return data as any;
    },
    enabled: !!sessionId && (phase === "question" || phase === "results"),
  });

  // Reset the answer draft only when a genuinely new question appears.
  useEffect(() => {
    if (question?.id && question.id !== lastQuestionIdRef.current) {
      lastQuestionIdRef.current = question.id;
      setAnswerDraft(null);
      setAnswered(false);
      setFeedback(null);
    }
  }, [question?.id]);

  // Countdown derived from the server timestamp, never a client-local timer.
  useEffect(() => {
    if (phase !== "question" || !question?.current_question_started_at) { setTimeLeft(null); return; }
    const startMs = new Date(question.current_question_started_at).getTime();
    const limitMs = (question.time_per_question_sec ?? 30) * 1000;
    const tick = () => setTimeLeft(Math.max(0, Math.ceil((startMs + limitMs - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [phase, question?.current_question_started_at, question?.time_per_question_sec]);

  const handleSubmit = async () => {
    if (!question || answered || submitting) return;
    setSubmitting(true);
    try {
      const startMs = new Date(question.current_question_started_at).getTime();
      const responseTimeMs = Math.max(0, Date.now() - startMs);
      const { data, error } = await supabase.functions.invoke("grade-live-answer", {
        body: { session_id: sessionId, question_id: question.id, answer_payload: answerDraft ?? {}, response_time_ms: responseTimeMs },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setAnswered(true);
      setFeedback({ is_correct: !!data.is_correct, points_earned: Number(data.points_earned) || 0 });
      qc.invalidateQueries({ queryKey: ["live-question", sessionId] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато");
    } finally {
      setSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--nx-t3))" }} />
      </div>
    );
  }

  const sortedParticipants = [...participants].sort((a, b) => b.score - a.score);
  const myRank = sortedParticipants.findIndex((p) => p.id === myParticipantId) + 1;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between nx-fade-up">
        <Link to="/student/quizzes" className="flex items-center gap-2 text-[12px] font-semibold" style={{ color: "hsl(var(--nx-t3))" }}>
          <ArrowLeft className="h-4 w-4" />Баргардон
        </Link>
        <span
          className="inline-flex items-center gap-1.5 text-[15px] font-black px-3.5 py-1.5 rounded-xl tracking-[0.15em]"
          style={{ background: "hsl(0 84% 55% / 0.1)", color: "hsl(0 84% 45%)" }}
        >
          <Radio className="h-4 w-4" />{session.session_code}
        </span>
      </div>

      {phase === "waiting" && (
        <div className="nx-card p-8 text-center space-y-4 nx-fade-up">
          <div className="w-14 h-14 mx-auto rounded-2xl nx-accent-violet flex items-center justify-center">
            <Users className="h-6 w-6" />
          </div>
          <p className="text-fluid-lg font-black" style={{ color: "hsl(var(--nx-t1))" }}>Мунтазири оғози омӯзгор...</p>
          <p className="text-[12px]" style={{ color: "hsl(var(--nx-t4))" }}>{participants.length} донишҷӯ ҳамроҳ шуд</p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {participants.map((p) => (
              <span key={p.id} className="nx-badge nx-badge-indigo">{p.display_name}</span>
            ))}
          </div>
        </div>
      )}

      {phase === "question" && question && (
        <div className="space-y-4 nx-fade-up">
          <div className="flex items-center justify-between">
            <span className="text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>Савол {question.question_index + 1} аз {session.total_questions}</span>
            {timeLeft !== null && (
              <span className={cn("nx-badge gap-1", timeLeft <= 5 ? "nx-badge-rose" : "nx-badge-indigo")}>
                <Clock className="h-3 w-3" />{timeLeft}с
              </span>
            )}
          </div>
          <div className="nx-card p-5">
            <p className="text-[15px] font-bold leading-relaxed mb-4" style={{ color: "hsl(var(--nx-t1))" }}>{question.question_text}</p>
            {answered ? (
              <div className="p-5 rounded-xl text-center" style={{ background: feedback?.is_correct ? "hsl(var(--nx-emerald)/0.1)" : "hsl(var(--nx-rose)/0.1)" }}>
                {feedback?.is_correct
                  ? <CheckCircle2 className="h-8 w-8 mx-auto mb-2" style={{ color: "hsl(var(--nx-emerald))" }} />
                  : <XCircle className="h-8 w-8 mx-auto mb-2" style={{ color: "hsl(var(--nx-rose))" }} />}
                <p className="font-bold text-[14px]" style={{ color: feedback?.is_correct ? "hsl(var(--nx-emerald))" : "hsl(var(--nx-rose))" }}>
                  {feedback?.is_correct ? `Дуруст! +${feedback.points_earned} балл` : "Нодуруст"}
                </p>
                <p className="text-[11px] mt-1" style={{ color: "hsl(var(--nx-t4))" }}>Мунтазири саволи навбатӣ...</p>
              </div>
            ) : (
              <LiveQuestionInput question={question} value={answerDraft} onChange={setAnswerDraft} />
            )}
          </div>
          {!answered && (
            <button
              className="nx-btn-primary w-full justify-center disabled:opacity-50"
              onClick={handleSubmit}
              disabled={submitting || answerDraft == null || (timeLeft ?? 1) <= 0}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Ҷавоб додан
            </button>
          )}
        </div>
      )}

      {(phase === "results" || phase === "finished") && (
        <div className="space-y-4 nx-fade-up">
          {phase === "finished" && (
            <div className="nx-card p-6 text-center">
              <Trophy className="h-9 w-9 mx-auto mb-2" style={{ color: "hsl(var(--nx-amber))" }} />
              <p className="text-fluid-lg font-black" style={{ color: "hsl(var(--nx-t1))" }}>Дарс хотима ёфт</p>
              {myRank > 0 && <p className="text-[12px] mt-1" style={{ color: "hsl(var(--nx-t4))" }}>Ҷои шумо: {myRank} аз {sortedParticipants.length}</p>}
            </div>
          )}
          <div className="nx-card p-5">
            <p className="text-[12px] font-bold uppercase tracking-wide mb-3" style={{ color: "hsl(var(--nx-t4))" }}>Рейтинг</p>
            <div className="space-y-2">
              {sortedParticipants.map((p, i) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl"
                  style={p.id === myParticipantId ? { background: "hsl(var(--nx-indigo)/0.08)", border: "1px solid hsl(var(--nx-indigo)/0.3)" } : { background: "hsl(var(--nx-overlay))" }}
                >
                  <span className="flex items-center gap-2 text-[13px] font-semibold" style={{ color: "hsl(var(--nx-t1))" }}>
                    {i === 0 ? <Crown className="h-4 w-4" style={{ color: "hsl(var(--nx-amber))" }} /> : <span className="w-4 text-center text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>{i + 1}</span>}
                    {p.display_name}
                  </span>
                  <span className="text-[13px] font-black tabular-nums" style={{ color: "hsl(var(--nx-t1))" }}>{p.score}</span>
                </div>
              ))}
            </div>
          </div>
          {phase === "finished" && (
            <button className="nx-btn-primary w-full justify-center" onClick={() => navigate("/student/quizzes")}>
              Бозгашт ба тестҳо
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function LiveQuestionInput({ question, value, onChange }: { question: any; value: any; onChange: (v: any) => void }) {
  const type = question.question_type;
  const payload = question.payload ?? {};

  if (type === "mcq") {
    const opts: string[] = payload.options ?? [];
    const sel = value?.selected_index;
    return (
      <div className="space-y-2">
        {opts.map((o, i) => (
          <label
            key={i}
            className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200"
            style={sel === i
              ? { border: "1px solid hsl(var(--nx-indigo)/0.5)", background: "hsl(var(--nx-indigo)/0.08)" }
              : { border: "1px solid hsl(var(--nx-line))", background: "transparent" }}
          >
            <input type="radio" name={`live-q-${question.id}`} checked={sel === i} onChange={() => onChange({ selected_index: i })} className="h-4 w-4 accent-[hsl(239,84%,60%)]" />
            <span className="text-[13px] font-medium" style={{ color: sel === i ? "hsl(var(--nx-indigo))" : "hsl(var(--nx-t2))" }}>
              {String.fromCharCode(65 + i)}. {o}
            </span>
          </label>
        ))}
      </div>
    );
  }

  if (type === "true_false") {
    const sel = value?.selected_bool;
    return (
      <div className="grid grid-cols-2 gap-3">
        {[{ val: true, label: "Дуруст", icon: "✓" }, { val: false, label: "Нодуруст", icon: "✗" }].map((o) => (
          <label
            key={String(o.val)}
            className="flex items-center justify-center gap-2 p-4 rounded-xl cursor-pointer font-semibold"
            style={sel === o.val
              ? { border: "1px solid hsl(var(--nx-indigo)/0.5)", background: "hsl(var(--nx-indigo)/0.08)", color: "hsl(var(--nx-indigo))" }
              : { border: "1px solid hsl(var(--nx-line))", background: "transparent", color: "hsl(var(--nx-t2))" }}
          >
            <input type="radio" name={`live-q-${question.id}`} checked={sel === o.val} onChange={() => onChange({ selected_bool: o.val })} className="sr-only" />
            <span className="text-lg">{o.icon}</span><span className="text-[13px]">{o.label}</span>
          </label>
        ))}
      </div>
    );
  }

  if (type === "short_answer") {
    return (
      <Input
        placeholder="Ҷавоби худро нависед..."
        value={value?.text ?? ""}
        onChange={(e) => onChange({ text: e.target.value })}
        autoFocus
        className="bg-transparent"
        style={{ borderColor: "hsl(var(--nx-line))", color: "hsl(var(--nx-t1))" }}
      />
    );
  }

  if (type === "drag_drop" && payload.mode === "ordering") {
    return <LiveOrderingInput items={payload.items ?? []} value={value} onChange={onChange} />;
  }
  if (type === "drag_drop" && payload.mode === "matching") {
    return <LiveMatchingInput lefts={payload.lefts ?? []} rights={payload.rights ?? []} value={value} onChange={onChange} />;
  }
  return null;
}

function LiveOrderingInput({ items, value, onChange }: { items: string[]; value: any; onChange: (v: any) => void }) {
  const [order, setOrder] = useState<string[]>(() => (Array.isArray(value?.order) ? value.order : items));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => { onChange({ mode: "ordering", order }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [order]);

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (over && active.id !== over.id) {
      setOrder((prev) => arrayMove(prev, prev.indexOf(String(active.id)), prev.indexOf(String(over.id))));
    }
  };

  return (
    <div>
      <p className="text-[11px] mb-2" style={{ color: "hsl(var(--nx-t4))" }}>Ҷузъҳоро бо тартиби дуруст ҷобаҷо кунед:</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {order.map((it, idx) => <LiveSortableItem key={it} id={it} label={`${idx + 1}. ${it}`} />)}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function LiveSortableItem({ id, label }: { id: string; label: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1, background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t2))" }}
      {...attributes} {...listeners}
      className="p-3 rounded-xl cursor-grab active:cursor-grabbing select-none text-[13px] font-medium"
    >
      ⋮⋮ {label}
    </div>
  );
}

function LiveMatchingInput({ lefts, rights, value, onChange }: { lefts: string[]; rights: string[]; value: any; onChange: (v: any) => void }) {
  const [assignment, setAssignment] = useState<Record<string, string>>(() => {
    if (value?.pairs) {
      const m: Record<string, string> = {};
      for (const p of value.pairs) m[p.left] = p.right;
      return m;
    }
    return {};
  });

  useEffect(() => {
    onChange({ mode: "matching", pairs: lefts.map((l) => ({ left: l, right: assignment[l] ?? "" })) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment]);

  return (
    <div className="space-y-3">
      <p className="text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>Барои ҳар чап ҷонибро як рост интихоб кунед:</p>
      {lefts.map((l) => (
        <div key={l} className="flex items-center gap-2">
          <div className="flex-1 p-2 rounded-xl text-[13px] font-medium" style={{ background: "hsl(var(--nx-overlay))", color: "hsl(var(--nx-t2))" }}>{l}</div>
          <span style={{ color: "hsl(var(--nx-t4))" }}>→</span>
          <select
            className="flex-1 p-2 rounded-xl text-[13px] bg-transparent"
            style={{ border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t1))" }}
            value={assignment[l] ?? ""}
            onChange={(e) => setAssignment((p) => ({ ...p, [l]: e.target.value }))}
          >
            <option value="">— интихоб —</option>
            {rights.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}
