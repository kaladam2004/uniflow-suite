import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  UserPlus, KeyRound, Search, GraduationCap, Loader2, Pencil,
  CheckCircle2, XCircle, Building2, X, ChevronLeft, ChevronRight,
} from "lucide-react";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { STUDY_FORMS, FUNDING_TYPES, useEnumLabels } from "@/lib/enums";
import { initials } from "@/lib/utils";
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

// Status palette
const STATUS_PAL: Record<StudentStatus, { bg: string; color: string }> = {
  applicant: { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" },
  active: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  academic_leave: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
  expelled: { bg: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" },
  graduated: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  transferred: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
};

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
  const [filterCourse, setFilterCourse] = useState<string>("all");
  const [filterStudyForm, setFilterStudyForm] = useState<string>("all");
  const [pageSizeStr, setPageSizeStr] = useState<string>("20");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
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
        const map = new Map<string, Profile>();
        const chunkSize = 100;
        for (let i = 0; i < userIds.length; i += chunkSize) {
          const chunk = userIds.slice(i, i + chunkSize);
          const { data: pData } = await supabase.from("profiles").select("user_id, first_name, last_name, email").in("user_id", chunk);
          (pData ?? []).forEach((p) => map.set(p.user_id, p as Profile));
        }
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
  if (filterCourse !== "all") visible = visible.filter(s => s.course.toString() === filterCourse);
  if (filterStudyForm !== "all") visible = visible.filter(s => s.study_form === filterStudyForm);
  if (search.trim()) {
    const q = search.toLowerCase();
    visible = visible.filter((s) => {
      const p = profiles.get(s.user_id);
      const name = `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.toLowerCase();
      return name.includes(q) || s.student_id_number.toLowerCase().includes(q) || p?.email?.toLowerCase().includes(q);
    });
  }

  const effectivePageSize = pageSizeStr === "all" ? visible.length || 1 : parseInt(pageSizeStr, 10);
  const totalPages = Math.max(1, Math.ceil(visible.length / effectivePageSize));
  const pagedRows = visible.slice((page - 1) * effectivePageSize, page * effectivePageSize);

  const getGroupName = (id: string) => groups.find((g) => g.id === id)?.name ?? "—";

  const stats = useMemo(() => {
    const active = students.filter((s) => s.status === "active").length;
    const atRisk = students.filter((s) => s.status === "academic_leave" || s.status === "expelled").length;
    return [
      { label: i18n.language === "ru" ? "Все студенты" : "Ҳамаи донишҷӯён", value: students.length, icon: GraduationCap, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
      { label: i18n.language === "ru" ? "Активные" : "Фаъол", value: active, icon: CheckCircle2, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
      { label: i18n.language === "ru" ? "В отпуске / Отчислены" : "Рухсатӣ / Хориҷ", value: atRisk, icon: XCircle, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.12)" },
      { label: i18n.language === "ru" ? "Факультеты" : "Факултетҳо", value: faculties.length, icon: Building2, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    ];
  }, [students, faculties]);

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {t("nav.students")}
          </h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {i18n.language === "ru" ? "Управление базой данных студентов" : "Идоракунии пойгоҳи маълумоти донишҷӯён"}
          </p>
        </div>
        <Button onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <UserPlus className="h-3.5 w-3.5" />
          {t("students.addStudent")}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((s) => (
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

      {/* Students list */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <GraduationCap className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            {i18n.language === "ru" ? "Список студентов" : "Рӯйхати донишҷӯён"}
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{students.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-2 p-1.5 rounded-xl w-full sm:w-[240px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative flex-1">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
                <input
                  type="text"
                  placeholder={t("common.search") || "Ном, почта, рамз..."}
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  className="w-full h-7 pl-7 pr-2 text-[12.5px] bg-transparent border-0 outline-none"
                  style={{ color: "hsl(var(--foreground))" }}
                />
              </div>
              {search && (
                <button type="button" onClick={() => { setSearch(""); setPage(1); }}
                  className="flex items-center text-[11px] px-1.5 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
                  style={{ color: "hsl(var(--muted-foreground))" }}>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <Select value={filterFac} onValueChange={(v) => { setFilterFac(v); setPage(1); }}>
              <SelectTrigger className="h-9 w-full sm:w-[150px] rounded-xl text-[12.5px]">
                <SelectValue placeholder={i18n.language === "ru" ? "Факультеты" : "Факултетҳо"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{i18n.language === "ru" ? "Все факультеты" : "Ҳамаи факултетҳо"}</SelectItem>
                {faculties.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {i18n.language === "ru" ? f.name_ru : f.name_tg}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterCourse} onValueChange={(v) => { setFilterCourse(v); setPage(1); }}>
              <SelectTrigger className="h-9 w-full sm:w-[100px] rounded-xl text-[12.5px]">
                <SelectValue placeholder={i18n.language === "ru" ? "Курс" : "Курс"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                {[1, 2, 3, 4, 5, 6].map(c => (
                  <SelectItem key={c} value={c.toString()}>{c}-курс</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStudyForm} onValueChange={(v) => { setFilterStudyForm(v); setPage(1); }}>
              <SelectTrigger className="h-9 w-full sm:w-[140px] rounded-xl text-[12.5px]">
                <SelectValue placeholder={i18n.language === "ru" ? "Форма обучения" : "Шакли таҳсил"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                {STUDY_FORMS.map(sf => (
                  <SelectItem key={sf} value={sf}>{labels.studyForm(sf)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : error ? (
          <div className="py-16 flex flex-col items-center gap-2">
            <div className="h-8 w-8 rounded-full flex items-center justify-center" style={{ background: "hsl(0 78% 52% / 0.1)" }}>
              <span style={{ color: "hsl(0 72% 44%)" }} className="text-lg">!</span>
            </div>
            <p className="text-[13px] font-semibold" style={{ color: "hsl(0 72% 44%)" }}>Хатогӣ ҳангоми боркунии маълумот</p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{error}</p>
            <Button variant="outline" size="sm" onClick={load} className="mt-2 rounded-xl">
              Кӯшиш дубора
            </Button>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <GraduationCap className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{i18n.language === "ru" ? "Студенты не найдены" : "Донишҷӯён ёфт нашуданд"}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{i18n.language === "ru" ? "Студент" : "Донишҷӯ"}</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{i18n.language === "ru" ? "Группа" : "Гурӯҳ"}</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{i18n.language === "ru" ? "Курс" : "Курс"}</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{i18n.language === "ru" ? "Форма и вид" : "Шакл ва Намуд"}</th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-right" style={{ color: "hsl(var(--muted-foreground))" }}>{t("common.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                {pagedRows.map((s) => {
                  const p = profiles.get(s.user_id);
                  const pal = STATUS_PAL[s.status] ?? STATUS_PAL.applicant;
                  return (
                    <tr
                      key={s.id}
                      className="group transition-colors"
                      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                    >
                      <td className="px-5 py-3">
                          <Link 
                            to={`/super-admin/students/${s.user_id}`} 
                            className="flex items-center gap-3.5 min-w-[170px] cursor-pointer hover:scale-[1.02] transform transition-all rounded-xl px-3 py-2 -ml-3"
                          >
                            <Avatar className="h-9 w-9 flex-shrink-0">
                              <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                                {initials(p?.first_name, p?.last_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                                {p ? `${p.last_name ?? ""} ${p.first_name ?? ""}` : "—"}
                              </p>
                              <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                                {s.student_id_number}{p?.email ? ` · ${p.email}` : ""}
                              </p>
                            </div>
                          </Link>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="inline-flex items-center px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                          <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{getGroupName(s.group_id)}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {s.course}-курс
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-lg inline-block w-fit" style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                            {labels.studyForm(s.study_form)}
                          </span>
                          <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {labels.fundingType(s.funding_type)}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={() => openEdit(s)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 text-[11.5px] font-semibold px-2 py-1 rounded-lg"
                            style={{ color: "hsl(var(--primary))" }}
                          >
                            <Pencil className="h-3.5 w-3.5" /> {t("common.edit")}
                          </button>
                          <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: pal.bg, color: pal.color }}>
                            {labels.studentStatus(s.status)}
                          </Badge>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {(totalPages > 1 || visible.length > 0) && (
          <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{visible.length} {i18n.language === "ru" ? "студент(ов)" : "донишҷӯ"} · {i18n.language === "ru" ? "Страница" : "Саҳифа"} {page} / {totalPages}</span>
              <Select value={pageSizeStr} onValueChange={(v) => { setPageSizeStr(v); setPage(1); }}>
                <SelectTrigger className="h-8 w-[100px] rounded-lg text-[11.5px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20 {i18n.language === "ru" ? "строк" : "сатр"}</SelectItem>
                  <SelectItem value="50">50 {i18n.language === "ru" ? "строк" : "сатр"}</SelectItem>
                  <SelectItem value="100">100 {i18n.language === "ru" ? "строк" : "сатр"}</SelectItem>
                  <SelectItem value="all">{t("common.all")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage(pg => Math.max(1, pg - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage(pg => Math.min(totalPages, pg + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl">
          <DialogHeader className="px-6 py-4 shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <UserPlus className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">{t("students.addStudent")}</DialogTitle>
                <DialogDescription className="text-[12px] mt-0.5">
                  {t("students.tempPassword")}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="overflow-y-auto px-6 py-4">
            <Form {...form}>
              <form id="student-create-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="space-y-4">
                  <h3 className="text-[11.5px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--primary))" }}>Маълумоти шахсӣ</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="first_name" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ном *</FormLabel><FormControl><Input placeholder="Ном..." className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="last_name" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Насаб *</FormLabel><FormControl><Input placeholder="Насаб..." className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="middle_name" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи падар</FormLabel><FormControl><Input placeholder="Номи падар..." className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="birth_date" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи таваллуд</FormLabel><FormControl><Input type="date" className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="passport_number" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Рақами шиноснома</FormLabel><FormControl><Input placeholder="Масалан: A1234567" className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="address" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Суроға</FormLabel><FormControl><Input placeholder="Суроғаи зист..." className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-[11.5px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--primary))" }}>Тамос ва дастрасӣ</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="email" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Почтаи электронӣ (Барои воридшавӣ) *</FormLabel><FormControl><Input type="email" placeholder="student@example.com" className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="phone" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Телефон</FormLabel><FormControl><Input placeholder="+992..." className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-[11.5px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--primary))" }}>Маълумоти таълимӣ</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="student_id_number" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Рақами донишҷӯӣ *</FormLabel><FormControl><Input placeholder="Масалан: S-2023-001" className="h-10 rounded-xl text-[13px]" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="admission_year" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Соли қабул *</FormLabel><FormControl><Input type="number" className="h-10 rounded-xl text-[13px]" {...field} onChange={(e) => field.onChange(Number(e.target.value))} /></FormControl><FormMessage /></FormItem>
                    )} />

                    <FormField control={form.control} name="faculty_id" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет *</FormLabel>
                        <Select onValueChange={(v) => { field.onChange(v); form.setValue("group_id", ""); }} value={field.value}>
                          <FormControl><SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger></FormControl>
                          <SelectContent>{faculties.map((f) => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="group_id" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ *</FormLabel>
                        <Select disabled={!facultyId} onValueChange={(v) => {
                          field.onChange(v);
                          const g = groups.find((x) => x.id === v);
                          if (g) form.setValue("course", g.course);
                        }} value={field.value}>
                          <FormControl><SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger></FormControl>
                          <SelectContent>{filteredGroups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="course" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Курс *</FormLabel>
                        <Select onValueChange={(v) => field.onChange(Number(v))} value={String(field.value)}>
                          <FormControl><SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>{[1,2,3,4,5,6].map((c) => <SelectItem key={c} value={String(c)}>{c}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="study_form" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>{STUDY_FORMS.map((s) => <SelectItem key={s} value={s}>{labels.studyForm(s)}</SelectItem>)}</SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="funding_type" render={({ field }) => (
                      <FormItem><FormLabel className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Навъи маблағгузорӣ</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger></FormControl>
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

          <DialogFooter className="px-6 py-4 shrink-0 gap-2" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={creating} className="rounded-xl text-[13px]">
              Бекор кардан
            </Button>
            <Button type="submit" form="student-create-form" disabled={creating} className="rounded-xl text-[13px] gap-1.5">
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              {creating ? "Дар ҳоли эҷод..." : "Эҷод кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editTarget} onOpenChange={o => { if (!o) setEditTarget(null); }}>
        <DialogContent className="sm:max-w-[500px] rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <Pencil className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">Донишҷӯро таҳрир кардан</DialogTitle>
                <DialogDescription className="text-[12px] mt-0.5">
                  {editTarget && (() => { const p = profiles.get(editTarget.user_id); return p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() : editTarget.student_id_number; })()}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="px-6 py-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет</Label>
                <Select value={editFacultyId} onValueChange={v => { setEditFacultyId(v); setEditForm(p => ({ ...p, group_id: "" })); }}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб кунед…" /></SelectTrigger>
                  <SelectContent>{faculties.map(f => <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ *</Label>
                <Select value={editForm.group_id} onValueChange={v => {
                  const g = groups.find(x => x.id === v);
                  setEditForm(p => ({ ...p, group_id: v, course: g?.course ?? p.course }));
                }}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Гурӯҳ…" /></SelectTrigger>
                  <SelectContent>{editFilteredGroups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Курс</Label>
                <Select value={String(editForm.course)} onValueChange={v => setEditForm(p => ({ ...p, course: Number(v) }))}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{[1,2,3,4,5,6].map(c => <SelectItem key={c} value={String(c)}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</Label>
                <Select value={editForm.status} onValueChange={v => setEditForm(p => ({ ...p, status: v as StudentStatus }))}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["applicant","active","academic_leave","expelled","graduated","transferred"] as StudentStatus[]).map(s => (
                      <SelectItem key={s} value={s}>{labels.studentStatus(s)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</Label>
                <Select value={editForm.study_form} onValueChange={v => setEditForm(p => ({ ...p, study_form: v as StudyForm }))}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{STUDY_FORMS.map(s => <SelectItem key={s} value={s}>{labels.studyForm(s)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Маблағгузорӣ</Label>
                <Select value={editForm.funding_type} onValueChange={v => setEditForm(p => ({ ...p, funding_type: v as FundingType }))}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{FUNDING_TYPES.map(f => <SelectItem key={f} value={f}>{labels.fundingType(f)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setEditTarget(null)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button disabled={editSaving} onClick={onEditSubmit} className="rounded-xl text-[13px] gap-1.5">
              {editSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Сабт кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!tempPassword} onOpenChange={(o) => !o && setTempPassword(null)}>
        <DialogContent className="sm:max-w-[450px] rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(38 92% 50% / 0.12)" }}>
                <KeyRound className="h-5 w-5" style={{ color: "hsl(38 84% 38%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">Рамзи муваққатӣ</DialogTitle>
                <DialogDescription className="text-[12px] mt-0.5 font-medium" style={{ color: "hsl(0 72% 44%)" }}>
                  Лутфан ин маълумотро ҳозир нусхабардорӣ кунед. Он дигар нишон дода намешавад!
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {tempPassword && (
            <div className="mx-6 mt-5 space-y-4 p-4 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
              <div className="space-y-1">
                <Label className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{t("auth.email")}</Label>
                <div className="font-mono text-[13px] p-2 rounded-lg select-all" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  {tempPassword.email}
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{t("auth.password")}</Label>
                <div className="font-mono text-[15px] font-bold p-2 rounded-lg select-all" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--primary)/0.3)", color: "hsl(var(--primary))" }}>
                  {tempPassword.password}
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="px-6 pb-6 pt-5">
            <Button onClick={() => setTempPassword(null)} className="rounded-xl text-[13px] w-full">
              Фаҳмидам ва нусхабардорӣ кардам
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
