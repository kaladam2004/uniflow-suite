import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users } from "lucide-react";

export default function TeacherGroupsPage() {
  const { user } = useAuth();

  const { data: loads = [] } = useQuery({
    queryKey: ["teacher-groups-page", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, hours_per_week, subject:subjects(name_tg, code), group:groups(id, name, course, faculty:faculties(name_tg)), semester:semesters(type, academic_year:academic_years(name))")
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Гурӯҳҳои ман</h2>
        <Badge variant="outline">{loads.length}</Badge>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Гурӯҳ</TableHead>
              <TableHead>Курс</TableHead>
              <TableHead>Факултет</TableHead>
              <TableHead>Фан</TableHead>
              <TableHead>Семестр</TableHead>
              <TableHead className="text-center">Соат/ҳафта</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loads.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Юклама нест</TableCell></TableRow>
            ) : (loads as any[]).map((l) => (
              <TableRow key={l.id}>
                <TableCell className="font-medium text-sm">{l.group?.name}</TableCell>
                <TableCell className="text-sm">{l.group?.course}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{l.group?.faculty?.name_tg}</TableCell>
                <TableCell className="text-sm">{l.subject?.name_tg} <span className="text-xs text-muted-foreground">({l.subject?.code})</span></TableCell>
                <TableCell className="text-sm text-muted-foreground">{l.semester?.academic_year?.name} — {l.semester?.type}</TableCell>
                <TableCell className="text-center text-sm">{l.hours_per_week}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
