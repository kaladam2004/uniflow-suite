import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { TrendingUp, Award, BookOpen, Star } from "lucide-react";
import { gradeColor } from "@/lib/gradeEngine";
import { useTranslation } from "react-i18next";

export default function StudentGradesPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const { data: grades = [], isLoading } = useQuery({
    queryKey: ["student-full-grades", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: student } = await supabase.from("students").select("id").eq("user_id", user!.id).single();
      if (!student) return [];

      const { data, error } = await supabase
        .from("ratings")
        .select(`
          id, score, kind, created_at,
          subject:subjects(name_tg, code)
        `)
        .eq("student_id", student.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const avgGrade = grades.length > 0
    ? Math.round(grades.reduce((acc, g) => acc + (g.score !== null && g.score !== undefined ? Number(g.score) : 0), 0) / grades.length)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Star className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">{t('studentGrades.title')}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label={t('studentGrades.avgGrade')} value={avgGrade} icon={TrendingUp} tone="blue" />
        <SmartStatCard label={t('studentGrades.passedSubjects')} value={new Set(grades.map(g => g.subject?.id)).size} icon={BookOpen} tone="green" />
        <SmartStatCard label={t('studentGrades.certification')} value={t('studentGrades.active')} icon={Award} tone="amber" />
      </div>

      <SmartCard title={t('studentGrades.allGrades')} number="01">
        <SmartTable
          rows={grades}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? t('common.loading') : t('studentGrades.noGrades')}
          columns={[
            {
              key: "subject",
              header: t('studentGrades.subjectCol'),
              render: (r) => (
                <div>
                  <div className="font-semibold text-sm">{r.subject?.name_tg}</div>
                  <div className="text-[10px] text-muted-foreground font-mono">{r.subject?.code}</div>
                </div>
              )
            },
            {
              key: "kind",
              header: t('studentGrades.kindCol'),
              width: "120px",
              render: (r) => <SmartBadge variant="violet">{r.kind}</SmartBadge>
            },
            {
              key: "score",
              header: t('studentGrades.scoreCol'),
              width: "100px",
              numeric: true,
              render: (r) => {
                const s = r.score !== null && r.score !== undefined ? Number(r.score) : null;
                const letter = s === null ? null : s >= 90 ? "A" : s >= 76 ? "B" : s >= 70 ? "C" : s >= 50 ? "D" : "F";
                return (
                  <span className={`text-lg font-black ${gradeColor(letter)}`}>
                    {s !== null ? s : "—"}
                  </span>
                );
              }
            },
            {
              key: "date",
              header: t('studentGrades.dateCol'),
              width: "120px",
              render: (r) => <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span>
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
