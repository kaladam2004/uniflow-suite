import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCuratorGroup } from "./useCuratorGroup";
import { studentName, useCurrentSemester, useCuratorStudents, useCuratorSubjects } from "./curatorData";

type RatingRow = { student_id: string; kind: "R1" | "R2"; score: number };

const statusFor = (avg: number | null) => {
  if (avg === null) return { label: "Маълумот нест", variant: "secondary" as const };
  if (avg >= 90) return { label: "Аъло", variant: "default" as const };
  if (avg >= 76) return { label: "Хуб", variant: "default" as const };
  if (avg >= 70) return { label: "Қаноатбахш", variant: "secondary" as const };
  return { label: "Хатар", variant: "destructive" as const };
};

export default function CuratorRatingsPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState("");
  const semesterQuery = useCurrentSemester("curator-ratings-active-semester");
  const semester = semesterQuery.data;
  const subjectsQuery = useCuratorSubjects(groupId, semester?.id);
  const studentsQuery = useCuratorStudents(groupId);
  const subjects = subjectsQuery.data ?? [];
  const students = studentsQuery.data ?? [];

  useEffect(() => {
    if (subjects.length === 0) {
      if (subjectId) setSubjectId("");
      return;
    }
    if (!subjectId || !subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  const studentIds = useMemo(() => students.map((s) => s.id), [students]);

  const ratingsQuery = useQuery({
    queryKey: ["curator-ratings", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ratings")
        .select("student_id, kind, score")
        .eq("group_id", groupId!)
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return (data ?? []) as RatingRow[];
    },
  });

  const finalsQuery = useQuery({
    queryKey: ["curator-ratings-finals", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("student_id, r1_score, r2_score, final_score, letter_grade")
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const ratingMap = useMemo(() => {
    const map = new Map<string, { R1?: number; R2?: number; final?: number | null; letter?: string | null }>();
    (finalsQuery.data ?? []).forEach((r: any) => {
      map.set(r.student_id, {
        R1: r.r1_score == null ? undefined : Number(r.r1_score),
        R2: r.r2_score == null ? undefined : Number(r.r2_score),
        final: r.final_score == null ? null : Number(r.final_score),
        letter: r.letter_grade,
      });
    });
    (ratingsQuery.data ?? []).forEach((r) => {
      const row = map.get(r.student_id) ?? {};
      row[r.kind] = Number(r.score);
      map.set(r.student_id, row);
    });
    return map;
  }, [ratingsQuery.data, finalsQuery.data]);

  const rows = students.map((s) => {
    const r = ratingMap.get(s.id);
    const values = [r?.R1, r?.R2].filter((v): v is number => typeof v === "number" && v >= 0);
    const avg = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    return { student: s, rating: r, avg, status: statusFor(avg) };
  });

  const groupAvg = rows.filter((r) => r.avg !== null).length
    ? rows.filter((r) => r.avg !== null).reduce((sum, row) => sum + row.avg!, 0) / rows.filter((r) => r.avg !== null).length
    : null;
  const lowCount = rows.filter((r) => r.avg !== null && r.avg < 70).length;
  const isLoading = loading || semesterQuery.isLoading || subjectsQuery.isLoading || studentsQuery.isLoading || ratingsQuery.isLoading || finalsQuery.isLoading;
  const error = semesterQuery.error || subjectsQuery.error || studentsQuery.error || ratingsQuery.error || finalsQuery.error;

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) return <div className="p-8 text-center text-muted-foreground">Гурӯҳ таъин нашудааст.</div>;

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            Рейтингҳои гурӯҳи {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">R1/R2 ва нишондиҳандаҳои фанҳои гурӯҳ</p>
        </div>
        <Select value={subjectId} onValueChange={setSubjectId} disabled={subjects.length === 0}>
          <SelectTrigger className="w-full lg:w-80"><SelectValue placeholder="Фанро интихоб кунед" /></SelectTrigger>
          <SelectContent>
            {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Маълумот гирифта нашуд</AlertTitle>
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4"><p className="text-xs text-muted-foreground">Донишҷӯён</p><p className="text-2xl font-bold mt-1">{students.length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Фанҳо</p><p className="text-2xl font-bold mt-1">{subjects.length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Миёнаи гурӯҳ</p><p className="text-2xl font-bold mt-1">{groupAvg === null ? "—" : groupAvg.toFixed(1)}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Дар хавф</p><p className="text-2xl font-bold mt-1 text-destructive">{lowCount}</p></Card>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Боркунӣ...</div>
        ) : subjects.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Барои ин гурӯҳ фан ё сарбории омӯзгорон ёфт нашуд</div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Донишҷӯ ёфт нашуд</div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead className="text-center">R1</TableHead>
                  <TableHead className="text-center">R2</TableHead>
                  <TableHead className="text-center">Миёна</TableHead>
                  <TableHead className="text-center">Финалӣ</TableHead>
                  <TableHead className="text-center">Ҳолат</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={row.student.id}>
                    <TableCell className="text-xs text-muted-foreground">{index + 1}</TableCell>
                    <TableCell>
                      <div className="text-sm font-medium whitespace-nowrap">{studentName(row.student)}</div>
                      <div className="text-xs text-muted-foreground font-mono">{row.student.student_id_number ?? "—"}</div>
                    </TableCell>
                    <TableCell className="text-center text-sm font-medium">{row.rating?.R1 === -1 ? "НБ" : row.rating?.R1 ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-medium">{row.rating?.R2 === -1 ? "НБ" : row.rating?.R2 ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-bold">{row.avg === null ? "—" : row.avg.toFixed(1)}</TableCell>
                    <TableCell className="text-center text-sm font-bold">{row.rating?.final ?? row.rating?.letter ?? "—"}</TableCell>
                    <TableCell className="text-center"><Badge variant={row.status.variant}>{row.status.label}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
