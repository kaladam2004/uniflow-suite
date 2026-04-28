import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClipboardCheck } from "lucide-react";

type StudentBase = {
  id: string;
  profile: { first_name: string; last_name: string } | null;
};

type AttendanceRecord = {
  student_id: string;
  status: string;
};

type AttendanceSummary = {
  student_id: string;
  fullName: string;
  present: number;
  absent: number;
  total: number;
  percentage: number;
};

export default function CuratorAttendancePage() {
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

  const { data: attendanceRows = [], isLoading } = useQuery({
    queryKey: ["curator-attendance", groupId, studentIds],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance")
        .select("student_id, status")
        .in("student_id", studentIds);
      if (error) throw error;
      return (data ?? []) as AttendanceRecord[];
    },
  });

  const summaries: AttendanceSummary[] = students.map((student) => {
    const records = attendanceRows.filter((r) => r.student_id === student.id);
    const present = records.filter(
      (r) => r.status === "present" || r.status === "late"
    ).length;
    const absent = records.filter(
      (r) => r.status === "absent"
    ).length;
    const total = records.length;
    const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
    return {
      student_id: student.id,
      fullName: student.profile
        ? `${student.profile.last_name} ${student.profile.first_name}`
        : "—",
      present,
      absent,
      total,
      percentage,
    };
  });

  const avgPercentage =
    summaries.length > 0
      ? Math.round(
          summaries.reduce((sum, s) => sum + s.percentage, 0) / summaries.length
        )
      : 0;

  const percentageColor = (pct: number) => {
    if (pct >= 80) return "text-green-600";
    if (pct >= 60) return "text-yellow-600";
    return "text-red-600";
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <ClipboardCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Иштироки гурӯҳ</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳамагӣ донишҷӯён</span>
          <span className="text-3xl font-bold">{students.length}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Миёнаи иштирок</span>
          <span className={`text-3xl font-bold ${percentageColor(avgPercentage)}`}>
            {avgPercentage}%
          </span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Иштирок &lt; 70%</span>
          <span className="text-3xl font-bold text-red-600">
            {summaries.filter((s) => s.percentage < 70).length}
          </span>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : summaries.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Насаб ва ном</TableHead>
                <TableHead className="text-center">Ҳозир</TableHead>
                <TableHead className="text-center">Ғоиб</TableHead>
                <TableHead className="text-center">Ҳамагӣ</TableHead>
                <TableHead className="text-center">Иштирок %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summaries.map((s, idx) => (
                <TableRow key={s.student_id}>
                  <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell>{s.fullName}</TableCell>
                  <TableCell className="text-center text-green-600 font-medium">
                    {s.present}
                  </TableCell>
                  <TableCell className="text-center text-red-600 font-medium">
                    {s.absent}
                  </TableCell>
                  <TableCell className="text-center">{s.total}</TableCell>
                  <TableCell className={`text-center font-bold ${percentageColor(s.percentage)}`}>
                    {s.percentage}%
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
