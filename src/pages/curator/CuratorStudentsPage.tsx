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
import { Users } from "lucide-react";

type StudentRow = {
  id: string;
  student_id_number: string;
  course: number;
  status: string;
  profile: { first_name: string; last_name: string } | null;
};

export default function CuratorStudentsPage() {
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

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["curator-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, course, status, profile:profiles(first_name, last_name)")
        .eq("group_id", groupId!)
        .order("student_id_number");
      if (error) throw error;
      return (data ?? []) as StudentRow[];
    },
  });

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "inactive") return "Ғайрифаъол";
    return s;
  };

  const statusVariant = (
    s: string
  ): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "active") return "default";
    if (s === "inactive") return "secondary";
    return "outline";
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Донишҷӯёни гурӯҳ</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳамагӣ донишҷӯён</span>
          <span className="text-3xl font-bold">{students.length}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Фаъол</span>
          <span className="text-3xl font-bold text-green-600">
            {students.filter((s) => s.status === "active").length}
          </span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ғайрифаъол</span>
          <span className="text-3xl font-bold text-muted-foreground">
            {students.filter((s) => s.status !== "active").length}
          </span>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : students.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Рақами студентӣ</TableHead>
                <TableHead>Насаб ва ном</TableHead>
                <TableHead>Курс</TableHead>
                <TableHead>Ҳолат</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student, idx) => (
                <TableRow key={student.id}>
                  <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell className="font-mono text-sm">
                    {student.student_id_number}
                  </TableCell>
                  <TableCell>
                    {student.profile
                      ? `${student.profile.last_name} ${student.profile.first_name}`
                      : "—"}
                  </TableCell>
                  <TableCell>{student.course}-курс</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(student.status)}>
                      {statusLabel(student.status)}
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
