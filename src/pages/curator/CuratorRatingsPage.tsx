import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useCuratorGroup } from "./useCuratorGroup";

type RatingRow = { student_id: string; kind: "R1" | "R2"; score: number };

const statusFor = (avg: number | null) => {
  if (avg === null) return { label: "—", variant: "secondary" as const };
  if (avg >= 90) return { label: "Аъло", variant: "default" as const };
  if (avg >= 76) return { label: "Хуб", variant: "default" as const };
  if (avg >= 70) return { label: "Қаноатбахш", variant: "secondary" as const };
  return { label: "Хатар", variant: "destructive" as const };
};

export default function CuratorRatingsPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState("");

  const { data: semester } = useQuery({
    queryKey: ["curator-ratings-active-semester"],
    queryFn: async () => (await supabase.from("semesters").select("id, type").eq("is_current", true).maybeSingle()).data,
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["curator-ratings-subjects", groupId, semester?.id],
    enabled: !!groupId && !!semester,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("subject:subjects(id, name_tg)")
        .eq("group_id", groupId!)
        .eq("semester_id", semester!.id);
      const map = new Map<string, { id: string; name_tg: string }>();
      (data ?? []).forEach((row: any) => { if (row.subject) map.set(row.subject.id, row.subject); });
      return Array.from(map.values());
    },
  });

  useEffect(() => {
    if (!subjectId && subjects.length > 0) setSubjectId(subjects[0].id);
    if (subjectId && subjects.length > 0 && !subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  const { data: students = [] } = useQuery({
    queryKey: ["curator-ratings-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const studentIds = useMemo(() => students.map((s) => s.id), [students]);

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ["curator-ratings", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select("student_id, kind, score")
        .eq("group_id", groupId!)
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      return (data ?? []) as RatingRow[];
    },
  });

  const ratingMap = useMemo(() => {
    const map = new Map<string, { R1?: number; R2?: number }>();
    ratings.forEach((r) => {
      const row = map.get(r.student_id) ?? {};
      row[r.kind] = r.score;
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
            <TrendingUp className="h-6 w-6 text-primary" />
            Рейтингҳои гурӯҳи {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Намоиши гурӯҳӣ, танҳо хондан</p>
        </div>
        <Select value={subjectId} onValueChange={setSubjectId}>
          <SelectTrigger className="w-full sm:w-72"><SelectValue placeholder="Фанро интихоб кунед" /></SelectTrigger>
          <SelectContent>
            {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        {subjects.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Барои ин гурӯҳ фан ёфт нашуд</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Донишҷӯ</TableHead>
                <TableHead className="text-center">R1</TableHead>
                <TableHead className="text-center">R2</TableHead>
                <TableHead className="text-center">Миёна</TableHead>
                <TableHead className="text-center">Ҳолат</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Боркунӣ...</TableCell></TableRow>
              ) : students.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Донишҷӯ ёфт нашуд</TableCell></TableRow>
              ) : students.map((s, index) => {
                const r = ratingMap.get(s.id);
                const values = [r?.R1, r?.R2].filter((v): v is number => typeof v === "number" && v >= 0);
                const avg = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
                const status = statusFor(avg);
                return (
                  <TableRow key={s.id}>
                    <TableCell className="text-xs text-muted-foreground">{index + 1}</TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">{s.profile?.last_name} {s.profile?.first_name}</div>
                      <div className="text-xs text-muted-foreground font-mono">{s.student_id_number ?? "—"}</div>
                    </TableCell>
                    <TableCell className="text-center text-sm font-medium">{r?.R1 === -1 ? "НБ" : r?.R1 ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-medium">{r?.R2 === -1 ? "НБ" : r?.R2 ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-bold">{avg === null ? "—" : avg.toFixed(1)}</TableCell>
                    <TableCell className="text-center"><Badge variant={status.variant}>{status.label}</Badge></TableCell>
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
