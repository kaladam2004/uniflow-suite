import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ParentAttendancePage() {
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

  const { data: attendance = [], isLoading } = useQuery({
    queryKey: ["parent-attendance", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance")
        .select("student_id, status")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  const statsPerStudent = (students as any[]).map((s) => {
    const records = (attendance as any[]).filter((a) => a.student_id === s.id);
    const present = records.filter((a) => a.status === "present").length;
    const absent = records.filter((a) => a.status === "absent").length;
    const late = records.filter((a) => a.status === "late").length;
    const excused = records.filter((a) => a.status === "excused").length;
    const total = records.length;
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;
    return {
      id: s.id,
      name: `${s.profile?.first_name ?? ""} ${s.profile?.last_name ?? ""}`.trim(),
      present,
      absent,
      late,
      excused,
      total,
      pct,
    };
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Волидайн · Иштирок</p>
        <h1 className="text-2xl font-bold">Иштироки фарзанд</h1>
        <p className="text-muted-foreground">Ҳузур ва ғоибии фарзанд дар дарсҳо</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Омори иштирок</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Боргузорӣ...</p>
          ) : statsPerStudent.length === 0 ? (
            <p className="text-muted-foreground">Маълумот мавҷуд нест.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ному насаб</TableHead>
                  <TableHead className="text-center">Ҳозир</TableHead>
                  <TableHead className="text-center">Ғоиб</TableHead>
                  <TableHead className="text-center">Дер</TableHead>
                  <TableHead className="text-center">Узрнок</TableHead>
                  <TableHead className="text-center">Иштирок %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {statsPerStudent.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.name || "—"}</TableCell>
                    <TableCell className="text-center text-green-600 font-semibold">{s.present}</TableCell>
                    <TableCell className="text-center text-red-600 font-semibold">{s.absent}</TableCell>
                    <TableCell className="text-center text-yellow-600 font-semibold">{s.late}</TableCell>
                    <TableCell className="text-center text-blue-600 font-semibold">{s.excused}</TableCell>
                    <TableCell className="text-center font-bold">{s.pct}%</TableCell>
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
