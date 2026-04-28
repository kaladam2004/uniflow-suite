import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const SESSION_LABELS: Record<string, string> = {
  retake1: "Такрорӣ-1",
  retake2: "Такрорӣ-2",
  commission: "Комиссия",
};

const SESSION_VARIANTS: Record<string, "secondary" | "outline" | "destructive"> = {
  retake1: "secondary",
  retake2: "outline",
  commission: "destructive",
};

export default function ExamRetakesPage() {
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exam-retakes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, title, exam_date, session, group:groups(name), subject:subjects(name)")
        .in("session", ["retake1", "retake2", "commission"])
        .order("exam_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const counts = (exams as any[]).reduce(
    (acc: Record<string, number>, e) => {
      acc[e.session] = (acc[e.session] ?? 0) + 1;
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <RotateCcw className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Имтиҳонҳои қайта</h1>
          <p className="text-sm text-muted-foreground">Такрорӣ-1, Такрорӣ-2 ва Комиссия</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {Object.entries(SESSION_LABELS).map(([key, label]) => (
          <Card key={key} className="p-4">
            <p className="text-2xl font-bold">{isLoading ? "—" : counts[key] ?? 0}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Рӯйхати имтиҳонҳои қайта</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : exams.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Имтиҳони қайта нест</div>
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
