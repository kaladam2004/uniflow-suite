import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Briefcase, Plus } from "lucide-react";
import { toast } from "sonner";

export default function HodLoadsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-loads", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id, faculty_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-teachers-loads", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase.from("teacher_profiles").select("user_id, profile:profiles(first_name, last_name)").eq("department_id", headRole!.department_id!);
      return data ?? [];
    },
  });

  const { data: loads = [] } = useQuery({
    queryKey: ["hod-loads-page", headRole?.department_id, teachers.length],
    enabled: teachers.length > 0,
    queryFn: async () => {
      const ids = (teachers as any[]).map((t) => t.user_id).filter(Boolean);
      const { data } = await supabase.from("teacher_loads").select("*, teacher:profiles(first_name, last_name), subject:subjects(name_tg), group:groups(name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", ids).is("deleted_at", null).order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["hod-subjects-loads", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg").eq("department_id", headRole!.department_id!).is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["hod-groups-loads", headRole?.faculty_id],
    enabled: !!headRole?.faculty_id,
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").eq("faculty_id", headRole!.faculty_id!).is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["hod-semesters"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, academic_year:academic_years(name)").order("start_date", { ascending: false }).limit(6);
      return data ?? [];
    },
  });

  const assign = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("teacher_loads").insert({
        teacher_id: form.teacher_id,
        subject_id: form.subject_id,
        group_id: form.group_id,
        semester_id: form.semester_id,
        hours_per_week: Number(form.hours_per_week) || 2,
        assigned_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hod-loads-page"] });
      setOpen(false);
      setForm({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });
      toast.success("Юклама таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teacher_loads").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["hod-loads-page"] }); toast.success("Ҳазф шуд"); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold">Юкламаҳои омӯзгорон</h2>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />Илова</Button>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Омӯзгор</TableHead>
              <TableHead>Фан</TableHead>
              <TableHead>Гурӯҳ</TableHead>
              <TableHead>Семестр</TableHead>
              <TableHead>Соат</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loads.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Юклама нест</TableCell></TableRow>
            ) : (loads as any[]).map((l) => (
              <TableRow key={l.id}>
                <TableCell className="text-sm font-medium">{l.teacher?.last_name} {l.teacher?.first_name}</TableCell>
                <TableCell className="text-sm">{l.subject?.name_tg}</TableCell>
                <TableCell className="text-sm">{l.group?.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{l.semester?.academic_year?.name} — {l.semester?.type}</TableCell>
                <TableCell className="text-center text-sm">{l.hours_per_week}</TableCell>
                <TableCell><Button size="sm" variant="ghost" className="text-destructive h-7 text-xs" onClick={() => remove.mutate(l.id)}>Ҳазф</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Юклама таъин кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Омӯзгор</Label>
              <Select value={form.teacher_id} onValueChange={(v) => setForm((p) => ({ ...p, teacher_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб..." /></SelectTrigger>
                <SelectContent>{(teachers as any[]).map((t) => <SelectItem key={t.user_id} value={t.user_id}>{t.profile?.last_name} {t.profile?.first_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Фан</Label>
              <Select value={form.subject_id} onValueChange={(v) => setForm((p) => ({ ...p, subject_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб..." /></SelectTrigger>
                <SelectContent>{(subjects as any[]).map((s) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Гурӯҳ</Label>
              <Select value={form.group_id} onValueChange={(v) => setForm((p) => ({ ...p, group_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб..." /></SelectTrigger>
                <SelectContent>{(groups as any[]).map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Семестр</Label>
              <Select value={form.semester_id} onValueChange={(v) => setForm((p) => ({ ...p, semester_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Интихоб..." /></SelectTrigger>
                <SelectContent>{(semesters as any[]).map((s) => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Соат / ҳафта</Label><Input type="number" value={form.hours_per_week} onChange={(e) => setForm((p) => ({ ...p, hours_per_week: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Бекор</Button>
            <Button onClick={() => assign.mutate()} disabled={assign.isPending || !form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id}>Сабт</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
