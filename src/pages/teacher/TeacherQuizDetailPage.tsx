import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Send, Sparkles, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const TYPE_LABELS: Record<string, string> = {
  mcq: "MCQ",
  true_false: "Дуруст / Нодуруст",
  short_answer: "Ҷавоби кӯтоҳ",
  drag_drop: "Drag & Drop",
};

export default function TeacherQuizDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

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
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!quiz) return <div>Тест ёфт нашуд</div>;

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/teacher/quizzes"><ArrowLeft className="h-4 w-4 mr-2" />Бозгашт</Link>
      </Button>

      <PageHeader
        title={quiz.title}
        description={quiz.description ?? "Пешнамоиши саволҳои тавлидшуда"}
        actions={
          <div className="flex gap-2">
            {quiz.status !== "published" && (quiz.status === "ready" || quiz.status === "draft") && (
              <Button variant="outline" onClick={() => regenMut.mutate()} disabled={regenMut.isPending}>
                <Sparkles className="h-4 w-4 mr-2" />
                Аз нав тавлид кун
              </Button>
            )}
            {quiz.status === "ready" && (
              <Button onClick={() => publishMut.mutate()} disabled={publishMut.isPending}>
                <Send className="h-4 w-4 mr-2" />
                Нашр кардан
              </Button>
            )}
            {quiz.status === "published" && (
              <Badge className="bg-emerald-100 text-emerald-800">
                <CheckCircle2 className="h-3 w-3 mr-1" />Нашршуда
              </Badge>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Саволҳо" value={quiz.total_questions} />
        <Stat label="Вақт" value={`${quiz.time_limit_min} дақ`} />
        <Stat label="Балли қабул" value={`${quiz.passing_score}%`} />
        <Stat label="Забон" value={quiz.language.toUpperCase()} />
      </div>

      {!questions?.length ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">Ҳанӯз савол нест</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {questions.map((q: any, idx: number) => (
            <Card key={q.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">
                    №{idx + 1}. {q.question_text}
                  </CardTitle>
                  <Badge variant="outline" className="text-xs">{TYPE_LABELS[q.question_type]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="text-sm">
                {q.question_type === "mcq" && (
                  <ul className="space-y-1">
                    {(q.payload?.options ?? []).map((o: string, i: number) => (
                      <li
                        key={i}
                        className={`px-3 py-1.5 rounded ${
                          i === q.payload?.correct_index
                            ? "bg-emerald-50 text-emerald-900 font-medium"
                            : "bg-muted/30"
                        }`}
                      >
                        {String.fromCharCode(65 + i)}. {o}
                      </li>
                    ))}
                  </ul>
                )}
                {q.question_type === "true_false" && (
                  <div className="flex gap-2">
                    <span className={`px-3 py-1.5 rounded text-sm ${q.payload?.correct_bool === true ? "bg-emerald-50 text-emerald-900 font-medium" : "bg-muted/30"}`}>
                      ✓ Дуруст
                    </span>
                    <span className={`px-3 py-1.5 rounded text-sm ${q.payload?.correct_bool === false ? "bg-emerald-50 text-emerald-900 font-medium" : "bg-muted/30"}`}>
                      ✗ Нодуруст
                    </span>
                  </div>
                )}
                {q.question_type === "short_answer" && (
                  <div>
                    <span className="text-muted-foreground">Ҷавоби интизорӣ: </span>
                    <span className="font-medium">{(q.payload?.expected_answers ?? []).join(" / ")}</span>
                  </div>
                )}
                {q.question_type === "drag_drop" && q.payload?.mode === "matching" && (
                  <div className="grid grid-cols-2 gap-2">
                    {(q.payload?.pairs ?? []).map((p: any, i: number) => (
                      <div key={i} className="flex gap-2 text-xs">
                        <span className="px-2 py-1 bg-muted rounded flex-1">{p.left}</span>
                        <span className="px-2 py-1 bg-emerald-50 rounded flex-1">→ {p.right}</span>
                      </div>
                    ))}
                  </div>
                )}
                {q.question_type === "drag_drop" && q.payload?.mode === "ordering" && (
                  <ol className="list-decimal list-inside space-y-1">
                    {(q.payload?.correct_order ?? []).map((it: string, i: number) => (
                      <li key={i} className="px-2 py-1 bg-muted/30 rounded">{it}</li>
                    ))}
                  </ol>
                )}
                {q.explanation && (
                  <p className="mt-2 text-xs text-muted-foreground italic">💡 {q.explanation}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        <p className="text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}
