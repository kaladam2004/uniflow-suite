import { useQuery } from "@tanstack/react-query";
import { Award } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function ExamOralEntryPage() {
  const { data: results = [], isLoading } = useQuery({
    queryKey: ["exam-oral-results"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exam_results")
        .select("id, score, passed, created_at, exam:exams(title, exam_date, session), student:students(student_id_number, profile:profiles(first_name, last_name))")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const passed = (results as any[]).filter((r) => r.passed).length;
  const avgScore =
    results.length > 0
      ? Math.round(
          (results as any[]).reduce((acc, r) => acc + (r.score ?? 0), 0) / results.length
        )
      : 0;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Award className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Натиҷаҳои имтиҳон</h1>
          <p className="text-sm text-muted-foreground">Балҳои воридшуда аз рӯи ҳамаи имтиҳонҳо</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-2xl font-bold">{isLoading ? "—" : results.length}</p>
          <p className="text-xs text-muted-foreground">Ҷамъи натиҷаҳо</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold text-green-600">{isLoading ? "—" : passed}</p>
          <p className="text-xs text-muted-foreground">Гузашт</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold">{isLoading ? "—" : `${avgScore}%`}</p>
          <p className="text-xs text-muted-foreground">Миёна бал</p>
        </Card>
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Рӯйхати натиҷаҳо</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : results.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Натиҷа нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Донишҷӯ</TableHead>
                <TableHead>Имтиҳон</TableHead>
                <TableHead className="text-right">Бал</TableHead>
                <TableHead>Натиҷа</TableHead>
                <TableHead>Сана</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(results as any[]).map((r) => {
                const student = r.student as any;
                const exam = r.exam as any;
                const profile = student?.profile as any;
                const name = profile
                  ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim()
                  : student?.student_id_number ?? "—";
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{name}</TableCell>
                    <TableCell className="text-muted-foreground">{exam?.title ?? "—"}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{r.score ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={r.passed ? "default" : "destructive"}>
                        {r.passed ? "Гузашт" : "Нагузашт"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
