import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Loader2, ArrowLeft, Send, Sparkles, CheckCircle2, HelpCircle, Clock,
  Target, Globe, ListChecks, ToggleLeft, Type as TypeIcon, Shuffle,
  Lightbulb, FileQuestion, Check, X, Radio,
} from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";

const TYPE_LABELS: Record<string, string> = {
  mcq: "MCQ",
  true_false: "Дуруст / Нодуруст",
  short_answer: "Ҷавоби кӯтоҳ",
  drag_drop: "Drag & Drop",
};

const TYPE_PAL: Record<string, { bg: string; color: string; icon: typeof ListChecks }> = {
  mcq:          { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", icon: ListChecks },
  true_false:   { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", icon: ToggleLeft },
  short_answer: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", icon: TypeIcon },
  drag_drop:    { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", icon: Shuffle },
};
const typeA = (t: string) => TYPE_PAL[t] ?? TYPE_PAL.mcq;

export default function TeacherQuizDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  // Shared with /test-center/quizzes/:id (test_center_admin) — keep the
  // back link within the current prefix, matching TeacherQuizListPage /
  // TeacherQuizBuilderPage.
  const basePath = location.pathname.startsWith("/test-center") ? "/test-center" : "/teacher";

  const { data: quiz, isLoading } = useQuery({
    queryKey: ["quiz-set", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("*, groups(code,name), subjects(code,name_tg,name_ru)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: questions } = useQuery({
    queryKey: ["quiz-questions", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_set_questions")
        .select("*")
        .eq("quiz_set_id", id!)
        .order("position");
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!id,
  });

  const publishMut = useMutation({
    mutationFn: async () => {
      if (!questions?.length) throw new Error("Нашр мумкин нест — саволҳо ҳанӯз тавлид нашудаанд");
      const { error } = await supabase
        .from("quiz_sets")
        .update({ status: "published", published_at: new Date().toISOString() })
        .eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Тест нашр шуд");
      qc.invalidateQueries({ queryKey: ["quiz-set", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const startLiveMut = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase as any).rpc("start_live_session", { p_quiz_set_id: id! });
      if (error) throw error;
      return data as any;
    },
    onSuccess: (session) => {
      logAudit({ action: "create", resource_type: "live_sessions", resource_id: session.id, details: { quiz_set_id: id, session_code: session.session_code } });
      navigate(`${basePath}/quizzes/${id}/live/${session.id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const regenMut = useMutation({
    mutationFn: async () => {
      toast.info("Тавлиди такрорӣ...");
      const { data, error } = await supabase.functions.invoke("ai-quiz-generate", {
        body: { quiz_set_id: id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success("Аз нав тавлид шуд");
      qc.invalidateQueries({ queryKey: ["quiz-questions", id] });
      qc.invalidateQueries({ queryKey: ["quiz-set", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
      </div>
    );
  }
  if (!quiz) {
    return (
      <div className="py-24 flex flex-col items-center gap-4">
        <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
          <FileQuestion className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
        </div>
        <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тест ёфт нашуд</p>
      </div>
    );
  }

  const stats = [
    { icon: HelpCircle, label: "Саволҳо",     value: quiz.total_questions,          color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { icon: Clock,      label: "Вақт",        value: `${quiz.time_limit_min} дақ`,  color: "hsl(38  84% 38%)", bg: "hsl(38  92% 50% / 0.12)" },
    { icon: Target,     label: "Балли қабул", value: `${quiz.passing_score}%`,      color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { icon: Globe,      label: "Забон",       value: quiz.language.toUpperCase(),   color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">

      {/* Back link */}
      <Link
        to={`${basePath}/quizzes`}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium rounded-xl px-2 py-1 -ml-2 transition-colors hover:bg-[hsl(var(--accent))]"
        style={{ color: "hsl(var(--muted-foreground))" }}
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Бозгашт ба тестҳо
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{quiz.title}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {quiz.description ?? "Пешнамоиши саволҳои тавлидшуда"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {quiz.status !== "published" && (quiz.status === "ready" || quiz.status === "draft") && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => regenMut.mutate()}
              disabled={regenMut.isPending}
              className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl"
            >
              {regenMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Аз нав тавлид кун
            </Button>
          )}
          {quiz.status === "ready" && (
            <Button
              size="sm"
              onClick={() => publishMut.mutate()}
              disabled={publishMut.isPending}
              className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl"
            >
              {publishMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Нашр кардан
            </Button>
          )}
          {quiz.status === "published" && (
            <>
              <span
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-xl flex-shrink-0"
                style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />Нашршуда
              </span>
              <Button
                size="sm"
                onClick={() => startLiveMut.mutate()}
                disabled={startLiveMut.isPending}
                className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl"
                style={{ background: "hsl(350 80% 55%)", color: "#fff" }}
              >
                {startLiveMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
                Дарси зинда сар кунед
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
          >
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

      {/* Questions */}
      {!questions?.length ? (
        <div className="py-16 flex flex-col items-center gap-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-14 w-14 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <FileQuestion className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз савол нест</p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q: any, idx: number) => {
            const ta = typeA(q.question_type);
            const TypeBadgeIcon = ta.icon;
            return (
              <div
                key={q.id}
                className="rounded-2xl overflow-hidden"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              >
                <div
                  className="flex items-start justify-between gap-3 px-4 py-3"
                  style={{ borderBottom: "1px solid hsl(var(--border))" }}
                >
                  <p className="text-[13px] font-semibold flex items-start gap-2.5 min-w-0" style={{ color: "hsl(var(--foreground))" }}>
                    <span
                      className="inline-flex items-center justify-center h-6 w-6 rounded-lg text-[11px] font-bold flex-shrink-0"
                      style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                    >
                      {idx + 1}
                    </span>
                    <span className="pt-0.5">{q.question_text}</span>
                  </p>
                  <span
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-1 rounded-lg flex-shrink-0"
                    style={{ background: ta.bg, color: ta.color }}
                  >
                    <TypeBadgeIcon className="h-3 w-3" />{TYPE_LABELS[q.question_type]}
                  </span>
                </div>

                <div className="px-4 py-3 text-[13px]">
                  {q.question_type === "mcq" && (
                    <ul className="space-y-1.5">
                      {(q.payload?.options ?? []).map((o: string, i: number) => {
                        const correct = i === q.payload?.correct_index;
                        return (
                          <li
                            key={i}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-[12.5px]"
                            style={correct
                              ? { background: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 26%)", fontWeight: 600 }
                              : { background: "hsl(var(--muted)/0.4)", color: "hsl(var(--foreground))" }}
                          >
                            {correct && <Check className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(160 68% 30%)" }} />}
                            {String.fromCharCode(65 + i)}. {o}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {q.question_type === "true_false" && (
                    <div className="flex gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px]"
                        style={q.payload?.correct_bool === true
                          ? { background: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 26%)", fontWeight: 600 }
                          : { background: "hsl(var(--muted)/0.4)", color: "hsl(var(--foreground))" }}
                      >
                        <Check className="h-3.5 w-3.5" /> Дуруст
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px]"
                        style={q.payload?.correct_bool === false
                          ? { background: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 26%)", fontWeight: 600 }
                          : { background: "hsl(var(--muted)/0.4)", color: "hsl(var(--foreground))" }}
                      >
                        <X className="h-3.5 w-3.5" /> Нодуруст
                      </span>
                    </div>
                  )}
                  {q.question_type === "short_answer" && (
                    <div>
                      <span style={{ color: "hsl(var(--muted-foreground))" }}>Ҷавоби интизорӣ: </span>
                      <span className="font-medium" style={{ color: "hsl(var(--foreground))" }}>
                        {(q.payload?.expected_answers ?? []).join(" / ")}
                      </span>
                    </div>
                  )}
                  {q.question_type === "drag_drop" && q.payload?.mode === "matching" && (
                    <div className="grid grid-cols-2 gap-2">
                      {(q.payload?.pairs ?? []).map((p: any, i: number) => (
                        <div key={i} className="flex gap-2 text-[11.5px]">
                          <span className="px-2 py-1 rounded-lg flex-1" style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--foreground))" }}>{p.left}</span>
                          <span className="px-2 py-1 rounded-lg flex-1" style={{ background: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 26%)" }}>→ {p.right}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {q.question_type === "drag_drop" && q.payload?.mode === "ordering" && (
                    <ol className="space-y-1.5">
                      {(q.payload?.correct_order ?? []).map((it: string, i: number) => (
                        <li key={i} className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-[12.5px]" style={{ background: "hsl(var(--muted)/0.4)", color: "hsl(var(--foreground))" }}>
                          <span
                            className="inline-flex items-center justify-center h-5 w-5 rounded-md text-[10px] font-bold flex-shrink-0"
                            style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                          >
                            {i + 1}
                          </span>
                          {it}
                        </li>
                      ))}
                    </ol>
                  )}
                  {q.explanation && (
                    <p className="mt-3 flex items-start gap-1.5 text-[11.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Lightbulb className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" /> {q.explanation}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
