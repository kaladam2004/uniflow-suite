import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { UserPlus, KeyRound } from "lucide-react";
import { toast } from "sonner";

const STATUS_OPTIONS = [
  { value: "", label: "Ҳама" }, { value: "active", label: "Фаъол" },
  { value: "graduated", label: "Хатмкарда" }, { value: "expelled", label: "Ихроҷшуда" },
  { value: "inactive", label: "Ғайрифаъол" },
];

export default function RegistrarAdmissionPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);

  const emptyForm = {
    email: "", first_name: "", last_name: "", middle_name: "", phone: "",
    student_id_number: "", group_id: "", faculty_id: "", course: 1,
    study_form: "full_time", funding_type: "budget",
    admission_year: new Date().getFullYear(), birth_date: "", passport_number: "",
    address: "", citizenship: "", pin: "", specialty: "", education_level: "bachelor", department_id: "",
  };
  const [form, setForm] = useState(emptyForm);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["registrar-students", statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("students")
        .select("id, user_id, student_id_number, course, status, created_at, study_form, funding_type, admission_year, birth_date, passport_number, address, citizenship, pin, specialty, education_level, department_id, profile:profiles(first_name, last_name, middle_name, phone, email), group:groups(id, name), faculty:faculties(id, name_tg)")
        .order("created_at", { ascending: false });
      if (statusFilter) q = q.eq("status", statusFilter as any);
      const { data } = await q;
      return data ?? [];
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["reg-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["reg-groups"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).eq("is_active", true);
      return data ?? [];
    },
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["reg-departments"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null);
      return data ?? [];
    },
  });

  const filteredGroups = form.faculty_id ? (groups as any[]).filter((g) => g.faculty_id === form.faculty_id) : groups as any[];
  const filteredDepartments = form.faculty_id ? (departments as any[]).filter((d) => d.faculty_id === form.faculty_id) : departments as any[];

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.student_id_number || !form.group_id || !form.faculty_id) {
      toast.error("Майдонҳои ҳатмиро пур кунед"); return;
    }
    setCreating(true);
    try {
      if (editingId && editingUserId) {
        // Edit mode (basic profile and student info)
        const { error: profileErr } = await supabase.from("profiles").update({
          first_name: form.first_name,
          last_name: form.last_name,
          middle_name: form.middle_name,
          phone: form.phone,
        }).eq("user_id", editingUserId);
        if (profileErr) throw profileErr;

        const { error: studentErr } = await supabase.from("students").update({
          student_id_number: form.student_id_number,
          group_id: form.group_id,
          faculty_id: form.faculty_id,
          department_id: form.department_id || null,
          course: form.course,
          study_form: form.study_form as any,
          funding_type: form.funding_type as any,
          education_level: form.education_level as any,
          admission_year: form.admission_year,
          birth_date: form.birth_date || null,
          passport_number: form.passport_number,
          address: form.address,
          citizenship: form.citizenship,
          pin: form.pin,
          specialty: form.specialty,
        } as any).eq("id", editingId);
        if (studentErr) throw studentErr;

        toast.success("Маълумоти донишҷӯ навсозӣ шуд");
      } else {
        // Create mode
        if (!form.email) {
          toast.error("Майдони email ҳатмӣ аст"); return;
        }
        const { data, error } = await supabase.functions.invoke("admin-create-student", { body: form });
        if (error) throw error;
        const result = data as { temp_password: string; email: string };
        setCredentials({ email: result.email, password: result.temp_password });
        toast.success("Донишҷӯ сохта шуд");
      }
      closeDialog();
      qc.invalidateQueries({ queryKey: ["registrar-students"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    } finally { setCreating(false); }
  };

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      const { error } = await supabase.from("students").update({ status: newStatus as any }).eq("id", id);
      if (error) throw error;
      toast.success("Ҳолат навсозӣ шуд");
      qc.invalidateQueries({ queryKey: ["registrar-students"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    }
  };

  const openEdit = (s: any) => {
    setForm({
      email: s.profile?.email || "",
      first_name: s.profile?.first_name || "",
      last_name: s.profile?.last_name || "",
      middle_name: s.profile?.middle_name || "",
      phone: s.profile?.phone || "",
      student_id_number: s.student_id_number || "",
      group_id: s.group?.id || "",
      faculty_id: s.faculty?.id || "",
      department_id: s.department_id || "",
      course: s.course || 1,
      study_form: s.study_form || "full_time",
      funding_type: s.funding_type || "budget",
      education_level: s.education_level || "bachelor",
      admission_year: s.admission_year || new Date().getFullYear(),
      birth_date: s.birth_date || "",
      passport_number: s.passport_number || "",
      address: s.address || "",
      citizenship: s.citizenship || "",
      pin: s.pin || "",
      specialty: s.specialty || "",
    });
    setEditingId(s.id);
    setEditingUserId(s.user_id);
    setOpen(true);
  };

  const closeDialog = () => {
    setOpen(false);
    setForm(emptyForm);
    setEditingId(null);
    setEditingUserId(null);
  };

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const total = (students as any[]).length;
  const active = (students as any[]).filter((s) => s.status === "active").length;
  const graduated = (students as any[]).filter((s) => s.status === "graduated").length;
  const expelled = (students as any[]).filter((s) => s.status === "expelled").length;

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "graduated") return "Хатмкарда";
    if (s === "expelled") return "Ихроҷшуда";
    if (s === "inactive") return "Ғайрифаъол";
    return s;
  };
  const statusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "active") return "default";
    if (s === "graduated") return "secondary";
    if (s === "expelled") return "destructive";
    return "outline";
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Дафтари сабт · Қабул</p>
          <h1 className="text-2xl font-bold">Рӯйхати донишҷӯён</h1>
        </div>
        <Button onClick={() => { setForm(emptyForm); setEditingId(null); setEditingUserId(null); setOpen(true); }}><UserPlus className="h-4 w-4 mr-2" />Донишҷӯи нав</Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Ҳама", value: total, cls: "" },
          { label: "Фаъол", value: active, cls: "text-green-600" },
          { label: "Хатмкарда", value: graduated, cls: "text-blue-600" },
          { label: "Ихроҷшуда", value: expelled, cls: "text-red-600" },
        ].map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2"><CardTitle className="text-base">{s.label}</CardTitle></CardHeader>
            <CardContent><p className={`text-3xl font-bold ${s.cls}`}>{s.value}</p></CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle>Донишҷӯён</CardTitle>
            <div className="flex gap-2 flex-wrap">
              {STATUS_OPTIONS.map((o) => (
                <button key={o.value} onClick={() => setStatusFilter(o.value)}
                  className={`px-3 py-1 rounded-full text-sm border transition-colors ${statusFilter === o.value ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? <p className="text-muted-foreground">Боргузорӣ...</p>
            : (students as any[]).length === 0 ? <p className="text-muted-foreground">Маълумот нест.</p>
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Ному насаб</TableHead>
                    <TableHead>Курс</TableHead>
                    <TableHead>Гурӯҳ</TableHead>
                    <TableHead>Факултет</TableHead>
                    <TableHead>Ҳолат</TableHead>
                    <TableHead className="text-right">Амалҳо</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(students as any[]).map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">{s.student_id_number}</TableCell>
                      <TableCell>
                        <Link 
                          to={`/registrar/students/${s.user_id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {s.profile?.first_name} {s.profile?.last_name}
                        </Link>
                      </TableCell>
                      <TableCell>{s.course}-курс</TableCell>
                      <TableCell>{s.group?.name ?? "—"}</TableCell>
                      <TableCell>{s.faculty?.name_tg ?? "—"}</TableCell>
                      <TableCell><Badge variant={statusVariant(s.status)}>{statusLabel(s.status)}</Badge></TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(s)}>Ислоҳ</Button>
                        <Select value={s.status} onValueChange={(v) => updateStatus(s.id, v)}>
                          <SelectTrigger className="w-28 h-8 inline-flex"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">Фаъол</SelectItem>
                            <SelectItem value="graduated">Хатмкарда</SelectItem>
                            <SelectItem value="expelled">Ихроҷшуда</SelectItem>
                            <SelectItem value="inactive">Ғайрифаъол</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
        </CardContent>
      </Card>

      {/* Create / Edit student dialog */}
      <Dialog open={open} onOpenChange={closeDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingId ? "Таҳрири донишҷӯ" : "Донишҷӯи нав қайд кардан"}</DialogTitle></DialogHeader>
          <div className="grid gap-3 py-2">
            {[
              { label: "Электронная почта *", key: "email", type: "email", disabled: !!editingId },
              { label: "Ном *", key: "first_name" },
              { label: "Насаб *", key: "last_name" },
              { label: "Номи падар", key: "middle_name" },
              { label: "Телефон", key: "phone" },
              { label: "Шумораи донишҷӯ *", key: "student_id_number" },
              { label: "Соли қабул *", key: "admission_year", type: "number" },
              { label: "Курс *", key: "course", type: "number" },
              { label: "Рӯзи таваллуд", key: "birth_date", type: "date" },
              { label: "Рақами шиноснома", key: "passport_number" },
              { label: "Шаҳрвандӣ", key: "citizenship" },
              { label: "ПИН / ИНН", key: "pin" },
              { label: "Суроға", key: "address" },
              { label: "Ихтисос", key: "specialty" },
            ].map((f) => (
              <div key={f.key} className="grid grid-cols-3 items-center gap-2">
                <Label className="text-right text-xs">{f.label}</Label>
                <Input disabled={f.disabled} type={f.type ?? "text"} value={(form as any)[f.key]} onChange={(e) => set(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)} className="col-span-2 h-8 text-sm" />
              </div>
            ))}
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs">Факултет *</Label>
              <div className="col-span-2">
                <Select value={form.faculty_id} onValueChange={(v) => { set("faculty_id", v); set("group_id", ""); }}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>{(faculties as any[]).map((f) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs">Гурӯҳ *</Label>
              <div className="col-span-2">
                <Select value={form.group_id} onValueChange={(v) => set("group_id", v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>{filteredGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs">Кафедра</Label>
              <div className="col-span-2">
                <Select value={form.department_id} onValueChange={(v) => set("department_id", v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>{filteredDepartments.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs">Дараҷаи таҳсилот</Label>
              <div className="col-span-2">
                <Select value={form.education_level} onValueChange={(v) => set("education_level", v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bachelor">Бакалавр</SelectItem>
                    <SelectItem value="master">Магистр</SelectItem>
                    <SelectItem value="phd">PhD / Доктор</SelectItem>
                    <SelectItem value="specialist">Мутахассис</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs">Шакли таҳсил</Label>
              <div className="col-span-2">
                <Select value={form.study_form} onValueChange={(v) => set("study_form", v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full_time">Рӯзона</SelectItem>
                    <SelectItem value="part_time">Ғоибона</SelectItem>
                    <SelectItem value="evening">Шабона</SelectItem>
                    <SelectItem value="distance">Фосилавӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs">Асоси маблағ</Label>
              <div className="col-span-2">
                <Select value={form.funding_type} onValueChange={(v) => set("funding_type", v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="budget">Буҷетӣ</SelectItem>
                    <SelectItem value="contract">Шартномавӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>Бекор</Button>
            <Button onClick={submit} disabled={creating}>{creating ? "Сабт..." : "Сабт"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Show temp credentials */}
      {credentials && (
        <Dialog open={!!credentials} onOpenChange={() => setCredentials(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5" />Муваффақ! Маълумоти вуруд</DialogTitle></DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm text-muted-foreground">Донишҷӯро ба ин маълумот огоҳ кунед:</p>
              <div className="bg-muted rounded-lg p-4 space-y-2 font-mono text-sm">
                <div><span className="text-muted-foreground">Email: </span><strong>{credentials.email}</strong></div>
                <div><span className="text-muted-foreground">Парол: </span><strong>{credentials.password}</strong></div>
              </div>
              <p className="text-xs text-amber-600">Паролро пас аз вуруди аввал иваз кунед.</p>
            </div>
            <DialogFooter>
              <Button onClick={() => setCredentials(null)}>Фаҳмидам</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
