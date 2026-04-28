import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";

export default function ParentPerformancePage() {
  const { user } = useAuth();

  const { data: links = [] } = useQuery({
    queryKey: ["parent-students", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("parent_students")
        .select("student_id")
        .eq("parent_id", user!.id);
      return data ?? [];
    },
  });

  const studentIds = (links as any[]).map((l) => l.student_id);

  const { data: students = [] } = useQuery({
    queryKey: ["parent-children-profiles", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles(first_name, last_name)")
        .in("id", studentIds);
      return data ?? [];
    },
  });

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ["parent-ratings", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select("id, student_id, score, kind, created_at, subject:subjects(name_tg)")
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const kindLabel = (k: string) => {
    if (k === "r1") return "R1";
    if (k === "r2") return "R2";
    if (k === "exam") return "Имтиҳон";
    return k;
  };

  const kindVariant = (k: string): "default" | "secondary" | "outline" => {
    if (k === "exam") return "default";
    if (k === "r1") return "secondary";
    return "outline";
  };

  const studentName = (sid: string) => {
    const s = (students as any[]).find((st) => st.id === sid);
    if (!s) return "—";
    return `${s.profile?.first_name ?? ""} ${s.profile?.last_name ?? ""}`.trim() || "—";
  };

  const avgPerStudent = (students as any[]).map((s) => {
    const sRatings = (ratings as any[]).filter((r) => r.student_id === s.id);
    const avg =
      sRatings.length > 0
        ? (sRatings.reduce((acc: number, r: any) => acc + (r.score ?? 0), 0) / sRatings.length).toFixed(1)
        : "—";
    return {
      id: s.id,
      name: `${s.profile?.first_name ?? ""} ${s.profile?.last_name ?? ""}`.trim() || "—",
      avg,
      count: sRatings.length,
    };
  });

  const recentRatings = (ratings as any[]).slice(0, 50);

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Волидайн · Натиҷаҳо</p>
        <h1 className="text-2xl font-bold">Натиҷаҳои таҳсили фарзанд</h1>
        <p className="text-muted-foreground">Баҳоҳои семестрӣ ва рейтинг</p>
      </div>

      {avgPerStudent.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {avgPerStudent.map((s) => (
            <Card key={s.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{s.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{s.avg}</p>
                <p className="text-sm text-muted-foreground">миёнаи бал ({s.count} ворид)</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Баҳоҳои охирин</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Боргузорӣ...</p>
          ) : recentRatings.length === 0 ? (
            <p className="text-muted-foreground">Маълумот мавҷуд нест.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ному насаб</TableHead>
                  <TableHead>Фан</TableHead>
                  <TableHead className="text-center">Бал</TableHead>
                  <TableHead className="text-center">Навъ</TableHead>
                  <TableHead>Сана</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRatings.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell>{studentName(r.student_id)}</TableCell>
                    <TableCell>{(r.subject as any)?.name_tg ?? "—"}</TableCell>
                    <TableCell className="text-center font-semibold">{r.score ?? "—"}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={kindVariant(r.kind)}>{kindLabel(r.kind)}</Badge>
                    </TableCell>
                    <TableCell>{r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
