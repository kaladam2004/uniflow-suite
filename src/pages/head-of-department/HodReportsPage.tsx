import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Users, BookOpen, Clock } from "lucide-react";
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

export default function HodReportsPage() {
  const { user } = useAuth();

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-reports", user?.id],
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

  const { data: semester } = useQuery({
    queryKey: ["active-semester-hod-reports"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-reports-teachers", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id, academic_degree, profile:profiles(first_name, last_name)")
        .eq("department_id", headRole!.department_id!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const teacherIds = (teachers as any[]).map((t) => t.user_id);

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["hod-reports-loads", headRole?.department_id, semester?.id],
    enabled: !!semester && teacherIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(
          "id, teacher_id, hours_per_week, status, subject:subjects(id, name), group:groups(id, name)"
        )
        .eq("semester_id", semester!.id)
        .in("teacher_id", teacherIds)
        .is("deleted_at", null);
      if (error) throw error;
      return data ?? [];
    },
  });

  const teacherRows = useMemo(() => {
    return (teachers as any[]).map((t) => {
      const tLoads = (loads as any[]).filter((l) => l.teacher_id === t.user_id);
      const subjectIds = new Set(tLoads.map((l) => l.subject?.id));
      const groupIds = new Set(tLoads.map((l) => l.group?.id));
      const totalHours = tLoads.reduce(
        (acc, l) => acc + (l.hours_per_week ?? 0),
        0
      );
      const activeLoads = tLoads.filter((l) => l.status === "active").length;
      return {
        id: t.user_id,
        name:
          `${t.profile?.first_name ?? ""} ${t.profile?.last_name ?? ""}`.trim() ||
          "—",
        degree: t.academic_degree,
        subjects: subjectIds.size,
        groups: groupIds.size,
        hours: totalHours,
        active: activeLoads,
        total: tLoads.length,
      };
    });
  }, [teachers, loads]);

  const totals = useMemo(() => {
    const subjectIds = new Set((loads as any[]).map((l) => l.subject?.id));
    const groupIds = new Set((loads as any[]).map((l) => l.group?.id));
    return {
      teachers: teachers.length,
      subjects: subjectIds.size,
      groups: groupIds.size,
      hours: (loads as any[]).reduce((acc, l) => acc + (l.hours_per_week ?? 0), 0),
    };
  }, [teachers, loads]);

  const semesterLabel =
    semester?.type === "autumn"
      ? "Семестри тирамоҳ"
      : semester?.type === "spring"
        ? "Семестри баҳор"
        : "Семестри тобистон";

  const degreeLabel: Record<string, string> = {
    professor: "Профессор",
    associate_professor: "Дотсент",
    senior_lecturer: "Ст. муаллим",
    lecturer: "Муаллим",
    assistant: "Ассистент",
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <BarChart3 className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Гузоришҳои кафедра</h1>
          {semester && (
            <p className="text-sm text-muted-foreground">{semesterLabel}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: Users, label: "Омӯзгорон", value: totals.teachers },
          { icon: BookOpen, label: "Фанҳо", value: totals.subjects },
          { icon: Users, label: "Гурӯҳҳо", value: totals.groups },
          { icon: Clock, label: "Соат / ҳафта", value: totals.hours },
        ].map((s) => (
          <Card key={s.label} className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <s.icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">
                {isLoading ? "—" : s.value}
              </p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Гузориши омӯзгорон</h2>
          <p className="text-sm text-muted-foreground">
            Боргузорӣ ва фанҳои ҳар омӯзгор
          </p>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Боргузорӣ...
          </div>
        ) : teacherRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Омӯзгор ёфт нашуд
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Омӯзгор</TableHead>
                <TableHead>Дараҷа</TableHead>
                <TableHead className="text-right">Фанҳо</TableHead>
                <TableHead className="text-right">Гурӯҳҳо</TableHead>
                <TableHead className="text-right">Соат/ҳ</TableHead>
                <TableHead className="text-right">Фаъол/Ҷамъ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teacherRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {degreeLabel[row.degree] ?? row.degree}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{row.subjects}</TableCell>
                  <TableCell className="text-right">{row.groups}</TableCell>
                  <TableCell className="text-right font-mono">{row.hours}</TableCell>
                  <TableCell className="text-right">
                    <span
                      className={
                        row.active === row.total && row.total > 0
                          ? "text-green-600 font-medium"
                          : "text-muted-foreground"
                      }
                    >
                      {row.active}/{row.total}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {teacherRows.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {teacherRows.map((row) => {
            const tLoads = (loads as any[]).filter(
              (l) => l.teacher_id === row.id
            );
            return (
              <Card key={row.id} className="p-4 space-y-3">
                <div>
                  <p className="font-semibold">{row.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {degreeLabel[row.degree] ?? row.degree}
                  </p>
                </div>
                {tLoads.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">
                    Таъинот нест
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {tLoads.map((l: any) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="truncate max-w-[160px] text-muted-foreground">
                          {l.subject?.name ?? "—"} · {l.group?.name ?? "—"}
                        </span>
                        <span className="font-mono text-xs shrink-0 ml-2">
                          {l.hours_per_week}с/ҳ
                        </span>
                      </div>
                    ))}
                    <div className="border-t pt-2 flex justify-between text-sm font-semibold">
                      <span>Ҷамъ</span>
                      <span>{row.hours} с/ҳ</span>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
