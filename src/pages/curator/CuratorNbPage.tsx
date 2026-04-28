import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertTriangle } from "lucide-react";

type StudentBase = {
  id: string;
  profile: { first_name: string; last_name: string } | null;
};

type NbRecord = {
  id: string;
  student_id: string;
  nb_count: number;
  semester_id: string | null;
  created_at: string;
};

type NbRow = NbRecord & {
  fullName: string;
};

export default function CuratorNbPage() {
  const { user } = useAuth();

  const { data: curatorRole } = useQuery({
    queryKey: ["curator-role", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("group_id")
        .eq("user_id", user!.id)
        .eq("role", "curator")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });
  const groupId = curatorRole?.group_id;

  const { data: students = [] } = useQuery({
    queryKey: ["curator-students-base", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, profile:profiles(first_name, last_name)")
        .eq("group_id", groupId!);
      if (error) throw error;
      return (data ?? []) as StudentBase[];
    },
  });

  const studentIds = students.map((s) => s.id);

  const { data: nbRows = [], isLoading } = useQuery({
    queryKey: ["curator-nb", groupId, studentIds],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nb_records")
        .select("id, student_id, absence_count, semester_id, created_at")
        .in("student_id", studentIds)
        .order("absence_count", { ascending: false });
      if (error) throw error;
      const raw = (data ?? []).map((r: any) => ({
        id: r.id,
        student_id: r.student_id,
        nb_count: r.absence_count ?? 0,
        semester_id: r.semester_id,
        created_at: r.created_at,
      })) as unknown as NbRecord[];
      return raw.map((r): NbRow => {
        const student = students.find((s) => s.id === r.student_id);
        return {
          ...r,
          fullName: student?.profile
            ? `${student.profile.last_name} ${student.profile.first_name}`
            : "—",
        };
      });
    },
  });

  const nbSeverity = (count: number): "destructive" | "secondary" | "outline" => {
    if (count >= 54) return "destructive";
    if (count >= 36) return "secondary";
    return "outline";
  };

  const nbLevel = (count: number) => {
    if (count >= 54) return "Хатари баланд";
    if (count >= 36) return "Огоҳии 2";
    if (count >= 20) return "Огоҳии 1";
    return "Меъёр";
  };

  const highRisk = nbRows.filter((r) => r.nb_count >= 36).length;
  const totalNb = nbRows.reduce((sum, r) => sum + r.nb_count, 0);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <AlertTriangle className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">НБ — ғоибии бесабаб</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳамагӣ сабтҳо</span>
          <span className="text-3xl font-bold">{nbRows.length}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Хатари баланд (≥36 соат)</span>
          <span className="text-3xl font-bold text-red-600">{highRisk}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳамагӣ НБ соат</span>
          <span className="text-3xl font-bold text-orange-600">{totalNb}</span>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : nbRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Насаб ва ном</TableHead>
                <TableHead className="text-center">НБ соат</TableHead>
                <TableHead>Семестр</TableHead>
                <TableHead>Сатҳ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nbRows.map((row, idx) => (
                <TableRow key={row.id}>
                  <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell>{row.fullName}</TableCell>
                  <TableCell className="text-center font-bold text-red-600">
                    {row.nb_count}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {row.semester_id ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={nbSeverity(row.nb_count)}>
                      {nbLevel(row.nb_count)}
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
