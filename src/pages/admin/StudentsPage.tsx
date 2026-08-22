import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, UserPlus, KeyRound, Search, GraduationCap, Loader2, Pencil } from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Skeleton } from "@/components/ui/skeleton";
import { TableResponsive, TableCard, TableRowCard, TableCellCard } from "@/components/ui/TableResponsive";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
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

// Zod Schema
const studentSchema = z.object({
  email: z.string().email("Почтаи электронӣ нодуруст аст"),
  first_name: z.string().min(2, "Ном ҳатмӣ аст"),
  last_name: z.string().min(2, "Насаб ҳатмӣ аст"),
  middle_name: z.string().optional(),
  phone: z.string().optional(),
  student_id_number: z.string().min(1, "Рақами донишҷӯӣ ҳатмӣ аст"),
  group_id: z.string().min(1, "Гурӯҳро интихоб кунед"),
  faculty_id: z.string().min(1, "Факултетро интихоб кунед"),
  course: z.number().min(1).max(6),
  study_form: z.enum(["full_time", "part_time", "evening", "distance"]),
  funding_type: z.enum(["budget", "contract", "grant"]),
  admission_year: z.number().min(2000).max(new Date().getFullYear() + 1),
  birth_date: z.string().optional(),
  passport_number: z.string().optional(),
  address: z.string().optional(),
});

type StudentFormValues = z.infer<typeof studentSchema>;

export default function StudentsPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const [students, setStudents] = useState<Student[]>([]);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [tempPassword, setTempPassword] = useState<{ email: string; password: string } | null>(null);
  const [filterFac, setFilterFac] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [editTarget, setEditTarget] = useState<Student | null>(null);
  const [editFacultyId, setEditFacultyId] = useState("");
  const [editForm, setEditForm] = useState({ group_id: "", course: 1, study_form: "full_time" as StudyForm, funding_type: "budget" as FundingType, status: "active" as StudentStatus });
  const [editSaving, setEditSaving] = useState(false);

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      email: "", first_name: "", last_name: "", middle_name: "", phone: "",
      student_id_number: "", group_id: "", faculty_id: "", course: 1,
      study_form: "full_time" as StudyForm, funding_type: "budget" as FundingType,
      admission_year: new Date().getFullYear(), birth_date: "", passport_number: "", address: "",
    },
  });

  const facultyId = form.watch("faculty_id");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, f, g] = await Promise.all([
        supabase.from("students").select("*").is("deleted_at", null).order("created_at", { ascending: false }).limit(2000),
        supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null),
        supabase.from("groups").select("id, name, faculty_id, course").is("deleted_at", null),
      ]);
      if (s.error) throw s.error;
      if (f.error) throw f.error;
      if (g.error) throw g.error;
      const studs = (s.data ?? []) as Student[];
      setStudents(studs);
      setFaculties((f.data ?? []) as Faculty[]);
      setGroups((g.data ?? []) as Group[]);

      const userIds = studs.map((x) => x.user_id);
      if (userIds.length > 0) {
        const { data: pData } = await supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", userIds);
        const map = new Map<string, Profile>();
        (pData ?? []).forEach((p) => map.set(p.user_id, p as Profile));
        setProfiles(map);
      }
    } catch (err: any) {
      setError(err.message || "Хатогӣ ҳангоми боркунии маълумот");
      toast.error(err.message || "Хатогӣ ҳангоми боркунии маълумот");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const openCreate = () => {
    form.reset({
      email: "", first_name: "", last_name: "", middle_name: "", phone: "",
      student_id_number: "", group_id: "", faculty_id: faculties[0]?.id ?? "", course: 1,
      study_form: "full_time", funding_type: "budget",
      admission_year: new Date().getFullYear(), birth_date: "", passport_number: "", address: "",
    });
    setOpen(true);
  };

  const onSubmit = async (values: StudentFormValues) => {
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-create-student", { body: values });
      if (error) throw error;
      const result = data as { temp_password: string; email: string };
      setTempPassword({ email: result.email, password: result.temp_password });
      toast.success(t("common.success"));
      setOpen(false);
      void load();
    } catch (e: any) {
      toast.error(e.message || "Хатогӣ ҳангоми эҷоди донишҷӯ");
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (s: Student) => {
    const fac = faculties.find(f => f.id === s.faculty_id);
    setEditTarget(s);
    setEditFacultyId(s.faculty_id ?? "");
    setEditForm({ group_id: s.group_id, course: s.course, study_form: s.study_form, funding_type: s.funding_type, status: s.status });
  };

  const onEditSubmit = async () => {
    if (!editTarget || !editForm.group_id) { toast.error("Гурӯҳро интихоб кунед"); return; }
    setEditSaving(true);
    try {
      const { error } = await supabase.from("students").update({
        group_id: editForm.group_id,
        faculty_id: editFacultyId || editTarget.faculty_id,
        course: editForm.course,
        study_form: editForm.study_form,
        funding_type: editForm.funding_type,
        status: editForm.status,
      }).eq("id", editTarget.id);
      if (error) throw error;
      toast.success("Маълумот навсозӣ шуд");
      setEditTarget(null);
      void load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setEditSaving(false);
    }
  };

  const filteredGroups = facultyId ? groups.filter((g) => g.faculty_id === facultyId) : groups;
  const editFilteredGroups = editFacultyId ? groups.filter((g) => g.faculty_id === editFacultyId) : groups;
  
  let visible = filterFac === "all" ? students : students.filter((s) => s.faculty_id === filterFac);
  if (search.trim()) {
    const q = search.toLowerCase();
    visible = visible.filter((s) => {
      const p = profiles.get(s.user_id);
      const name = `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.toLowerCase();
      return name.includes(q) || s.student_id_number.toLowerCase().includes(q) || p?.email?.toLowerCase().includes(q);
    });
  }

  const getFacultyName = (id: string) => {
    const f = faculties.find((x) => x.id === id);
    return f ? (i18n.language === "ru" ? f.name_ru : f.name_tg) : "—";
  };
  const getGroupName = (id: string) => groups.find((g) => g.id === id)?.name ?? "—";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="smart-page-h1 flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-primary" />
            {t("nav.students")}
          </h1>
          <p className="smart-page-subtitle">
            Идоракунии пойгоҳи маълумоти донишҷӯён
          </p>
        </div>
        <Button onClick={openCreate} className="premium-btn-primary">
          <UserPlus className="h-4 w-4 mr-2" />
          {t("students.addStudent")}
        </Button>
      </div>

      <PremiumCard className="p-0">
        <div className="p-4 sm:p-6 border-b border-border/50 bg-muted/20 flex flex-col sm:flex-row gap-4 items-center">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("common.search") || "Ҷустуҷӯ (Ном, почта, рамз)..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 bg-background"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto ml-auto">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Факултет:</span>
            <Select value={filterFac} onValueChange={setFilterFac}>
              <SelectTrigger className="w-[200px] h-10 bg-background">
                <SelectValue placeholder="Ҳамаи факултетҳо" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                {faculties.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {i18n.language === "ru" ? f.name_ru : f.name_tg}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <TableResponsive>
          <table className="smart-table">
            <thead>
              <tr>
                <th>{t("students.studentId")}</th>
                <th>{t("students.fullName")}</th>
                <th>{t("students.group")}</th>
                <th>{t("students.course")}</th>
                <th>{t("students.studyForm")}</th>
                <th>{t("students.fundingType")}</th>
                <th>{t("common.status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td><Skeleton className="h-5 w-16" /></td>
                    <td><div className="space-y-1"><Skeleton className="h-5 w-32" /><Skeleton className="h-4 w-24" /></div></td>
                    <td><Skeleton className="h-5 w-16" /></td>
                    <td><Skeleton className="h-5 w-8" /></td>
                    <td><Skeleton className="h-5 w-24" /></td>
                    <td><Skeleton className="h-5 w-24" /></td>
                    <td><Skeleton className="h-5 w-16" /></td>
                    <td></td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-destructive">
                    <div className="flex flex-col items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-destructive/10 flex items-center justify-center">
                        <span className="text-destructive text-lg">!</span>
                      </div>
                      <p className="font-medium">Хатогӣ ҳангоми боркунии маълумот</p>
                      <p className="text-sm text-muted-foreground">{error}</p>
                      <Button variant="outline" onClick={load} className="mt-2">
                        Кӯшиш дубора
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <GraduationCap className="h-8 w-8 opacity-20" />
                      <p>Донишҷӯён ёфт нашуданд</p>
                    </div>
                  </td>
                </tr>
              ) : (
                visible.map((s) => {
                  const p = profiles.get(s.user_id);
                  return (
                    <tr key={s.id} className="group">
                      <td className="font-mono text-xs text-muted-foreground">{s.student_id_number}</td>
                      <td>
                        <div className="font-medium text-[14px] text-foreground">
                          {p ? `${p.last_name ?? ""} ${p.first_name ?? ""}` : "—"}
                        </div>
                        <div className="text-[12px] text-muted-foreground">{p?.email}</div>
                      </td>
                      <td className="font-medium text-[13.5px]">{getGroupName(s.group_id)}</td>
                      <td>{s.course}</td>
                      <td><Badge variant="outline" className="font-normal">{labels.studyForm(s.study_form)}</Badge></td>
                      <td className="text-[13px]">{labels.fundingType(s.funding_type)}</td>
                      <td>
                        <Badge className={`smart-badge ${s.status === 'active' ? 'smart-badge--success' : s.status === 'graduated' ? 'smart-badge--violet' : 'smart-badge--danger'}`}>
                          {labels.studentStatus(s.status)}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <button
                          onClick={() => openEdit(s)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700 px-2 py-1 rounded"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Таҳрир
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </TableResponsive>

        {/* Mobile Card View */}
        <TableCard>
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <TableRowCard key={i}>
                <Skeleton className="h-5 w-32 mb-2" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </TableRowCard>
            ))
          ) : error ? (
            <div className="text-center py-12 text-destructive">
              <div className="flex flex-col items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-destructive/10 flex items-center justify-center">
                  <span className="text-destructive text-lg">!</span>
                </div>
                <p className="font-medium">Хатогӣ ҳангоми боркунии маълумот</p>
                <p className="text-sm text-muted-foreground">{error}</p>
                <Button variant="outline" onClick={load} className="mt-2">
                  Кӯшиш дубора
                </Button>
              </div>
            </div>
          ) : visible.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <div className="flex flex-col items-center gap-2">
                <GraduationCap className="h-8 w-8 opacity-20" />
                <p>Донишҷӯён ёфт нашуданд</p>
              </div>
            </div>
          ) : (
            visible.map((s) => {
              const p = profiles.get(s.user_id);
              return (
                <TableRowCard key={s.id}>
                  <div className="font-medium text-[14px] text-foreground mb-2">
                    {p ? `${p.last_name ?? ""} ${p.first_name ?? ""}` : "—"}
                  </div>
                  <TableCellCard label="Рақами донишҷӯӣ" value={<span className="font-mono text-xs">{s.student_id_number}</span>} />
                  <TableCellCard label="Почта" value={<span className="text-xs text-muted-foreground">{p?.email}</span>} />
                  <TableCellCard label="Гурӯҳ" value={<span className="font-medium">{getGroupName(s.group_id)}</span>} />
                  <TableCellCard label="Курс" value={s.course} />
                  <TableCellCard label="Шакли таҳсил" value={<Badge variant="outline" className="font-normal text-xs">{labels.studyForm(s.study_form)}</Badge>} />
                  <TableCellCard label="Маблағгузорӣ" value={<span className="text-xs">{labels.fundingType(s.funding_type)}</span>} />
                  <TableCellCard label="Ҳолат" value={
                    <Badge className={`smart-badge ${s.status === 'active' ? 'smart-badge--success' : s.status === 'graduated' ? 'smart-badge--violet' : 'smart-badge--danger'} text-xs`}>
                      {labels.studentStatus(s.status)}
                    </Badge>
                  } />
                </TableRowCard>
              );
            })
          )}
        </TableCard>
      </PremiumCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="px-6 py-4 border-b border-border/50 shrink-0">
            <DialogTitle className="text-xl">{t("students.addStudent")}</DialogTitle>
            <DialogDescription className="text-[13px]">
              {t("students.tempPassword")}
            </DialogDescription>
          </DialogHeader>
          
          <div className="overflow-y-auto px-6 py-4">
            <Form {...form}>
              <form id="student-create-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-primary uppercase tracking-wider">Маълумоти шахсӣ</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="first_name" render={({ field }) => (
                      <FormItem><FormLabel>Ном *</FormLabel><FormControl><Input placeholder="Ном..." {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="last_name" render={({ field }) => (
                      <FormItem><FormLabel>Насаб *</FormLabel><FormControl><Input placeholder="Насаб..." {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="middle_name" render={({ field }) => (
                      <FormItem><FormLabel>Номи падар</FormLabel><FormControl><Input placeholder="Номи падар..." {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="birth_date" render={({ field }) => (
                      <FormItem><FormLabel>Санаи таваллуд</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="passport_number" render={({ field }) => (
                      <FormItem><FormLabel>Рақами шиноснома</FormLabel><FormControl><Input placeholder="Масалан: A1234567" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="address" render={({ field }) => (
                      <FormItem><FormLabel>Суроға</FormLabel><FormControl><Input placeholder="Суроғаи зист..." {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-primary uppercase tracking-wider">Тамос ва Дастрасӣ</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="email" render={({ field }) => (
                      <FormItem><FormLabel>Почтаи электронӣ (Барои воридшавӣ) *</FormLabel><FormControl><Input type="email" placeholder="student@example.com" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="phone" render={({ field }) => (
                      <FormItem><FormLabel>Телефон</FormLabel><FormControl><Input placeholder="+992..." {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-primary uppercase tracking-wider">Маълумоти таълимӣ</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="student_id_number" render={({ field }) => (
                      <FormItem><FormLabel>Рақами донишҷӯӣ *</FormLabel><FormControl><Input placeholder="Масалан: S-2023-001" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="admission_year" render={({ field }) => (
                      <FormItem><FormLabel>Соли қабул *</FormLabel><FormControl><Input type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} /></FormControl><FormMessage /></FormItem>
                    )} />
                    
                    <FormField control={form.control} name="faculty_id" render={({ field }) => (
                      <FormItem><FormLabel>Факултет *</FormLabel>
                        <Select onValueChange={(v) => { field.onChange(v); form.setValue("group_id", ""); }} value={field.value}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger></FormControl>
                          <SelectContent>{faculties.map((f) => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    
                    <FormField control={form.control} name="group_id" render={({ field }) => (
                      <FormItem><FormLabel>Гурӯҳ *</FormLabel>
                        <Select disabled={!facultyId} onValueChange={(v) => {
                          field.onChange(v);
                          const g = groups.find((x) => x.id === v);
                          if (g) form.setValue("course", g.course);
                        }} value={field.value}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger></FormControl>
                          <SelectContent>{filteredGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="course" render={({ field }) => (
                      <FormItem><FormLabel>Курс *</FormLabel>
                        <Select onValueChange={(v) => field.onChange(Number(v))} value={String(field.value)}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>{[1,2,3,4,5,6].map((c) => <SelectItem key={c} value={String(c)}>{c}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="study_form" render={({ field }) => (
                      <FormItem><FormLabel>Шакли таҳсил</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>{STUDY_FORMS.map((s) => <SelectItem key={s} value={s}>{labels.studyForm(s)}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="funding_type" render={({ field }) => (
                      <FormItem><FormLabel>Навъи маблағгузорӣ</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>{FUNDING_TYPES.map((f) => <SelectItem key={f} value={f}>{labels.fundingType(f)}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                </div>
              </form>
            </Form>
          </div>

          <DialogFooter className="px-6 py-4 border-t border-border/50 shrink-0 bg-muted/20">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={creating}>
              Бекор кардан
            </Button>
            <Button type="submit" form="student-create-form" className="premium-btn-primary" disabled={creating}>
              {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {creating ? "Дар ҳоли эҷод..." : "Эҷод кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editTarget} onOpenChange={o => { if (!o) setEditTarget(null); }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Донишҷӯро таҳрир кардан</DialogTitle>
            <DialogDescription className="text-xs">
              {editTarget && (() => { const p = profiles.get(editTarget.user_id); return p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() : editTarget.student_id_number; })()}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label className="text-xs mb-1 block">Факултет</Label>
                <Select value={editFacultyId} onValueChange={v => { setEditFacultyId(v); setEditForm(p => ({ ...p, group_id: "" })); }}>
                  <SelectTrigger><SelectValue placeholder="Интихоб кунед…" /></SelectTrigger>
                  <SelectContent>{faculties.map(f => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-xs mb-1 block">Гурӯҳ *</Label>
                <Select value={editForm.group_id} onValueChange={v => {
                  const g = groups.find(x => x.id === v);
                  setEditForm(p => ({ ...p, group_id: v, course: g?.course ?? p.course }));
                }}>
                  <SelectTrigger><SelectValue placeholder="Гурӯҳ…" /></SelectTrigger>
                  <SelectContent>{editFilteredGroups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Курс</Label>
                <Select value={String(editForm.course)} onValueChange={v => setEditForm(p => ({ ...p, course: Number(v) }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{[1,2,3,4,5,6].map(c => <SelectItem key={c} value={String(c)}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Ҳолат</Label>
                <Select value={editForm.status} onValueChange={v => setEditForm(p => ({ ...p, status: v as StudentStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["applicant","active","academic_leave","expelled","graduated","transferred"] as StudentStatus[]).map(s => (
                      <SelectItem key={s} value={s}>{labels.studentStatus(s)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Шакли таҳсил</Label>
                <Select value={editForm.study_form} onValueChange={v => setEditForm(p => ({ ...p, study_form: v as StudyForm }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STUDY_FORMS.map(s => <SelectItem key={s} value={s}>{labels.studyForm(s)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs mb-1 block">Маблағгузорӣ</Label>
                <Select value={editForm.funding_type} onValueChange={v => setEditForm(p => ({ ...p, funding_type: v as FundingType }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{FUNDING_TYPES.map(f => <SelectItem key={f} value={f}>{labels.fundingType(f)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Бекор</Button>
            <Button disabled={editSaving} onClick={onEditSubmit} className="premium-btn-primary">
              {editSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Сабт кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!tempPassword} onOpenChange={(o) => !o && setTempPassword(null)}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              Рамзи муваққатӣ
            </DialogTitle>
            <DialogDescription className="text-destructive font-medium mt-2">
              Лутфан ин маълумотро ҳозир нусхабардорӣ кунед. Он дигар ба шумо нишон дода намешавад!
            </DialogDescription>
          </DialogHeader>
          {tempPassword && (
            <div className="space-y-4 p-4 bg-muted/30 rounded-lg border">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">{t("auth.email")}</Label>
                <div className="font-mono text-[14px] p-2 bg-background border rounded-md select-all">
                  {tempPassword.email}
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">{t("auth.password")}</Label>
                <div className="font-mono text-[16px] font-bold p-2 bg-background border border-primary/30 text-primary rounded-md select-all">
                  {tempPassword.password}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setTempPassword(null)} className="premium-btn-primary w-full">
              Фаҳмидам ва нусхабардорӣ кардам
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
