import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";

export default function HodTeachersPage() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const [form, setForm] = useState({ position: "", academic_degree: "", experience_years: "" });
  const qc = useQueryClient();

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

  const saveTeacher = async () => {
    try {
      const { error } = await supabase.from("teacher_profiles").update({
        position: form.position,
        academic_degree: form.academic_degree as any,
        experience_years: parseInt(form.experience_years, 10) || 0,
      }).eq("id", editingTeacher.id);
      if (error) throw error;
      toast.success("Маълумот навсозӣ шуд");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["hod-teachers-full"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleEdit = (t: any) => {
    setEditingTeacher(t);
    setForm({
      position: t.position || "",
      academic_degree: t.academic_degree || "",
      experience_years: t.experience_years ? t.experience_years.toString() : "",
    });
    setOpen(true);
  };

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
              <TableHead className="text-right">Амал</TableHead>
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
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => handleEdit(t)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Таҳрири маълумоти омӯзгор</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Вазифа</Label>
              <Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="col-span-3 text-sm h-8" placeholder="Масалан: Дотсент" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Дараҷаи илмӣ</Label>
              <Input value={form.academic_degree} onChange={(e) => setForm({ ...form, academic_degree: e.target.value })} className="col-span-3 text-sm h-8" placeholder="Масалан: Номзади илмҳои техникӣ" />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-xs">Таҷриба (сол)</Label>
              <Input type="number" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} className="col-span-3 text-sm h-8" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Бекор</Button>
            <Button onClick={saveTeacher}>Сабт</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
