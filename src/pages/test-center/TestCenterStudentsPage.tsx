import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartStatCard, SmartBadge, SmartTable } from "@/components/smart";
import { Users, CheckCircle, XCircle, BarChart3 } from "lucide-react";
import { format } from "date-fns";

interface AttemptRow {
  id: string;
  studentName: string;
  quizTitle: string;
  score: number | null;
  maxScore: number | null;
  passed: boolean | null;
  submittedAt: string | null;
}

export default function TestCenterStudentsPage() {
  const { data: attempts = [], isLoading } = useQuery({
    queryKey: ["tc-students-attempts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select(
          "id, score, max_score, is_passed, submitted_at, quiz_set_id, student_id"
        )
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: quizSets = [] } = useQuery({
    queryKey: ["tc-students-quiz-sets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_sets")
        .select("id, title")
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ["tc-students-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, user_id");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["tc-students-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, first_name, last_name");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const quizMap: Record<string, string> = {};
  for (const q of quizSets as any[]) {
    quizMap[q.id] = q.title;
  }

  const profileMap: Record<string, { first_name: string; last_name: string }> = {};
  for (const p of profiles as any[]) {
    profileMap[p.id] = { first_name: p.first_name, last_name: p.last_name };
  }

  const studentMap: Record<string, { name: string }> = {};
  for (const s of students as any[]) {
    const prof = profileMap[s.user_id];
    const name = prof
      ? [prof.last_name, prof.first_name].filter(Boolean).join(" ")
      : s.student_id_number ?? "—";
    studentMap[s.id] = { name };
  }

  const rows: AttemptRow[] = (attempts as any[]).map((a) => ({
    id: a.id,
    studentName: studentMap[a.student_id]?.name ?? "—",
    quizTitle: quizMap[a.quiz_set_id] ?? "—",
    score: a.score,
    maxScore: a.max_score,
    passed: a.is_passed,
    submittedAt: a.submitted_at,
  }));

  const totalAttempts = rows.length;
  const passedCount = rows.filter((r) => r.passed === true).length;
  const failedCount = rows.filter((r) => r.passed === false).length;
  const passRate =
    totalAttempts > 0 ? Math.round((passedCount / totalAttempts) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard
          label="Умумии кӯшишҳо"
          value={totalAttempts}
          icon={Users}
          tone="blue"
          loading={isLoading}
        />
        <SmartStatCard
          label="Гузаштааст"
          value={passedCount}
          icon={CheckCircle}
          tone="green"
          loading={isLoading}
        />
        <SmartStatCard
          label="Нагузаштааст"
          value={failedCount}
          icon={XCircle}
          tone="rose"
          loading={isLoading}
        />
        <SmartStatCard
          label="Фоизи гузаштан"
          value={`${passRate}%`}
          icon={BarChart3}
          tone="violet"
          loading={isLoading}
        />
      </div>

      <SmartCard title="Натиҷаҳои донишҷӯён" number="01">
        <SmartTable
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Натиҷаҳо мавҷуд нест"}
          columns={[
            {
              key: "student",
              header: "Донишҷӯ",
              render: (r) => <span className="font-medium">{r.studentName}</span>,
            },
            {
              key: "quiz",
              header: "Тест",
              render: (r) => r.quizTitle,
            },
            {
              key: "score",
              header: "Натиҷа",
              width: "100px",
              numeric: true,
              render: (r) =>
                r.score !== null && r.maxScore !== null
                  ? `${r.score} / ${r.maxScore}`
                  : "—",
            },
            {
              key: "passed",
              header: "Ҳолат",
              width: "110px",
              render: (r) =>
                r.passed === null ? (
                  <SmartBadge variant="neutral">—</SmartBadge>
                ) : r.passed ? (
                  <SmartBadge variant="success">Гузашт</SmartBadge>
                ) : (
                  <SmartBadge variant="danger">Нагузашт</SmartBadge>
                ),
            },
            {
              key: "submitted_at",
              header: "Сана",
              width: "110px",
              render: (r) => (
                <span className="text-xs">
                  {r.submittedAt
                    ? format(new Date(r.submittedAt), "dd.MM.yyyy")
                    : "—"}
                </span>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
