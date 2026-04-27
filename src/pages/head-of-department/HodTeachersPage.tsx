import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users } from "lucide-react";

export default function HodTeachersPage() {
  const { user } = useAuth();

  const { data: headRole } = useQuery({
    queryKey: ["hod-role", user?.id],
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

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-teachers-full", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("*, profile:profiles(first_name, last_name, email, phone, avatar_url)")
        .eq("department_id", headRole!.department_id!);
      return data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Омӯзгорони кафедра</h2>
        <Badge variant="outline">{teachers.length}</Badge>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ному насаб</TableHead>
              <TableHead>Почта</TableHead>
              <TableHead>Телефон</TableHead>
              <TableHead>Унвон</TableHead>
              <TableHead>Дараҷа</TableHead>
              <TableHead>Таҷриба</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teachers.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Маълумот нест</TableCell></TableRow>
            ) : (teachers as any[]).map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.profile?.last_name} {t.profile?.first_name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{t.profile?.email}</TableCell>
                <TableCell className="text-sm">{t.profile?.phone ?? "—"}</TableCell>
                <TableCell className="text-sm">{t.position ?? "—"}</TableCell>
                <TableCell className="text-sm">{t.academic_degree ?? "—"}</TableCell>
                <TableCell className="text-sm">{t.experience_years ?? 0} сол</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
