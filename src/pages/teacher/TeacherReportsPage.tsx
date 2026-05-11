import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Users, Clock, BarChart3, CalendarDays } from "lucide-react";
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

export default function TeacherReportsPage() {
  const { user } = useAuth();

  const { data: semester } = useQuery({
    queryKey: ["active-semester-reports"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id, type")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["teacher-reports-loads", user?.id, semester?.id],
    enabled: !!user && !!semester,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(
          "id, hours_per_week, lecture_hours, seminar_hours, lab_hours, status, subject:subjects(id, name_tg, name_ru, code), group:groups(id, name)"
        )
        .eq("teacher_id", user!.id)
        .eq("semester_id", semester!.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const stats = useMemo(() => {
    const subjectIds = new Set((loads as any[]).map((l) => l.subject?.id));
    const groupIds = new Set((loads as any[]).map((l) => l.group?.id));
    const totalHours = (loads as any[]).reduce(
      (acc, l) => acc + (l.hours_per_week ?? 0),
      0
    );
    return {
      subjects: subjectIds.size,
      groups: groupIds.size,
      hours: totalHours,
      loads: loads.length,
    };
  }, [loads]);

  const semesterLabel =
    semester?.type === "autumn"
      ? "Семестри тирамоҳ"
      : semester?.type === "spring"
        ? "Семестри баҳор"
        : "Семестри тобистон";

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <BarChart3 className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Гузоришҳои таълимӣ</h1>
          {semester && (
            <p className="text-sm text-muted-foreground">{semesterLabel}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { icon: BookOpen, label: "Фанҳо", value: stats.subjects },
          { icon: Users, label: "Гурӯҳҳо", value: stats.groups },
          { icon: Clock, label: "Соат / ҳафта", value: stats.hours },
          { icon: CalendarDays, label: "Таъинотҳо", value: stats.loads },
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
          <h2 className="font-semibold">Таъинотҳои дарсӣ</h2>
          <p className="text-sm text-muted-foreground">
            Фанҳо ва гурӯҳҳои ҷорӣ
          </p>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Боргузорӣ...
          </div>
        ) : loads.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Дар ин семестр таъинот нест
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Фан</TableHead>
                <TableHead>Рамз</TableHead>
                <TableHead>Гурӯҳ</TableHead>
                <TableHead className="text-right">Соат/ҳ</TableHead>
                <TableHead className="text-right">Маъруза</TableHead>
                <TableHead className="text-right">Семинар</TableHead>
                <TableHead className="text-right">Амалӣ</TableHead>
                <TableHead>Ҳолат</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(loads as any[]).map((load) => (
                <TableRow key={load.id}>
                  <TableCell className="font-medium">
                    {load.subject?.name_tg ?? load.subject?.name_ru ?? "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">
                    {load.subject?.code ?? "—"}
                  </TableCell>
                  <TableCell>{load.group?.name ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    {load.hours_per_week}
                  </TableCell>
                  <TableCell className="text-right">
                    {load.lecture_hours}
                  </TableCell>
                  <TableCell className="text-right">
                    {load.seminar_hours}
                  </TableCell>
                  <TableCell className="text-right">
                    {load.lab_hours}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        load.status === "active"
                          ? "default"
                          : load.status === "pending"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {load.status === "active"
                        ? "Фаъол"
                        : load.status === "pending"
                          ? "Интизорӣ"
                          : load.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {loads.length > 0 && (
        <Card>
          <div className="p-4 border-b">
            <h2 className="font-semibold">Соатҳо аз рӯи гурӯҳ</h2>
          </div>
          <div className="p-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Array.from(
              new Map(
                (loads as any[]).map((l) => [l.group?.id, l.group])
              ).values()
            )
              .filter(Boolean)
              .map((group: any) => {
                const groupLoads = (loads as any[]).filter(
                  (l) => l.group?.id === group.id
                );
                const totalH = groupLoads.reduce(
                  (acc: number, l: any) => acc + (l.hours_per_week ?? 0),
                  0
                );
                return (
                  <div
                    key={group.id}
                    className="rounded-lg border p-3 space-y-2"
                  >
                    <div className="font-medium">{group.name}</div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      {groupLoads.map((l: any) => (
                        <div key={l.id} className="flex justify-between">
                          <span className="truncate max-w-[160px]">
                            {l.subject?.name_tg ?? l.subject?.name_ru ?? "—"}
                          </span>
                          <span className="font-mono text-xs">
                            {l.hours_per_week}с/ҳ
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t pt-2 flex justify-between text-sm font-semibold">
                      <span>Ҷамъ</span>
                      <span>{totalH} с/ҳ</span>
                    </div>
                  </div>
                );
              })}
          </div>
        </Card>
      )}
    </div>
  );
}
