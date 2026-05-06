import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Award, CalendarDays } from "lucide-react";

const SESSION_LABEL: Record<string, string> = {
  regular: "Асосӣ", retake1: "Барқарорӣ 1", retake2: "Барқарорӣ 2", commission: "Комиссия",
};
const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  draft: "outline", scheduled: "secondary", in_progress: "default", finished: "default", cancelled: "destructive",
};

export default function HodExamsPage() {
  const { user } = useAuth();
  const [session, setSession] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-exams", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("department_id")
        .eq("user_id", user!.id)
        .eq("role", "head_of_department")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });

  const { data: subjectIds = [] } = useQuery({
    queryKey: ["hod-exams-subjects", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("id")
        .eq("department_id", headRole!.department_id!)
        .is("deleted_at", null);
      return (data ?? []).map((s) => s.id as string);
    },
  });

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["hod-exams", subjectIds.length],
    enabled: subjectIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("exams")
        .select("id, exam_date, session, status, duration_minutes, is_published, notes, subject:subjects(name_tg, code), group:groups(name), examiner:profiles!exams_examiner_id_fkey(first_name, last_name), classroom:classrooms(name)")
        .in("subject_id", subjectIds)
        .order("exam_date", { ascending: false });
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    return (exams as any[]).filter((e) => (session === "all" || e.session === session) && (status === "all" || e.status === status));
  }, [exams, session, status]);

  const stats = useMemo(() => {
    const total = (exams as any[]).length;
    const upcoming = (exams as any[]).filter((e) => new Date(e.exam_date) >= new Date()).length;
    const published = (exams as any[]).filter((e) => e.is_published).length;
    return { total, upcoming, published };
  }, [exams]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center gap-2">
        <Award className="h-5 w-5 text-primary" />
        <div>
          <h1 className="text-xl font-bold">Имтиҳонҳои кафедра</h1>
          <p className="text-sm text-muted-foreground">Имтиҳонҳои фанҳои кафедра дар ҳамаи гурӯҳҳо</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4"><p className="text-xs text-muted-foreground">Ҳамагӣ</p><p className="text-2xl font-bold">{stats.total}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Дар оянда</p><p className="text-2xl font-bold">{stats.upcoming}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Нашршуда</p><p className="text-2xl font-bold">{stats.published}</p></Card>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={session} onValueChange={setSession}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама сессияҳо</SelectItem>
            <SelectItem value="regular">Асосӣ</SelectItem>
            <SelectItem value="retake1">Барқарорӣ 1</SelectItem>
            <SelectItem value="retake2">Барқарорӣ 2</SelectItem>
            <SelectItem value="commission">Комиссия</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
            <SelectItem value="draft">Лоиҳа</SelectItem>
            <SelectItem value="scheduled">Тарҳрезишуда</SelectItem>
            <SelectItem value="in_progress">Дар ҷараён</SelectItem>
            <SelectItem value="finished">Анҷомёфта</SelectItem>
            <SelectItem value="cancelled">Бекор</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Сана</TableHead>
              <TableHead>Фан</TableHead>
              <TableHead>Гурӯҳ</TableHead>
              <TableHead>Имтиҳонгир</TableHead>
              <TableHead>Аудитория</TableHead>
              <TableHead>Сессия</TableHead>
              <TableHead>Ҳолат</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Боргузорӣ...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Имтиҳон нест</TableCell></TableRow>
            ) : filtered.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="text-sm">
                  <div className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />{new Date(e.exam_date).toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{e.duration_minutes} дақ.</div>
                </TableCell>
                <TableCell className="font-medium text-sm">{e.subject?.name_tg ?? "—"}<div className="text-xs text-muted-foreground font-mono">{e.subject?.code}</div></TableCell>
                <TableCell className="text-sm">{e.group?.name ?? "—"}</TableCell>
                <TableCell className="text-sm">{e.examiner ? `${e.examiner.last_name ?? ""} ${e.examiner.first_name ?? ""}`.trim() : "—"}</TableCell>
                <TableCell className="text-sm">{e.classroom?.name ?? "—"}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{SESSION_LABEL[e.session] ?? e.session}</Badge></TableCell>
                <TableCell><Badge variant={STATUS_VARIANT[e.status] ?? "outline"} className="text-xs">{e.status}</Badge>{e.is_published && <Badge variant="secondary" className="text-xs ml-1">Нашр</Badge>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
