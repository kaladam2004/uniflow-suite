import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, ArrowRight, Loader2, Send, Clock, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export default function StudentQuizPlayPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const { data: quiz } = useQuery({
    queryKey: ["play-quiz", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("*")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: questions } = useQuery({
    queryKey: ["play-questions", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_set_questions")
        .select("id, position, question_type, question_text, payload, points")
        .eq("quiz_set_id", id!)
        .order("position");
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!id,
  });

  // Start attempt on load
  useEffect(() => {
    if (!quiz || !user || attemptId) return;
    (async () => {
      const { data: student } = await supabase
        .from("students")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!student) {
        toast.error(t('studentQuiz.profileNotFound'));
        return;
      }
      const { data: existing } = await supabase
        .from("quiz_attempts")
        .select("id, status")
        .eq("quiz_set_id", quiz.id)
        .eq("student_id", student.id)
        .order("attempt_number", { ascending: false })
        .limit(1);

      if (existing?.[0]?.status === "in_progress") {
        setAttemptId(existing[0].id);
        return;
      }

      const nextNum = (existing?.[0] ? 1 : 0) + 1;
      const { data: created, error } = await supabase
        .from("quiz_attempts")
        .insert({
          quiz_set_id: quiz.id,
          student_id: student.id,
          attempt_number: nextNum,
        })
        .select()
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setAttemptId(created.id);
    })();
  }, [quiz, user, attemptId]);

  // Timer
  useEffect(() => {
    if (!quiz?.time_limit_min) return;
    setTimeLeft(quiz.time_limit_min * 60);
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s === null) return null;
        if (s <= 1) {
          clearInterval(t);
          handleSubmit(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [quiz?.time_limit_min]);

  const setAnswer = (qId: string, payload: any) => {
    setAnswers((p) => ({ ...p, [qId]: payload }));
  };

  const handleSubmit = async (autoForce = false) => {
    if (submitting || !attemptId || !questions) return;
    if (!autoForce && Object.keys(answers).length < questions.length) {
      if (!(await confirmDialog(`Шумо ба ${questions.length - Object.keys(answers).length} савол ҷавоб надодед. Идома?`))) return;
    }
    setSubmitting(true);
    try {
      // Persist all answers
      const rows = questions.map((q: any) => ({
        attempt_id: attemptId,
        question_id: q.id,
        answer_payload: answers[q.id] ?? {},
      }));
      // delete old + insert (upsert by unique constraint)
      for (const r of rows) {
        await supabase.from("quiz_attempt_answers").upsert(r, { onConflict: "attempt_id,question_id" });
      }
      await supabase
        .from("quiz_attempts")
        .update({ status: "submitted", submitted_at: new Date().toISOString() })
        .eq("id", attemptId);

      const { data, error } = await supabase.functions.invoke("ai-quiz-grade", {
        body: { attempt_id: attemptId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setResult(data);
      toast.success(t('studentQuiz.resultChecked'));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!quiz || !questions) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (result) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {result.is_passed ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <XCircle className="h-6 w-6 text-red-600" />
              )}
              {result.is_passed ? "Қабул шуд!" : "Қабул нашуд"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 bg-muted rounded">
                <p className="text-xs text-muted-foreground">Балл</p>
                <p className="text-2xl font-bold">{result.score} / {result.max_score}</p>
              </div>
              <div className="p-4 bg-muted rounded">
                <p className="text-xs text-muted-foreground">Фоиз</p>
                <p className="text-2xl font-bold">{result.percent}%</p>
              </div>
              <div className="p-4 bg-muted rounded">
                <p className="text-xs text-muted-foreground">Дараҷа</p>
                <p className="text-2xl font-bold">{result.is_passed ? "✓" : "✗"}</p>
              </div>
            </div>
            <Button className="w-full" onClick={() => navigate("/student/quizzes")}>
              Бозгашт ба тестҳо
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const current = questions[currentIdx];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/student/quizzes"><ArrowLeft className="h-4 w-4 mr-2" />Баргардон</Link>
        </Button>
        {timeLeft !== null && (
          <Badge variant={timeLeft < 60 ? "destructive" : "secondary"} className="gap-1">
            <Clock className="h-3 w-3" />
            {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
          </Badge>
        )}
      </div>

      <div>
        <div className="flex justify-between text-xs text-muted-foreground mb-1">
          <span>Савол {currentIdx + 1} аз {questions.length}</span>
          <span>{Object.keys(answers).length} ҷавобшуда</span>
        </div>
        <Progress value={((currentIdx + 1) / questions.length) * 100} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold leading-relaxed">
            {current.question_text}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <QuestionInput
            question={current}
            value={answers[current.id]}
            onChange={(v) => setAnswer(current.id, v)}
          />
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          disabled={currentIdx === 0}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />Қаблӣ
        </Button>
        {currentIdx < questions.length - 1 ? (
          <Button onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}>
            Навбатӣ<ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        ) : (
          <Button onClick={() => handleSubmit(false)} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
            Супоридан
          </Button>
        )}
      </div>
    </div>
  );
}

function QuestionInput({
  question,
  value,
  onChange,
}: {
  question: any;
  value: any;
  onChange: (v: any) => void;
}) {
  const { t } = useTranslation();
  if (question.question_type === "mcq") {
    const opts: string[] = question.payload?.options ?? [];
    const sel = value?.selected_index;
    return (
      <div className="space-y-2">
        {opts.map((o, i) => (
          <label
            key={i}
            className={`flex items-center gap-3 p-3 rounded border cursor-pointer transition ${
              sel === i ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
            }`}
          >
            <input
              type="radio"
              name={`q-${question.id}`}
              checked={sel === i}
              onChange={() => onChange({ selected_index: i })}
              className="h-4 w-4"
            />
            <span className="text-sm">{String.fromCharCode(65 + i)}. {o}</span>
          </label>
        ))}
      </div>
    );
  }

  if (question.question_type === "true_false") {
    const sel = value?.selected_bool;
    return (
      <div className="grid grid-cols-2 gap-3">
        {[
          { val: true, label: t('studentQuiz.correct'), icon: "✓" },
          { val: false, label: t('studentQuiz.incorrect'), icon: "✗" },
        ].map((o) => (
          <label
            key={String(o.val)}
            className={`flex items-center justify-center gap-2 p-4 rounded border cursor-pointer transition ${
              sel === o.val ? "border-primary bg-primary/5 font-medium" : "border-border hover:bg-muted/50"
            }`}
          >
            <input
              type="radio"
              name={`q-${question.id}`}
              checked={sel === o.val}
              onChange={() => onChange({ selected_bool: o.val })}
              className="sr-only"
            />
            <span className="text-lg">{o.icon}</span>
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    );
  }

  if (question.question_type === "short_answer") {
    return (
      <Input
        placeholder="Ҷавоби худро нависед..."
        value={value?.text ?? ""}
        onChange={(e) => onChange({ text: e.target.value })}
        autoFocus
      />
    );
  }

  if (question.question_type === "drag_drop") {
    if (question.payload?.mode === "ordering") {
      return <OrderingInput question={question} value={value} onChange={onChange} />;
    }
    return <MatchingInput question={question} value={value} onChange={onChange} />;
  }

  return null;
}

function OrderingInput({ question, value, onChange }: any) {
  const correctOrder: string[] = question.payload?.correct_order ?? [];
  const [items, setItems] = useState<string[]>(() => {
    if (value?.order && Array.isArray(value.order)) return value.order;
    // shuffle initially
    return [...correctOrder].sort(() => Math.random() - 0.5);
  });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    onChange({ mode: "ordering", order: items });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (over && active.id !== over.id) {
      setItems((prev) => {
        const oldIdx = prev.indexOf(String(active.id));
        const newIdx = prev.indexOf(String(over.id));
        return arrayMove(prev, oldIdx, newIdx);
      });
    }
  };

  return (
    <div>
      <p className="text-xs text-muted-foreground mb-2">Ҷузъҳоро бо тартиби дуруст ҷобаҷо кунед:</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {items.map((it, idx) => (
              <SortableItem key={it} id={it} label={`${idx + 1}. ${it}`} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableItem({ id, label }: { id: string; label: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
      {...attributes}
      {...listeners}
      className="p-3 bg-card border rounded cursor-grab active:cursor-grabbing select-none text-sm hover:border-primary"
    >
      ⋮⋮ {label}
    </div>
  );
}

function MatchingInput({ question, value, onChange }: any) {
  const pairs: { left: string; right: string }[] = question.payload?.pairs ?? [];
  const lefts = pairs.map((p) => p.left);
  const rightsOrig = pairs.map((p) => p.right);
  const [shuffledRights] = useState(() => [...rightsOrig].sort(() => Math.random() - 0.5));
  const [assignment, setAssignment] = useState<Record<string, string>>(() => {
    if (value?.pairs) {
      const m: Record<string, string> = {};
      for (const p of value.pairs) m[p.left] = p.right;
      return m;
    }
    return {};
  });

  useEffect(() => {
    const out = lefts.map((l) => ({ left: l, right: assignment[l] ?? "" }));
    onChange({ mode: "matching", pairs: out });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment]);

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Барои ҳар чап ҷонибро як рост интихоб кунед:</p>
      {lefts.map((l) => (
        <div key={l} className="flex items-center gap-2">
          <div className="flex-1 p-2 bg-muted rounded text-sm">{l}</div>
          <span className="text-muted-foreground">→</span>
          <select
            className="flex-1 p-2 border rounded text-sm bg-background"
            value={assignment[l] ?? ""}
            onChange={(e) => setAssignment((p) => ({ ...p, [l]: e.target.value }))}
          >
            <option value="">— интихоб —</option>
            {shuffledRights.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}
