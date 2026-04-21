import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, Users, ScrollText, Plus, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

export default function HeadOfDepartmentPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const [assignDialog, setAssignDialog] = useState(false);
  const [form, setForm] = useState({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });

  // Head's department
  const { data: headRole } = useQuery({
    queryKey: ["head-role", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id, faculty_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: department } = useQuery({
    queryKey: ["head-dept", headRole?.department_id],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("*, faculty:faculties(name_tg)").eq("id", headRole!.department_id!).maybeSingle();
      return data;
    },
    enabled: !!headRole?.department_id,
  });

  // Teachers in department
  const { data: teachers = [] } = useQuery({
    queryKey: ["head-teachers", headRole?.department_id],
    queryFn: async () => {
      const { data } = await supabase.from("teacher_profiles").select("*, profile:profiles(first_name, last_name, email), department:departments(name_tg)").eq("department_id", headRole!.department_id!);
      return data ?? [];
    },
    enabled: !!headRole?.department_id,
  });

  // Teacher loads
  const { data: loads = [] } = useQuery({
    queryKey: ["head-loads", headRole?.department_id],
    queryFn: async () => {
      const teacherIds = teachers.map((t: any) => t.user_id).filter(Boolean);
      if (!teacherIds.length) return [];
      const { data } = await supabase.from("teacher_loads").select("*, teacher:profiles(first_name, last_name), subject:subjects(name_tg), group:groups(name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", teacherIds).is("deleted_at", null).order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: teachers.length > 0,
  });

  // Syllabi pending approval
  const { data: pendingSyllabi = [] } = useQuery({
    queryKey: ["head-syllabi", headRole?.department_id],
    queryFn: async () => {
      const teacherIds = teachers.map((t: any) => t.user_id).filter(Boolean);
      if (!teacherIds.length) return [];
      const { data } = await supabase.from("syllabi").select("*, subject:subjects(name_tg), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", teacherIds).eq("status", "submitted").order("created_at");
      return data ?? [];
    },
    enabled: teachers.length > 0,
  });

  // For selects in assign dialog
  const { data: subjects = [] } = useQuery({
    queryKey: ["head-subjects", headRole?.department_id],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg").eq("department_id", headRole!.department_id!).is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!headRole?.department_id,
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["head-groups", headRole?.faculty_id],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").eq("faculty_id", headRole!.faculty_id!).is("deleted_at", null);
      return data ?? [];
    },
    enabled: !!headRole?.faculty_id,
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters-active"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, academic_year:academic_years(name)").order("start_date", { ascending: false }).limit(6);
      return data ?? [];
    },
  });

  const assignLoad = useMutation({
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
      qc.invalidateQueries({ queryKey: ["head-loads"] });
      setAssignDialog(false);
      setForm({ teacher_id: "", subject_id: "", group_id: "", semester_id: "", hours_per_week: "2" });
      toast.success("Юклама таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const removeLoad = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teacher_loads").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["head-loads"] }); toast.success("Юклама бардошта шуд"); },
    onError: () => toast.error("Хато"),
  });

  const reviewSyllabus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const update: any = { status };
      if (status === "approved") { update.approved_by = user!.id; update.approved_at = new Date().toISOString(); }
      if (notes) update.review_notes = notes;
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["head-syllabi"] }); toast.success("Ҳолат навсозӣ шуд"); },
    onError: () => toast.error("Хато"),
  });

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center gap-3">
        <Briefcase className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">{department?.name_tg ?? "Кафедраи ман"}</h1>
          <p className="text-sm text-muted-foreground">{department?.faculty?.name_tg}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Омӯзгорон</p>
            <p className="text-3xl font-bold mt-1">{teachers.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Юкламаҳо</p>
            <p className="text-3xl font-bold mt-1">{loads.length}</p>
          </CardContent>
        </Card>
        <Card className={pendingSyllabi.length > 0 ? "border-yellow-300 dark:border-yellow-700" : ""}>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Силлабус дар интизор</p>
            <p className={`text-3xl font-bold mt-1 ${pendingSyllabi.length > 0 ? "text-yellow-600" : ""}`}>{pendingSyllabi.length}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="teachers">
        <TabsList>
          <TabsTrigger value="teachers"><Users className="h-3.5 w-3.5 mr-1" />Омӯзгорон</TabsTrigger>
          <TabsTrigger value="loads"><Briefcase className="h-3.5 w-3.5 mr-1" />Юкламаҳо</TabsTrigger>
          <TabsTrigger value="syllabi">
            <ScrollText className="h-3.5 w-3.5 mr-1" />Силлабусҳо
            {pendingSyllabi.length > 0 && <Badge className="ml-1 bg-yellow-500 text-white text-xs">{pendingSyllabi.length}</Badge>}
          </TabsTrigger>
        </TabsList>

        {/* Teachers tab */}
        <TabsContent value="teachers">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Омӯзгор</TableHead>
                  <TableHead>Почта</TableHead>
                  <TableHead>Унвон</TableHead>
                  <TableHead>Юкламаҳо</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">Омӯзгор нест</TableCell></TableRow>
                ) : (teachers as any[]).map(t => {
                  const tLoads = loads.filter((l: any) => l.teacher_id === t.user_id);
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium text-sm">{t.profile?.last_name} {t.profile?.first_name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{t.profile?.email}</TableCell>
                      <TableCell className="text-sm">{t.position ?? "—"}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{tLoads.length} фан</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Loads tab */}
        <TabsContent value="loads" className="space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => setAssignDialog(true)}><Plus className="h-4 w-4 mr-1" />Юклама таъин кардан</Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Омӯзгор</TableHead>
                  <TableHead>Фан</TableHead>
                  <TableHead>Гурӯҳ</TableHead>
                  <TableHead>Семестр</TableHead>
                  <TableHead>Соат/ҳафта</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loads.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Юклама нест</TableCell></TableRow>
                ) : (loads as any[]).map(l => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium text-sm">{l.teacher?.last_name} {l.teacher?.first_name}</TableCell>
                    <TableCell className="text-sm">{l.subject?.name_tg}</TableCell>
                    <TableCell className="text-sm">{l.group?.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{l.semester?.academic_year?.name} — {l.semester?.type}</TableCell>
                    <TableCell className="text-center text-sm">{l.hours_per_week}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive h-7 text-xs px-2" onClick={() => removeLoad.mutate(l.id)}>Ҳазф</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Syllabi tab */}
        <TabsContent value="syllabi">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Силлабус</TableHead>
                  <TableHead>Омӯзгор</TableHead>
                  <TableHead>Фан</TableHead>
                  <TableHead>Семестр</TableHead>
                  <TableHead>Амал</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingSyllabi.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Силлабус дар интизор нест</TableCell></TableRow>
                ) : (pendingSyllabi as any[]).map(s => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium text-sm">{s.title}</TableCell>
                    <TableCell className="text-sm">{s.teacher?.last_name} {s.teacher?.first_name}</TableCell>
                    <TableCell className="text-sm">{s.subject?.name_tg}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{s.semester?.academic_year?.name} — {s.semester?.type}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button size="sm" className="bg-green-600 hover:bg-green-700 h-7 text-xs" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "approved" })}>
                          <CheckCircle className="h-3 w-3 mr-1" />Тасдиқ
                        </Button>
                        <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => reviewSyllabus.mutate({ id: s.id, status: "rejected" })}>
                          <XCircle className="h-3 w-3 mr-1" />Рад
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Assign load dialog */}
      <Dialog open={assignDialog} onOpenChange={setAssignDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Юклама таъин кардан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Омӯзгор *</Label>
              <Select value={form.teacher_id} onValueChange={v => setForm(p => ({ ...p, teacher_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Омӯзгорро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(teachers as any[]).map(t => <SelectItem key={t.user_id} value={t.user_id}>{t.profile?.last_name} {t.profile?.first_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Фан *</Label>
              <Select value={form.subject_id} onValueChange={v => setForm(p => ({ ...p, subject_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Фанро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(subjects as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Гурӯҳ *</Label>
              <Select value={form.group_id} onValueChange={v => setForm(p => ({ ...p, group_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Гурӯҳро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(groups as any[]).map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Семестр *</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Семестрро интихоб кунед…" /></SelectTrigger>
                <SelectContent>
                  {(semesters as any[]).map(s => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Соат / ҳафта</Label><Input type="number" value={form.hours_per_week} onChange={e => setForm(p => ({ ...p, hours_per_week: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialog(false)}>Бекор</Button>
            <Button onClick={() => {
              if (!form.teacher_id || !form.subject_id || !form.group_id || !form.semester_id) return;
              assignLoad.mutate();
            }} disabled={assignLoad.isPending}>Таъин кардан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
