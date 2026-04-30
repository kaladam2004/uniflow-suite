import { confirmDialog } from "@/lib/confirmDialog";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, FileText, Sparkles, Clock, Loader2, Trash2, Eye, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const STATUS_VARIANTS: Record<string, { label: string; className: string }> = {
  draft: { label: "Сиёҳнавис", className: "bg-muted text-muted-foreground" },
  generating: { label: "Дар ҳоли тавлид", className: "bg-amber-100 text-amber-800" },
  ready: { label: "Тайёр", className: "bg-emerald-100 text-emerald-800" },
  published: { label: "Нашршуда", className: "bg-blue-100 text-blue-800" },
  archived: { label: "Бойгонӣ", className: "bg-zinc-100 text-zinc-700" },
  failed: { label: "Хатогӣ", className: "bg-red-100 text-red-800" },
};

export default function TeacherQuizListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: quizzes, isLoading } = useQuery({
    queryKey: ["my-quiz-sets", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title, status, language, total_questions, time_limit_min, created_at, group_id, subject_id, groups(code,name), subjects(code,name)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("quiz_sets")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Тест ҳазф шуд");
      qc.invalidateQueries({ queryKey: ["my-quiz-sets"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Тестҳои AI"
        description="Аз PDF тести интерактивӣ созед — Gemini 2.5 савол тавлид мекунад"
        actions={
          <Button onClick={() => navigate("/teacher/quizzes/new")}>
            <Plus className="h-4 w-4 mr-2" />
            Тести нав
          </Button>
        }
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !quizzes?.length ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-primary/10 p-4 mb-4">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-1">Ҳанӯз тест нест</h3>
            <p className="text-sm text-muted-foreground max-w-sm mb-4">
              PDF-и дарси худро бор кунед ва AI барои шумо саволҳо месозад: MCQ, ҷавоби кӯтоҳ ва drag &amp; drop.
            </p>
            <Button onClick={() => navigate("/teacher/quizzes/new")}>
              <Plus className="h-4 w-4 mr-2" />
              Тести нав созед
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {quizzes.map((q: any) => {
            const sv = STATUS_VARIANTS[q.status] ?? STATUS_VARIANTS.draft;
            return (
              <Card key={q.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold truncate">{q.title}</h3>
                        <Badge variant="secondary" className={sv.className}>{sv.label}</Badge>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          {q.total_questions} савол
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {q.time_limit_min} дақ
                        </span>
                        <span className="uppercase">{q.language}</span>
                        {q.subjects?.code && <span>{q.subjects.code}</span>}
                        {q.groups?.code && <span>{q.groups.code}</span>}
                        <span>{formatDistanceToNow(new Date(q.created_at), { addSuffix: true })}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" asChild>
                        <Link to={`/teacher/quizzes/${q.id}`}>
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={async () => {
                          if (await confirmDialog("Ҳазф кардан?")) deleteMut.mutate(q.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                      <Button variant="ghost" size="icon" asChild>
                        <Link to={`/teacher/quizzes/${q.id}`}>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
