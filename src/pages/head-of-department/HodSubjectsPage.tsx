import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookOpen } from "lucide-react";

export default function HodSubjectsPage() {
  const { user } = useAuth();

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-subj", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-subjects-page", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("*").eq("department_id", headRole!.department_id!).is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Фанҳои кафедра</h2>
        <Badge variant="outline">{subjects.length}</Badge>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Код</TableHead>
              <TableHead>Номи фан (тоҷ.)</TableHead>
              <TableHead>Номи фан (рус.)</TableHead>
              <TableHead>Кредит</TableHead>
              <TableHead>Намуд</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subjects.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Фан нест</TableCell></TableRow>
            ) : (subjects as any[]).map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-sm font-mono">{s.code ?? "—"}</TableCell>
                <TableCell className="font-medium text-sm">{s.name_tg}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{s.name_ru ?? "—"}</TableCell>
                <TableCell className="text-center text-sm">{s.credits ?? "—"}</TableCell>
                <TableCell className="text-sm">{s.subject_type ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
