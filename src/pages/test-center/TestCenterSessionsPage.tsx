import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartStatCard, SmartBadge, SmartTable } from "@/components/smart";
import { ClipboardList, CheckCircle, FileEdit, RefreshCw } from "lucide-react";
import { format } from "date-fns";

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
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("id, quiz_set_id");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: questions = [] } = useQuery({
    queryKey: ["tc-sessions-questions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_set_questions")
        .select("id, quiz_set_id");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const attemptCountMap: Record<string, number> = {};
  for (const a of attempts as any[]) {
    attemptCountMap[a.quiz_set_id] = (attemptCountMap[a.quiz_set_id] ?? 0) + 1;
  }

  const questionCountMap: Record<string, number> = {};
  for (const q of questions as any[]) {
    questionCountMap[q.quiz_set_id] = (questionCountMap[q.quiz_set_id] ?? 0) + 1;
  }

  const rows: QuizRow[] = (quizzes as any[]).map((q) => ({
    id: q.id,
    title: q.title,
    status: q.status as QuizStatus,
    created_at: q.created_at,
    attemptCount: attemptCountMap[q.id] ?? 0,
    questionCount: questionCountMap[q.id] ?? 0,
  }));

  const totalQuizzes = rows.length;
  const publishedCount = rows.filter((r) => r.status === "published").length;
  const draftCount = rows.filter((r) => r.status === "draft").length;
  const totalAttempts = attempts.length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard
          label="Ҳамаи тестҳо"
          value={totalQuizzes}
          icon={ClipboardList}
          tone="blue"
          loading={isLoading}
        />
        <SmartStatCard
          label="Нашршуда"
          value={publishedCount}
          icon={CheckCircle}
          tone="green"
          loading={isLoading}
        />
        <SmartStatCard
          label="Дастнавис"
          value={draftCount}
          icon={FileEdit}
          tone="amber"
          loading={isLoading}
        />
        <SmartStatCard
          label="Умумии кӯшишҳо"
          value={totalAttempts}
          icon={RefreshCw}
          tone="violet"
          loading={isLoading}
        />
      </div>

      <SmartCard title="Сесияҳои тестӣ" number="01">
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
              width: "110px",
              render: (r) => (
                <span className="text-xs">
                  {format(new Date(r.created_at), "dd.MM.yyyy")}
                </span>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
