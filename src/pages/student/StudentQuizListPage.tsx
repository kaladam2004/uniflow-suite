import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Clock, FileText, Play } from "lucide-react";

export default function StudentQuizListPage() {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["student-available-quizzes", user?.id],
    queryFn: async () => {
      const { data: student } = await supabase
        .from("students")
        .select("id, group_id")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (!student) return { quizzes: [], attempts: [] };

      const { data: quizzes } = await supabase
        .from("quiz_sets")
        .select("id, title, description, total_questions, time_limit_min, language, max_attempts, subjects(code,name), groups(code)")
        .eq("status", "published")
        .eq("group_id", student.group_id)
        .is("deleted_at", null)
        .order("published_at", { ascending: false });

      const { data: attempts } = await supabase
        .from("quiz_attempts")
        .select("id, quiz_set_id, attempt_number, status, percent, is_passed")
        .eq("student_id", student.id);

      return { quizzes: quizzes ?? [], attempts: attempts ?? [] };
    },
    enabled: !!user,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const attemptsByQuiz = new Map<string, any[]>();
  for (const a of data?.attempts ?? []) {
    const arr = attemptsByQuiz.get(a.quiz_set_id) ?? [];
    arr.push(a);
    attemptsByQuiz.set(a.quiz_set_id, arr);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Тестҳои ман" description="Тестҳои фаъол барои гурӯҳи шумо" />
      {!data?.quizzes.length ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center text-muted-foreground">
            <Sparkles className="h-8 w-8 mx-auto mb-3 opacity-50" />
            Ҳанӯз тести фаъол нест
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {data.quizzes.map((q: any) => {
            const att = attemptsByQuiz.get(q.id) ?? [];
            const inProg = att.find((a) => a.status === "in_progress");
            const best = att
              .filter((a) => a.status === "graded")
              .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))[0];
            const used = att.filter((a) => a.status !== "in_progress").length;
            const canStart = used < q.max_attempts || inProg;

            return (
              <Card key={q.id}>
                <CardContent className="p-5 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold mb-1">{q.title}</h3>
                    {q.description && <p className="text-sm text-muted-foreground mb-2 line-clamp-1">{q.description}</p>}
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><FileText className="h-3 w-3" />{q.total_questions}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{q.time_limit_min} дақ</span>
                      <span className="uppercase">{q.language}</span>
                      {q.subjects?.code && <Badge variant="outline" className="text-xs">{q.subjects.code}</Badge>}
                    </div>
                    {best && (
                      <div className="mt-2 text-xs">
                        Беҳтарин:{" "}
                        <span className={best.is_passed ? "text-emerald-700 font-medium" : "text-red-700 font-medium"}>
                          {best.percent}%
                        </span>
                        {" • "}
                        {used}/{q.max_attempts} кӯшиш
                      </div>
                    )}
                  </div>
                  <Button asChild disabled={!canStart}>
                    <Link to={`/student/quizzes/${q.id}/play`}>
                      <Play className="h-4 w-4 mr-2" />
                      {inProg ? "Идома" : "Сар кун"}
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
