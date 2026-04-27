import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollText, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

export default function HodSyllabiPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-syl", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-teachers-syl", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase.from("teacher_profiles").select("user_id").eq("department_id", headRole!.department_id!);
      return data ?? [];
    },
  });

  const { data: syllabi = [] } = useQuery({
    queryKey: ["hod-syllabi-all", headRole?.department_id, teachers.length],
    enabled: teachers.length > 0,
    queryFn: async () => {
      const ids = (teachers as any[]).map((t) => t.user_id).filter(Boolean);
      const { data } = await supabase.from("syllabi").select("*, subject:subjects(name_tg), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", ids).order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const update: any = { status };
      if (status === "approved") { update.approved_by = user!.id; update.approved_at = new Date().toISOString(); }
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["hod-syllabi-all"] }); toast.success("Сабт шуд"); },
  });

  const filterBy = (status: string) => (syllabi as any[]).filter((s) => s.status === status);

  const renderTable = (rows: any[], showActions: boolean) => (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Унвон</TableHead>
            <TableHead>Омӯзгор</TableHead>
            <TableHead>Фан</TableHead>
            <TableHead>Семестр</TableHead>
            <TableHead>Ҳолат</TableHead>
            {showActions && <TableHead>Амал</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow><TableCell colSpan={showActions ? 6 : 5} className="text-center py-6 text-muted-foreground">Маълумот нест</TableCell></TableRow>
          ) : rows.map((s) => (
            <TableRow key={s.id}>
              <TableCell className="font-medium text-sm">{s.title}</TableCell>
              <TableCell className="text-sm">{s.teacher?.last_name} {s.teacher?.first_name}</TableCell>
              <TableCell className="text-sm">{s.subject?.name_tg}</TableCell>
              <TableCell className="text-sm text-muted-foreground">{s.semester?.academic_year?.name} — {s.semester?.type}</TableCell>
              <TableCell><Badge variant="outline" className="text-xs">{s.status}</Badge></TableCell>
              {showActions && (
                <TableCell>
                  <div className="flex gap-2">
                    <Button size="sm" className="bg-green-600 hover:bg-green-700 h-7 text-xs" onClick={() => review.mutate({ id: s.id, status: "approved" })}><CheckCircle className="h-3 w-3 mr-1" />Тасдиқ</Button>
                    <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => review.mutate({ id: s.id, status: "rejected" })}><XCircle className="h-3 w-3 mr-1" />Рад</Button>
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ScrollText className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Силлабусҳои кафедра</h2>
      </div>
      <Tabs defaultValue="submitted">
        <TabsList>
          <TabsTrigger value="submitted">Дар интизор <Badge className="ml-1 text-xs" variant="secondary">{filterBy("submitted").length}</Badge></TabsTrigger>
          <TabsTrigger value="approved">Тасдиқшуда</TabsTrigger>
          <TabsTrigger value="rejected">Радшуда</TabsTrigger>
          <TabsTrigger value="draft">Лоиҳа</TabsTrigger>
        </TabsList>
        <TabsContent value="submitted">{renderTable(filterBy("submitted"), true)}</TabsContent>
        <TabsContent value="approved">{renderTable(filterBy("approved"), false)}</TabsContent>
        <TabsContent value="rejected">{renderTable(filterBy("rejected"), false)}</TabsContent>
        <TabsContent value="draft">{renderTable(filterBy("draft"), false)}</TabsContent>
      </Tabs>
    </div>
  );
}
