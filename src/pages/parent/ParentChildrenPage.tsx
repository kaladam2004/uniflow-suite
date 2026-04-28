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

export default function ParentChildrenPage() {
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

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["parent-children", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(
          "id, student_id_number, course, status, profile:profiles(first_name, last_name), group:groups(name), faculty:faculties(name_tg)"
        )
        .in("id", studentIds);
      return data ?? [];
    },
  });

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "inactive") return "Ғайрифаъол";
    if (s === "graduated") return "Хатмкарда";
    if (s === "expelled") return "Ихроҷшуда";
    return s;
  };

  const statusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "active") return "default";
    if (s === "graduated") return "secondary";
    if (s === "expelled") return "destructive";
    return "outline";
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Волидайн · Фарзандон</p>
        <h1 className="text-2xl font-bold">Фарзандони ман</h1>
        <p className="text-muted-foreground">Рӯйхати фарзандоне, ки ба ҳисоби шумо пайваст шудаанд</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Донишҷӯён ({(students as any[]).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Боргузорӣ...</p>
          ) : (students as any[]).length === 0 ? (
            <p className="text-muted-foreground">Фарзанде пайваст нашудааст.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID-и донишҷӯ</TableHead>
                  <TableHead>Ному насаб</TableHead>
                  <TableHead>Гурӯҳ</TableHead>
                  <TableHead>Факултет</TableHead>
                  <TableHead>Курс</TableHead>
                  <TableHead>Ҳолат</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(students as any[]).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono">{s.student_id_number}</TableCell>
                    <TableCell>
                      {s.profile?.first_name} {s.profile?.last_name}
                    </TableCell>
                    <TableCell>{s.group?.name ?? "—"}</TableCell>
                    <TableCell>{s.faculty?.name_tg ?? "—"}</TableCell>
                    <TableCell>{s.course}-курс</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(s.status)}>{statusLabel(s.status)}</Badge>
                    </TableCell>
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
