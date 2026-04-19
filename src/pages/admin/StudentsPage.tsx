import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, UserPlus, KeyRound } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { STUDY_FORMS, FUNDING_TYPES, useEnumLabels } from "@/lib/enums";
import type { Database } from "@/integrations/supabase/types";

type StudyForm = Database["public"]["Enums"]["study_form"];
type FundingType = Database["public"]["Enums"]["funding_type"];
type StudentStatus = Database["public"]["Enums"]["student_status"];

interface Faculty { id: string; name_tg: string; name_ru: string; }
interface Group { id: string; name: string; faculty_id: string; course: number; }
interface Student {
  id: string; user_id: string; student_id_number: string; group_id: string; faculty_id: string;
  course: number; study_form: StudyForm; funding_type: FundingType; admission_year: number; status: StudentStatus;
}
interface Profile { user_id: string; first_name: string | null; last_name: string | null; email: string | null; }

export default function StudentsPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const [students, setStudents] = useState<Student[]>([]);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [tempPassword, setTempPassword] = useState<{ email: string; password: string } | null>(null);
  const [filterFac, setFilterFac] = useState<string>("all");
  const [form, setForm] = useState({
    email: "", first_name: "", last_name: "", middle_name: "", phone: "",
    student_id_number: "", group_id: "", faculty_id: "", course: 1,
    study_form: "full_time" as StudyForm, funding_type: "budget" as FundingType,
    admission_year: new Date().getFullYear(), birth_date: "", passport_number: "", address: "",
  });

  const load = async () => {
    setLoading(true);
    const [s, f, g] = await Promise.all([
      supabase.from("students").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
      supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null),
      supabase.from("groups").select("id, name, faculty_id, course").is("deleted_at", null),
    ]);
    if (s.error) toast.error(s.error.message);
    const studs = (s.data ?? []) as Student[];
    setStudents(studs); setFaculties((f.data ?? []) as Faculty[]); setGroups((g.data ?? []) as Group[]);

    const userIds = studs.map((x) => x.user_id);
    if (userIds.length > 0) {
      const { data: pData } = await supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", userIds);
      const map = new Map<string, Profile>();
      (pData ?? []).forEach((p) => map.set(p.user_id, p as Profile));
      setProfiles(map);
    }
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const facName = (id: string) => { const f = faculties.find((x) => x.id === id); return f ? (i18n.language === "ru" ? f.name_ru : f.name_tg) : "—"; };
  const grpName = (id: string) => groups.find((g) => g.id === id)?.name ?? "—";

  const openCreate = () => {
    setForm({ email: "", first_name: "", last_name: "", middle_name: "", phone: "",
      student_id_number: "", group_id: "", faculty_id: faculties[0]?.id ?? "", course: 1,
      study_form: "full_time", funding_type: "budget",
      admission_year: new Date().getFullYear(), birth_date: "", passport_number: "", address: "" });
    setOpen(true);
  };

  const submit = async () => {
    if (!form.email || !form.first_name || !form.last_name || !form.student_id_number || !form.group_id || !form.faculty_id) {
      toast.error(t("common.required")); return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-create-student", { body: form });
      if (error) throw error;
      const result = data as { temp_password: string; email: string };
      setTempPassword({ email: result.email, password: result.temp_password });
      toast.success(t("common.success"));
      setOpen(false);
      void load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setCreating(false); }
  };

  const filteredGroups = form.faculty_id ? groups.filter((g) => g.faculty_id === form.faculty_id) : groups;
  const visible = filterFac === "all" ? students : students.filter((s) => s.faculty_id === filterFac);

  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title={t("nav.students")}
        actions={<Button onClick={openCreate} className="bg-gradient-primary"><UserPlus className="h-4 w-4 mr-2" />{t("students.addStudent")}</Button>}
      />

      <Card><CardContent className="pt-6 space-y-4">
        <div className="flex gap-3 items-center">
          <Label className="text-xs">{t("common.filter")}:</Label>
          <Select value={filterFac} onValueChange={setFilterFac}>
            <SelectTrigger className="w-[280px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.all")}</SelectItem>
              {faculties.map((f) => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead>{t("students.studentId")}</TableHead>
              <TableHead>{t("students.fullName")}</TableHead>
              <TableHead>{t("students.group")}</TableHead>
              <TableHead>{t("students.course")}</TableHead>
              <TableHead>{t("students.studyForm")}</TableHead>
              <TableHead>{t("students.fundingType")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={7} className="text-center py-8 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                : visible.length === 0 ? <TableRow><TableCell colSpan={7}><EmptyState /></TableCell></TableRow>
                  : visible.map((s) => {
                    const p = profiles.get(s.user_id);
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-mono text-xs">{s.student_id_number}</TableCell>
                        <TableCell className="font-medium">{p ? `${p.last_name ?? ""} ${p.first_name ?? ""}` : "—"}<div className="text-xs text-muted-foreground">{p?.email}</div></TableCell>
                        <TableCell>{grpName(s.group_id)}</TableCell>
                        <TableCell>{s.course}</TableCell>
                        <TableCell><Badge variant="outline">{labels.studyForm(s.study_form)}</Badge></TableCell>
                        <TableCell>{labels.fundingType(s.funding_type)}</TableCell>
                        <TableCell><Badge variant="secondary">{labels.studentStatus(s.status)}</Badge></TableCell>
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
        </div>
      </CardContent></Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("students.addStudent")}</DialogTitle>
            <DialogDescription>{t("students.tempPassword")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-2">
            <div className="space-y-1.5"><Label>{t("auth.email")} *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("students.studentId")} *</Label><Input value={form.student_id_number} onChange={(e) => setForm({ ...form, student_id_number: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("students.lastName")} *</Label><Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("students.firstName")} *</Label><Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("students.middleName")}</Label><Input value={form.middle_name} onChange={(e) => setForm({ ...form, middle_name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("students.phone")}</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>

            <div className="space-y-1.5"><Label>{t("students.faculty")} *</Label>
              <Select value={form.faculty_id} onValueChange={(v) => setForm({ ...form, faculty_id: v, group_id: "" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{faculties.map((f) => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("students.group")} *</Label>
              <Select value={form.group_id} onValueChange={(v) => { const g = groups.find((x) => x.id === v); setForm({ ...form, group_id: v, course: g?.course ?? form.course }); }} disabled={!form.faculty_id}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{filteredGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("students.course")} *</Label>
              <Select value={String(form.course)} onValueChange={(v) => setForm({ ...form, course: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{[1,2,3,4,5,6].map((c) => <SelectItem key={c} value={String(c)}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("students.admissionYear")} *</Label><Input type="number" value={form.admission_year} onChange={(e) => setForm({ ...form, admission_year: Number(e.target.value) })} /></div>
            <div className="space-y-1.5"><Label>{t("students.studyForm")}</Label>
              <Select value={form.study_form} onValueChange={(v) => setForm({ ...form, study_form: v as StudyForm })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STUDY_FORMS.map((s) => <SelectItem key={s} value={s}>{labels.studyForm(s)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("students.fundingType")}</Label>
              <Select value={form.funding_type} onValueChange={(v) => setForm({ ...form, funding_type: v as FundingType })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{FUNDING_TYPES.map((f) => <SelectItem key={f} value={f}>{labels.fundingType(f)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>{t("students.birthDate")}</Label><Input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>{t("students.passport")}</Label><Input value={form.passport_number} onChange={(e) => setForm({ ...form, passport_number: e.target.value })} /></div>
            <div className="space-y-1.5 col-span-2"><Label>{t("students.address")}</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={creating}>{t("common.cancel")}</Button>
            <Button onClick={submit} disabled={creating} className="bg-gradient-primary">{creating ? t("common.saving") : t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!tempPassword} onOpenChange={(o) => !o && setTempPassword(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />{t("students.tempPassword")}</DialogTitle>
            <DialogDescription>Захира кунед, дигар нишон дода намешавад / Сохраните, больше показано не будет</DialogDescription>
          </DialogHeader>
          {tempPassword && (
            <div className="space-y-3">
              <div><Label className="text-xs">{t("auth.email")}</Label><Input readOnly value={tempPassword.email} className="font-mono" /></div>
              <div><Label className="text-xs">{t("auth.password")}</Label><Input readOnly value={tempPassword.password} className="font-mono text-base" /></div>
            </div>
          )}
          <DialogFooter><Button onClick={() => setTempPassword(null)}>{t("common.close")}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
