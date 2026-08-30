import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";
import {
  UserPlus, KeyRound, Users, GraduationCap, UserX, BookOpen,
  Search, ChevronLeft, ChevronRight, Pencil, Loader2,
} from "lucide-react";
import { toast } from "sonner";

const STATUS_OPTIONS = [
  { value: "", label: "Ҳама" }, { value: "active", label: "Фаъол" },
  { value: "graduated", label: "Хатмкарда" }, { value: "expelled", label: "Ихроҷшуда" },
  { value: "inactive", label: "Ғайрифаъол" },
];

const PAGE_SIZE = 15;

export default function RegistrarAdmissionPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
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
    gender: "",
  };
  const [form, setForm] = useState(emptyForm);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["registrar-students", statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("students")
        .select("id, user_id, student_id_number, course, status, created_at, study_form, funding_type, admission_year, birth_date, passport_number, address, citizenship, pin, specialty, education_level, department_id, gender, profile:profiles(first_name, last_name, middle_name, phone, email), group:groups(id, name), faculty:faculties(id, name_tg)")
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
          gender: form.gender || null,
        } as any).eq("id", editingId);
        if (studentErr) throw studentErr;

        toast.success("Маълумоти донишҷӯ навсозӣ шуд");
      } else {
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
      gender: s.gender || "",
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

  const all = students as any[];
  const total = all.length;
  const active = all.filter((s) => s.status === "active").length;
  const graduated = all.filter((s) => s.status === "graduated").length;
  const expelled = all.filter((s) => s.status === "expelled").length;

  const filtered = all.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
      String(s.student_id_number ?? "").toLowerCase().includes(q) ||
      String(s.group?.name ?? "").toLowerCase().includes(q) ||
      String(s.faculty?.name_tg ?? "").toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pagedRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "graduated") return "Хатмкарда";
    if (s === "expelled") return "Ихроҷшуда";
    if (s === "inactive") return "Ғайрифаъол";
    return s;
  };

  const statusStyle = (s: string) => {
    if (s === "active") return { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" };
    if (s === "graduated") return { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" };
    if (s === "expelled") return { background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" };
    return { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
  };

  const mainStats = [
    { label: "Ҳамаи донишҷӯён", value: total, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Фаъол", value: active, icon: BookOpen, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Хатмкарда", value: graduated, icon: GraduationCap, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Ихроҷшуда", value: expelled, icon: UserX, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Рӯйхати донишҷӯён</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Қабул ва идоракунии донишҷӯён</p>
        </div>
        <Button
          className="h-9 px-4 rounded-xl gap-1.5 font-semibold text-[12.5px]"
          onClick={() => { setForm(emptyForm); setEditingId(null); setEditingUserId(null); setOpen(true); }}
        >
          <UserPlus className="h-4 w-4" />
          Донишҷӯи нав
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main List Card */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Донишҷӯён
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 flex-wrap items-start sm:items-center w-full sm:w-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                className="pl-9 h-9 w-full sm:w-[220px] rounded-xl text-[13px]"
                placeholder="Ном, ID, гурӯҳ..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {STATUS_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => { setStatusFilter(o.value); setPage(1); }}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-all",
                    statusFilter === o.value
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-transparent"
                  )}
                  style={statusFilter === o.value ? undefined : { color: "hsl(var(--muted-foreground))", background: "hsl(var(--muted))" }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {pagedRows.map((s: any) => (
              <div
                key={s.id}
                className="flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap"
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <Avatar className="h-9 w-9 flex-shrink-0">
                  <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                    {initials(s.profile?.first_name, s.profile?.last_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-[140px]">
                  <Link
                    to={`/registrar/students/${s.user_id}`}
                    className="text-[13px] font-semibold hover:underline"
                    style={{ color: "hsl(var(--foreground))" }}
                  >
                    {s.profile?.last_name} {s.profile?.first_name}
                  </Link>
                  <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{s.student_id_number}</p>
                </div>

                <div className="hidden sm:flex items-center px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.group?.name || "—"}</span>
                </div>

                <div className="hidden md:block text-[12px] font-semibold truncate max-w-[160px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {s.faculty?.name_tg || "—"}
                </div>

                <div className="hidden sm:block text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {s.course}-курс
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <Badge className="font-semibold rounded-lg text-[10px] border-0" style={statusStyle(s.status)}>
                    {statusLabel(s.status)}
                  </Badge>
                  <Select value={s.status} onValueChange={(v) => updateStatus(s.id, v)}>
                    <SelectTrigger className="w-[124px] h-8 rounded-xl text-[12px] font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Фаъол</SelectItem>
                      <SelectItem value="graduated">Хатмкарда</SelectItem>
                      <SelectItem value="expelled">Ихроҷшуда</SelectItem>
                      <SelectItem value="inactive">Ғайрифаъол</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl gap-1.5 font-semibold text-[12px] h-8"
                    onClick={() => openEdit(s)}
                  >
                    <Pencil className="h-3 w-3" />
                    Ислоҳ
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} донишҷӯ · Саҳифа {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onOpenChange={closeDialog}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Таҳрири донишҷӯ" : "Донишҷӯи нав қайд кардан"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 pt-1">
            {[
              { label: "Электронная почта *", key: "email", type: "email", disabled: !!editingId, full: true },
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
              { label: "Суроға", key: "address", full: true },
              { label: "Ихтисос", key: "specialty", full: true },
            ].map((f) => (
              <div key={f.key} className={f.full ? "col-span-2" : undefined}>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{f.label}</Label>
                <Input
                  disabled={f.disabled}
                  type={f.type ?? "text"}
                  value={(form as any)[f.key]}
                  onChange={(e) => set(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)}
                  className="mt-1 h-9 rounded-lg text-[13px]"
                />
              </div>
            ))}
            {[
              {
                label: "Факултет *", key: "faculty_id",
                options: (faculties as any[]).map((f) => ({ value: f.id, label: f.name_tg })),
                onChange: (v: string) => { set("faculty_id", v); set("group_id", ""); },
              },
              {
                label: "Гурӯҳ *", key: "group_id",
                options: filteredGroups.map((g: any) => ({ value: g.id, label: g.name })),
                onChange: (v: string) => set("group_id", v),
              },
              {
                label: "Кафедра", key: "department_id",
                options: filteredDepartments.map((d: any) => ({ value: d.id, label: d.name_tg })),
                onChange: (v: string) => set("department_id", v),
              },
            ].map((sel) => (
              <div key={sel.key}>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{sel.label}</Label>
                <Select value={(form as any)[sel.key]} onValueChange={sel.onChange}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]">
                    <SelectValue placeholder="Интихоб кунед" />
                  </SelectTrigger>
                  <SelectContent>
                    {sel.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷинс</Label>
              <Select value={form.gender} onValueChange={(v) => set("gender", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Мард</SelectItem>
                  <SelectItem value="female">Зан</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дараҷаи таҳсилот</Label>
              <Select value={form.education_level} onValueChange={(v) => set("education_level", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bachelor">Бакалавр</SelectItem>
                  <SelectItem value="master">Магистр</SelectItem>
                  <SelectItem value="phd">PhD / Доктор</SelectItem>
                  <SelectItem value="specialist">Мутахассис</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</Label>
              <Select value={form.study_form} onValueChange={(v) => set("study_form", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Рӯзона</SelectItem>
                  <SelectItem value="part_time">Ғоибона</SelectItem>
                  <SelectItem value="evening">Шабона</SelectItem>
                  <SelectItem value="distance">Фосилавӣ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Асоси маблағ</Label>
              <Select value={form.funding_type} onValueChange={(v) => set("funding_type", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="budget">Буҷетӣ</SelectItem>
                  <SelectItem value="contract">Шартномавӣ</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={closeDialog}>Бекор</Button>
            <Button className="rounded-xl gap-1.5" onClick={submit} disabled={creating}>
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Сабт
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Temp credentials dialog */}
      {credentials && (
        <Dialog open={!!credentials} onOpenChange={() => setCredentials(null)}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
                Муваффақ! Маълумоти вуруд
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-1">
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯро ба ин маълумот огоҳ кунед:</p>
              <div className="rounded-xl p-4 space-y-2 font-mono text-[13px]" style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}>
                <div><span style={{ color: "hsl(var(--muted-foreground))" }}>Email: </span><strong>{credentials.email}</strong></div>
                <div><span style={{ color: "hsl(var(--muted-foreground))" }}>Парол: </span><strong>{credentials.password}</strong></div>
              </div>
              <p className="text-[11.5px] font-semibold" style={{ color: "hsl(38 84% 38%)" }}>Паролро пас аз вуруди аввал иваз кунед.</p>
            </div>
            <DialogFooter>
              <Button className="rounded-xl" onClick={() => setCredentials(null)}>Фаҳмидам</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
