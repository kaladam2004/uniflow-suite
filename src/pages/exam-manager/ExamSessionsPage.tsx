import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { GanttChartSquare } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const SESSION_LABELS: Record<string, string> = {
  regular: "Асосӣ",
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  regular: "default",
  retake1: "secondary",
  retake2: "outline",
  commission: "destructive",
};

export default function ExamSessionsPage() {
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exam-sessions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, title, exam_date, session, status, group:groups(name), subject:subjects(name, code)")
        .order("exam_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const stats = useMemo(() => {
    const counts: Record<string, number> = { regular: 0, retake1: 0, retake2: 0, commission: 0 };
    for (const e of exams as any[]) counts[e.session] = (counts[e.session] ?? 0) + 1;
    return counts;
  }, [exams]);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <GanttChartSquare className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Сесияҳои имтиҳон</h1>
          <p className="text-sm text-muted-foreground">Ҳамаи имтиҳонҳо аз рӯи гурӯҳ ва фан</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(SESSION_LABELS).map(([key, label]) => (
          <Card key={key} className="p-4">
            <p className="text-2xl font-bold">{isLoading ? "—" : stats[key] ?? 0}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Рӯйхати имтиҳонҳо</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : exams.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Имтиҳон нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Имтиҳон</TableHead>
                <TableHead>Фан</TableHead>
                <TableHead>Гурӯҳ</TableHead>
                <TableHead>Сана</TableHead>
                <TableHead>Навъ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(exams as any[]).map((exam) => (
                <TableRow key={exam.id}>
                  <TableCell className="font-medium">{exam.title ?? "—"}</TableCell>
                  <TableCell>{(exam.subject as any)?.name ?? "—"}</TableCell>
                  <TableCell>{(exam.group as any)?.name ?? "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {exam.exam_date ? format(new Date(exam.exam_date), "dd.MM.yyyy") : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={SESSION_VARIANTS[exam.session] ?? "outline"}>
                      {SESSION_LABELS[exam.session] ?? exam.session}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
