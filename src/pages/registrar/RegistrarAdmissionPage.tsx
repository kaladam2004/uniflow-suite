import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { motion } from "framer-motion";
import { cn, initials } from "@/lib/utils";
import {
  UserPlus, KeyRound, Users, GraduationCap, UserX, BookOpen,
  Search, ChevronLeft, ChevronRight, ArrowUpRight, Pencil,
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
    if (s === "active") return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    if (s === "graduated") return "bg-blue-50 text-blue-700 border border-blue-200";
    if (s === "expelled") return "bg-red-50 text-red-700 border border-red-200";
    return "bg-slate-100 text-slate-600 border border-slate-200";
  };

  const mainStats = [
    { label: "ҲАМАИ ДОНИШҶӮЁН", value: total, icon: Users, color: "blue", sub: "Умумӣ" },
    { label: "ФАЪОЛ", value: active, icon: BookOpen, color: "emerald", sub: "Таҳсил мекунад" },
    { label: "ХАТМКАРДА", value: graduated, icon: GraduationCap, color: "violet", sub: "Дипломдор" },
    { label: "ИХРОҶШУДА", value: expelled, icon: UserX, color: "rose", sub: "Ихроҷ" },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Дафтари сабт</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Рӯйхати донишҷӯён
          </h1>
          <p className="text-slate-400 font-bold text-lg">Қабул ва идоракунии донишҷӯён</p>
        </div>
        <Button
          className="rounded-xl font-black h-11 px-5 gap-2 shadow-lg"
          onClick={() => { setForm(emptyForm); setEditingId(null); setEditingUserId(null); setOpen(true); }}
        >
          <UserPlus className="h-4 w-4" />
          ДОНИШҶӮИ НАВ
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-6 w-6" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-4xl font-black text-slate-900 leading-none">{s.value}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* Main Table Card */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            Донишҷӯён
            <Badge className="bg-primary text-white rounded-lg font-black">{filtered.length}</Badge>
          </h3>
          <div className="flex flex-col sm:flex-row gap-3 flex-wrap items-start sm:items-center">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9 h-10 w-[220px] rounded-xl border-slate-200"
                placeholder="Ном, ID, гурӯҳ..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              {STATUS_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => { setStatusFilter(o.value); setPage(1); }}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-black border transition-all",
                    statusFilter === o.value
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pagedRows.map((s: any) => (
              <div key={s.id} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50/50 transition-colors group flex-wrap gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  <Avatar className="h-10 w-10 border-2 border-white shadow-sm shrink-0">
                    <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">
                      {initials(s.profile?.first_name, s.profile?.last_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <Link
                      to={`/registrar/students/${s.user_id}`}
                      className="font-bold text-slate-900 text-sm hover:text-primary transition-colors"
                    >
                      {s.profile?.last_name} {s.profile?.first_name}
                    </Link>
                    <p className="text-[11px] font-black text-slate-400 font-mono">{s.student_id_number}</p>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-1 px-3 py-1 bg-slate-100 rounded-lg">
                  <span className="text-xs font-bold text-slate-600">{s.group?.name || "—"}</span>
                </div>

                <div className="hidden md:block text-xs font-bold text-slate-500 truncate max-w-[160px]">
                  {s.faculty?.name_tg || "—"}
                </div>

                <div className="hidden sm:block text-xs font-bold text-slate-400">
                  {s.course}-курс
                </div>

                <div className="flex items-center gap-3">
                  <Badge className={cn("font-bold rounded-lg text-[10px]", statusStyle(s.status))}>
                    {statusLabel(s.status)}
                  </Badge>
                  <Select value={s.status} onValueChange={(v) => updateStatus(s.id, v)}>
                    <SelectTrigger className="w-32 h-8 rounded-xl border-slate-200 text-xs font-bold">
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
                    className="rounded-xl gap-1.5 font-bold border-slate-200 hover:border-primary hover:text-primary"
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
          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">{filtered.length} донишҷӯ · Саҳифа {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0 font-bold" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0 font-bold" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </PremiumCard>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onOpenChange={closeDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-black text-lg">
              {editingId ? "Таҳрири донишҷӯ" : "Донишҷӯи нав қайд кардан"}
            </DialogTitle>
          </DialogHeader>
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
                <Label className="text-right text-xs font-bold text-slate-600">{f.label}</Label>
                <Input
                  disabled={f.disabled}
                  type={f.type ?? "text"}
                  value={(form as any)[f.key]}
                  onChange={(e) => set(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)}
                  className="col-span-2 h-9 text-sm rounded-xl border-slate-200"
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
              <div key={sel.key} className="grid grid-cols-3 items-center gap-2">
                <Label className="text-right text-xs font-bold text-slate-600">{sel.label}</Label>
                <div className="col-span-2">
                  <Select value={(form as any)[sel.key]} onValueChange={sel.onChange}>
                    <SelectTrigger className="h-9 text-sm rounded-xl border-slate-200">
                      <SelectValue placeholder="Интихоб кунед" />
                    </SelectTrigger>
                    <SelectContent>
                      {sel.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs font-bold text-slate-600">Ҷинс</Label>
              <div className="col-span-2">
                <Select value={form.gender} onValueChange={(v) => set("gender", v)}>
                  <SelectTrigger className="h-9 text-sm rounded-xl border-slate-200"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Мард</SelectItem>
                    <SelectItem value="female">Зан</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="text-right text-xs font-bold text-slate-600">Дараҷаи таҳсилот</Label>
              <div className="col-span-2">
                <Select value={form.education_level} onValueChange={(v) => set("education_level", v)}>
                  <SelectTrigger className="h-9 text-sm rounded-xl border-slate-200"><SelectValue /></SelectTrigger>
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
              <Label className="text-right text-xs font-bold text-slate-600">Шакли таҳсил</Label>
              <div className="col-span-2">
                <Select value={form.study_form} onValueChange={(v) => set("study_form", v)}>
                  <SelectTrigger className="h-9 text-sm rounded-xl border-slate-200"><SelectValue /></SelectTrigger>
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
              <Label className="text-right text-xs font-bold text-slate-600">Асоси маблағ</Label>
              <div className="col-span-2">
                <Select value={form.funding_type} onValueChange={(v) => set("funding_type", v)}>
                  <SelectTrigger className="h-9 text-sm rounded-xl border-slate-200"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="budget">Буҷетӣ</SelectItem>
                    <SelectItem value="contract">Шартномавӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl font-bold" onClick={closeDialog}>Бекор</Button>
            <Button className="rounded-xl font-black" onClick={submit} disabled={creating}>
              {creating ? "Сабт..." : "Сабт"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Temp credentials dialog */}
      {credentials && (
        <Dialog open={!!credentials} onOpenChange={() => setCredentials(null)}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 font-black">
                <KeyRound className="h-5 w-5 text-primary" />
                Муваффақ! Маълумоти вуруд
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <p className="text-sm font-bold text-slate-500">Донишҷӯро ба ин маълумот огоҳ кунед:</p>
              <div className="bg-slate-50 rounded-xl p-4 space-y-2 font-mono text-sm border border-slate-200">
                <div><span className="text-slate-400">Email: </span><strong>{credentials.email}</strong></div>
                <div><span className="text-slate-400">Парол: </span><strong>{credentials.password}</strong></div>
              </div>
              <p className="text-xs font-bold text-amber-600">Паролро пас аз вуруди аввал иваз кунед.</p>
            </div>
            <DialogFooter>
              <Button className="rounded-xl font-black" onClick={() => setCredentials(null)}>Фаҳмидам</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
