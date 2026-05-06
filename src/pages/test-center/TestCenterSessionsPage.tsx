import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard, SmartBadge, SmartTable } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClipboardList, CheckCircle, FileEdit, RefreshCw, Search, Play, EyeOff, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

type QuizStatus = "draft" | "generating" | "ready" | "published" | "failed";

const STATUS_LABELS: Record<QuizStatus, string> = {
  draft: "Дастнавис",
  generating: "Тавлид...",
  ready: "Тайёр",
  published: "Нашр",
  failed: "Хато",
};

const STATUS_VARIANT: Record<QuizStatus, "neutral" | "info" | "success" | "warn" | "danger"> = {
  draft: "neutral",
  generating: "info",
  ready: "warn",
  published: "success",
  failed: "danger",
};

interface QuizRow {
  id: string;
  title: string;
  status: QuizStatus;
  created_at: string;
  attemptCount: number;
  questionCount: number;
}

export default function TestCenterSessionsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "test_center_admin"]);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");

  const { data: quizzes = [], isLoading } = useQuery({
    queryKey: ["tc-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title, status, created_at")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ["tc-sessions-attempts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("quiz_attempts").select("id, quiz_set_id");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: questions = [] } = useQuery({
    queryKey: ["tc-sessions-questions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("quiz_set_questions").select("id, quiz_set_id");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("quiz_sets").update({ status: status as any }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tc-sessions"] });
      toast.success("Ҳолат навсозӣ шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const archive = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("quiz_sets").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tc-sessions"] });
      toast.success("Тест архив шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const attemptCountMap: Record<string, number> = {};
  for (const a of attempts as any[]) {
    attemptCountMap[a.quiz_set_id] = (attemptCountMap[a.quiz_set_id] ?? 0) + 1;
  }

  const questionCountMap: Record<string, number> = {};
  for (const q of questions as any[]) {
    questionCountMap[q.quiz_set_id] = (questionCountMap[q.quiz_set_id] ?? 0) + 1;
  }

  const allRows: QuizRow[] = (quizzes as any[]).map((q) => ({
    id: q.id,
    title: q.title,
    status: q.status as QuizStatus,
    created_at: q.created_at,
    attemptCount: attemptCountMap[q.id] ?? 0,
    questionCount: questionCountMap[q.id] ?? 0,
  }));

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter((r) => r.title.toLowerCase().includes(q));
  }, [allRows, search]);

  const totalQuizzes = allRows.length;
  const publishedCount = allRows.filter((r) => r.status === "published").length;
  const draftCount = allRows.filter((r) => r.status === "draft").length;
  const totalAttempts = attempts.length;

  const handleDelete = async (id: string) => {
    const ok = await confirmDialog({ title: "Архив кардан?", description: "Тест архив карда мешавад ва аз рӯйхат мебарояд." });
    if (ok) archive.mutate(id);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи тестҳо" value={totalQuizzes} icon={ClipboardList} tone="blue" loading={isLoading} />
        <SmartStatCard label="Нашршуда" value={publishedCount} icon={CheckCircle} tone="green" loading={isLoading} />
        <SmartStatCard label="Дастнавис" value={draftCount} icon={FileEdit} tone="amber" loading={isLoading} />
        <SmartStatCard label="Умумии кӯшишҳо" value={totalAttempts} icon={RefreshCw} tone="violet" loading={isLoading} />
      </div>

      <SmartCard
        title="Сесияҳои тестӣ"
        number="01"
        action={
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              className="h-8 pl-8 text-xs w-48"
              placeholder="Ҷустуҷӯ…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      >
        <SmartTable
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Тестҳо мавҷуд нест"}
          columns={[
            {
              key: "title",
              header: "Номи тест",
              render: (r) => <span className="font-medium">{r.title}</span>,
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => (
                <SmartBadge variant={STATUS_VARIANT[r.status]}>
                  {STATUS_LABELS[r.status]}
                </SmartBadge>
              ),
            },
            {
              key: "questions",
              header: "Саволҳо",
              width: "90px",
              numeric: true,
              render: (r) => r.questionCount,
            },
            {
              key: "attempts",
              header: "Кӯшишҳо",
              width: "90px",
              numeric: true,
              render: (r) => r.attemptCount,
            },
            {
              key: "created_at",
              header: "Сана",
              width: "100px",
              render: (r) => (
                <span className="text-xs">{format(new Date(r.created_at), "dd.MM.yyyy")}</span>
              ),
            },
            ...(canManage
              ? [{
                  key: "actions",
                  header: "Амал",
                  width: "120px",
                  render: (r: QuizRow) => (
                    <div className="flex gap-1">
                      {r.status === "ready" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[10px] font-bold"
                          disabled={updateStatus.isPending}
                          onClick={() => updateStatus.mutate({ id: r.id, status: "published" })}
                        >
                          <Play className="h-3 w-3 mr-0.5" />Нашр
                        </Button>
                      )}
                      {r.status === "published" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[10px] font-bold"
                          disabled={updateStatus.isPending}
                          onClick={() => updateStatus.mutate({ id: r.id, status: "draft" })}
                        >
                          <EyeOff className="h-3 w-3 mr-0.5" />Пинҳон
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        disabled={archive.isPending}
                        onClick={() => handleDelete(r.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ),
                }]
              : []),
          ]}
        />
      </SmartCard>
    </div>
  );
}
