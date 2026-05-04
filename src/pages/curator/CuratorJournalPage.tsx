import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookOpenCheck, ScrollText } from "lucide-react";
import { useCuratorGroup } from "./useCuratorGroup";
import { formatTeacher, studentName, useCurrentSemester, useCuratorStudents, useCuratorSubjects } from "./curatorData";

export default function CuratorJournalPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState<string>("");
  const semesterQuery = useCurrentSemester("curator-journal-active-semester");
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

  const resultsQuery = useQuery({
    queryKey: ["curator-journal-results", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("student_id, r1_score, r2_score, exam_score, final_score, letter_grade, verbal_label")
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const ratingsQuery = useQuery({
    queryKey: ["curator-journal-ratings", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ratings")
        .select("student_id, kind, score, notes")
        .eq("group_id", groupId!)
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const resultByStudent = useMemo(() => {
    const map = new Map<string, any>();
    (resultsQuery.data ?? []).forEach((r: any) => map.set(r.student_id, r));
    return map;
  }, [resultsQuery.data]);

  const ratingByStudent = useMemo(() => {
    const map = new Map<string, { R1?: number; R2?: number }>();
    (ratingsQuery.data ?? []).forEach((r: any) => {
      const row = map.get(r.student_id) ?? {};
      row[r.kind as "R1" | "R2"] = Number(r.score);
      map.set(r.student_id, row);
    });
    return map;
  }, [ratingsQuery.data]);

  const selectedSubject = subjects.find((s) => s.id === subjectId);
  const isLoading = loading || semesterQuery.isLoading || subjectsQuery.isLoading || studentsQuery.isLoading || resultsQuery.isLoading || ratingsQuery.isLoading;
  const error = semesterQuery.error || subjectsQuery.error || studentsQuery.error || resultsQuery.error || ratingsQuery.error;
  const hasAnyScores = (resultsQuery.data?.length ?? 0) > 0 || (ratingsQuery.data?.length ?? 0) > 0;

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) return <div className="p-8 text-center text-muted-foreground">Гурӯҳ таъин нашудааст.</div>;

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ScrollText className="h-6 w-6 text-primary" />
            Журнали электронии {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Фанҳо, рейтингҳо ва натиҷаҳои гурӯҳи худи куратор</p>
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

      {selectedSubject && (
        <Card className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">{selectedSubject.name_tg}</div>
              <div className="text-xs text-muted-foreground">Омӯзгор: {formatTeacher(selectedSubject.teacher)}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{students.length} донишҷӯ</Badge>
            {!hasAnyScores && <Badge variant="outline">Баҳо ҳанӯз сабт нашудааст</Badge>}
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Боркунӣ...</div>
        ) : subjects.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Барои ин гурӯҳ фан ё сарбории омӯзгорон ёфт нашуд</div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Дар ин гурӯҳ донишҷӯ ёфт нашуд</div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Донишҷӯ</TableHead>
                  <TableHead className="text-center">R1</TableHead>
                  <TableHead className="text-center">R2</TableHead>
                  <TableHead className="text-center">Имтиҳон</TableHead>
                  <TableHead className="text-center">Финалӣ</TableHead>
                  <TableHead className="text-center">Баҳо</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s, i) => {
                  const r = resultByStudent.get(s.id);
                  const rt = ratingByStudent.get(s.id);
                  const r1 = r?.r1_score ?? rt?.R1;
                  const r2 = r?.r2_score ?? rt?.R2;
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                      <TableCell className="text-sm font-medium whitespace-nowrap">{studentName(s)}</TableCell>
                      <TableCell className="text-center text-sm">{r1 === -1 ? "НБ" : r1 ?? "—"}</TableCell>
                      <TableCell className="text-center text-sm">{r2 === -1 ? "НБ" : r2 ?? "—"}</TableCell>
                      <TableCell className="text-center text-sm">{r?.exam_score ?? "—"}</TableCell>
                      <TableCell className="text-center text-sm font-bold">{r?.final_score ?? "—"}</TableCell>
                      <TableCell className="text-center text-sm font-bold">{r?.letter_grade ?? "—"}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
