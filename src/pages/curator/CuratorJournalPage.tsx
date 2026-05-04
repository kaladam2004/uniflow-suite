import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollText } from "lucide-react";
import { useCuratorGroup } from "./useCuratorGroup";

export default function CuratorJournalPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState<string>("");

  const { data: semester } = useQuery({
    queryKey: ["active-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle()).data,
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["curator-journal-subjects", groupId, semester?.id],
    enabled: !!groupId && !!semester,
    queryFn: async () => {
      const [{ data: scheduled }, { data: rated }] = await Promise.all([
        supabase
          .from("schedule_lessons")
          .select("subject:subjects(id, name_tg)")
          .eq("group_id", groupId!)
          .eq("semester_id", semester!.id),
        supabase
          .from("ratings")
          .select("subject:subjects(id, name_tg)")
          .eq("group_id", groupId!)
          .eq("semester_id", semester!.id),
      ]);
      const map = new Map<string, any>();
      [...(scheduled ?? []), ...(rated ?? [])].forEach((r: any) => { if (r.subject) map.set(r.subject.id, r.subject); });
      return Array.from(map.values());
    },
  });

  useEffect(() => {
    if (!subjectId && subjects.length > 0) setSubjectId((subjects[0] as any).id);
    if (subjectId && subjects.length > 0 && !subjects.some((s: any) => s.id === subjectId)) {
      setSubjectId((subjects[0] as any).id);
    }
  }, [subjects, subjectId]);

  const { data: students = [] } = useQuery({
    queryKey: ["curator-journal-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("group_id", groupId!)
        .is("deleted_at", null);
      return (data ?? []) as any[];
    },
  });

  const { data: results = [] } = useQuery({
    queryKey: ["curator-journal-results", groupId, subjectId, semester?.id, students.map((s) => s.id).join(",")],
    enabled: !!groupId && !!subjectId && !!semester && students.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select("student_id, r1_score, r2_score, exam_score, final_score, letter_grade")
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", students.map((s) => s.id));
      return data ?? [];
    },
  });

  const { data: ratings = [] } = useQuery({
    queryKey: ["curator-journal-ratings", groupId, subjectId, semester?.id, students.map((s) => s.id).join(",")],
    enabled: !!groupId && !!subjectId && !!semester && students.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select("student_id, kind, score")
        .eq("group_id", groupId!)
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", students.map((s) => s.id));
      return data ?? [];
    },
  });

  const resultByStudent = useMemo(() => {
    const map = new Map<string, any>();
    results.forEach((r: any) => map.set(r.student_id, r));
    return map;
  }, [results]);

  const ratingByStudent = useMemo(() => {
    const map = new Map<string, { R1?: number; R2?: number }>();
    ratings.forEach((r: any) => {
      const row = map.get(r.student_id) ?? {};
      row[r.kind as "R1" | "R2"] = r.score;
      map.set(r.student_id, row);
    });
    return map;
  }, [ratings]);

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) return <div className="p-8 text-center text-muted-foreground">Гурӯҳ таъин нашудааст.</div>;

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ScrollText className="h-6 w-6 text-primary" />
            Журнали электронии {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Танҳо хондан</p>
        </div>
        <Select value={subjectId} onValueChange={setSubjectId}>
          <SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Фанро интихоб кунед" /></SelectTrigger>
          <SelectContent>
            {subjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        {subjects.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Барои ин гурӯҳ фан ё ҷадвал ёфт нашуд</div>
        ) : !subjectId ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Фан бор мешавад...</div>
        ) : (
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
                return (
                  <TableRow key={s.id}>
                    <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="text-sm font-medium">{s.profile?.last_name} {s.profile?.first_name}</TableCell>
                    <TableCell className="text-center text-sm">{r?.r1_score ?? (rt?.R1 === -1 ? "НБ" : rt?.R1) ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm">{r?.r2_score ?? (rt?.R2 === -1 ? "НБ" : rt?.R2) ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm">{r?.exam_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-bold">{r?.final_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-bold">{r?.letter_grade ?? "—"}</TableCell>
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
