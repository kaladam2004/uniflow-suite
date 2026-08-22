import { useEffect, useMemo, useState } from "react";
import {
  Plus, Edit2, Trash2, ChevronLeft, CheckCircle2,
  FileText, Search, LayoutGrid, List,
  Building2, Calendar, Archive, Layers,
  GraduationCap, CalendarDays, Loader2, BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { STUDY_FORMS, EXAM_TYPES } from "@/lib/enums";
import type { Database } from "@/integrations/supabase/types";

type StudyForm        = Database["public"]["Enums"]["study_form"];
type CurriculumStatus = Database["public"]["Enums"]["curriculum_status"];
type ExamType         = Database["public"]["Enums"]["exam_type"];

/* ─── Тарҷумаи enum-ҳо ─── */
const STATUS_LABEL: Record<string, string> = {
  draft:    "Лоиҳа",
  approved: "Тасдиқшуда",
  archived: "Бойгонӣ",
};
const STUDY_LABEL: Record<string, string> = {
  full_time: "Рӯзона",
  part_time: "Ғоибона",
  evening:   "Шабона",
  distance:  "Масофавӣ",
};
const EXAM_LABEL: Record<string, string> = {
  exam:                  "Имтиҳон",
  differentiated_credit: "Зачёти дифф.",
  credit:                "Зачёт",
  coursework:            "Кори курсӣ",
};

/* ─── Ранги статус ─── */
const STATUS_PAL: Record<string, { bg: string; color: string; border: string; accent: string }> = {
  approved: {
    bg: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)",
    border: "hsl(142 71% 45% / 0.2)", accent: "hsl(142 71% 42%)",
  },
  draft: {
    bg: "hsl(45 93% 47% / 0.1)", color: "hsl(38 92% 32%)",
    border: "hsl(45 93% 47% / 0.2)", accent: "hsl(45 93% 47%)",
  },
  archived: {
    bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))",
    border: "hsl(var(--border))", accent: "hsl(var(--muted-foreground))",
  },
};
const sPal = (s: string) => STATUS_PAL[s] ?? STATUS_PAL.archived;

/* ─── Интерфейсҳо ─── */
interface Plan {
  id: string; name: string; faculty_id: string;
  admission_year: number; course: number;
  study_form: StudyForm; status: CurriculumStatus;
  total_credits: number; approved_at: string | null;
}
interface Faculty { id: string; name_tg: string; name_ru: string; }
interface Subject  { id: string; code: string; name_tg: string; name_ru: string; }
interface CurSubject {
  id: string; curriculum_plan_id: string; subject_id: string;
  semester_number: number; credits: number;
  lecture_hours: number; seminar_hours: number;
  lab_hours: number; srs_hours: number;
  weeks: number; exam_type: ExamType;
  is_elective: boolean; total_hours: number | null;
}

const BLANK_PLAN  = { name: "", faculty_id: "", admission_year: new Date().getFullYear(), course: 1, study_form: "full_time" as StudyForm };
const BLANK_SUBJ  = { subject_id: "", semester_number: 1, credits: 3, lecture_hours: 0, seminar_hours: 0, lab_hours: 0, srs_hours: 0, weeks: 18, exam_type: "exam" as ExamType, is_elective: false };

/* ══════════════════════════════════════════════════════════════ */
export interface CurriculumPlansPageProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
}
export default function CurriculumPlansPage({
  eyebrow = "Академик", title = "Нақшаҳои таълимӣ", subtitle,
}: CurriculumPlansPageProps = {}) {
  const { confirm, dialog } = useConfirm();

  const [plans,     setPlans]     = useState<Plan[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [subjects,  setSubjects]  = useState<Subject[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState("");
  const [viewMode,  setViewMode]  = useState<"grid" | "table">("grid");

  /* ─── Диалог нақша ─── */
  const [planDlg,     setPlanDlg]   = useState(false);
  const [editingPlan, setEditPlan]  = useState<Plan | null>(null);
  const [planForm,    setPlanForm]  = useState({ ...BLANK_PLAN });
  const [savingPlan,  setSavingPlan] = useState(false);

  /* ─── Режими муҳаррир ─── */
  const [activePlan,    setActivePlan]  = useState<Plan | null>(null);
  const [items,         setItems]       = useState<CurSubject[]>([]);
  const [itemsLoading,  setItemsLoad]   = useState(false);

  /* ─── Диалог фан ─── */
  const [subjDlg,     setSubjDlg]    = useState(false);
  const [editingSubj, setEditSubj]   = useState<CurSubject | null>(null);
  const [subjForm,    setSubjForm]   = useState({ ...BLANK_SUBJ });
  const [savingSubj,  setSavingSubj] = useState(false);

  /* ─── Маълумот ─── */
  const load = async () => {
    setLoading(true);
    try {
      const [p, f, s] = await Promise.all([
        supabase.from("curriculum_plans").select("*").is("deleted_at", null).order("admission_year", { ascending: false }),
        supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null).order("name_tg"),
        supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
      ]);
      setPlans((p.data ?? []) as Plan[]);
      setFaculties((f.data ?? []) as Faculty[]);
      setSubjects((s.data ?? []) as Subject[]);
    } catch (e: any) { toast.error(e.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const loadItems = async (planId: string) => {
    setItemsLoad(true);
    const { data } = await supabase
      .from("curriculum_subjects").select("*")
      .eq("curriculum_plan_id", planId).order("semester_number");
    setItems((data ?? []) as CurSubject[]);
    setItemsLoad(false);
  };

  const facName = (id: string) => faculties.find((f) => f.id === id)?.name_tg ?? "—";
  const subjName = (id: string) => subjects.find((s) => s.id === id);

  /* ─── Нақша: амалиётҳо ─── */
  function openPlanCreate() {
    setEditPlan(null);
    setPlanForm({ ...BLANK_PLAN, faculty_id: faculties[0]?.id ?? "" });
    setPlanDlg(true);
  }
  function openPlanEdit(e: React.MouseEvent, p: Plan) {
    e.stopPropagation();
    setEditPlan(p);
    setPlanForm({ name: p.name, faculty_id: p.faculty_id, admission_year: p.admission_year, course: p.course, study_form: p.study_form });
    setPlanDlg(true);
  }
  async function savePlan() {
    if (!planForm.name || !planForm.faculty_id) return toast.error("Маълумотро пурра кунед");
    setSavingPlan(true);
    try {
      if (editingPlan) {
        const { error } = await supabase.from("curriculum_plans").update(planForm).eq("id", editingPlan.id);
        if (error) throw error;
        await logAudit({ action: "update", resource_type: "curriculum_plans", resource_id: editingPlan.id as string | undefined, details: { before: editingPlan, after: planForm } });
        toast.success("Навсозӣ шуд");
      } else {
        const { data, error } = await supabase.from("curriculum_plans").insert({ ...planForm, status: "draft" }).select("id").single();
        if (error) throw error;
        await logAudit({ action: "create", resource_type: "curriculum_plans", resource_id: data?.id as string | undefined, details: { before: null, after: planForm } });
        toast.success("Захира шуд");
      }
      setPlanDlg(false); void load();
    } catch (e: any) { toast.error(e.message); }
    finally { setSavingPlan(false); }
  }
  async function removePlan(e: React.MouseEvent, p: Plan) {
    e.stopPropagation();
    const ok = await confirm({ title: "Нест кардан", description: `"${p.name}" нест карда мешавад. Идома диҳед?` });
    if (!ok) return;
    const { error } = await supabase.from("curriculum_plans").update({ deleted_at: new Date().toISOString() }).eq("id", p.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "delete", resource_type: "curriculum_plans", resource_id: p.id as string | undefined, details: { before: p, after: null } });
    toast.success("Нест карда шуд"); void load();
  }
  async function setPlanStatus(p: Plan, status: CurriculumStatus) {
    const ok = await confirm({ title: "Тағйири статус", description: `Статусро ба "${STATUS_LABEL[status]}" тағйир медиҳед?` });
    if (!ok) return;
    const patch: any = { status };
    if (status === "approved") patch.approved_at = new Date().toISOString();
    const { error } = await supabase.from("curriculum_plans").update(patch).eq("id", p.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "update", resource_type: "curriculum_plans", resource_id: p.id as string | undefined, details: { before: p, after: patch } });
    toast.success("Статус иваз шуд"); void load();
    if (activePlan?.id === p.id) setActivePlan({ ...activePlan, status });
  }

  /* ─── Фан: амалиётҳо ─── */
  function openSubjCreate() {
    setEditSubj(null);
    setSubjForm({ ...BLANK_SUBJ, subject_id: subjects[0]?.id ?? "" });
    setSubjDlg(true);
  }
  function openSubjEdit(it: CurSubject) {
    setEditSubj(it);
    setSubjForm({
      subject_id: it.subject_id, semester_number: it.semester_number,
      credits: Number(it.credits), lecture_hours: it.lecture_hours,
      seminar_hours: it.seminar_hours, lab_hours: it.lab_hours,
      srs_hours: it.srs_hours, weeks: it.weeks,
      exam_type: it.exam_type, is_elective: it.is_elective,
    });
    setSubjDlg(true);
  }
  async function saveSubj() {
    if (!activePlan || !subjForm.subject_id) return toast.error("Фанро интихоб кунед");
    setSavingSubj(true);
    try {
      const totalHours = subjForm.lecture_hours + subjForm.seminar_hours + subjForm.lab_hours + subjForm.srs_hours;
      const payload = { curriculum_plan_id: activePlan.id, ...subjForm, total_hours: totalHours };
      if (editingSubj) {
        const { error } = await supabase.from("curriculum_subjects").update(payload).eq("id", editingSubj.id);
        if (error) throw error;
        await logAudit({ action: "update", resource_type: "curriculum_subjects", resource_id: editingSubj.id as string | undefined, details: { before: editingSubj, after: payload } });
        toast.success("Навсозӣ шуд");
      } else {
        const { data, error } = await supabase.from("curriculum_subjects").insert(payload).select("id").single();
        if (error) throw error;
        await logAudit({ action: "create", resource_type: "curriculum_subjects", resource_id: data?.id as string | undefined, details: { before: null, after: payload } });
        toast.success("Захира шуд");
      }
      setSubjDlg(false); await loadItems(activePlan.id); void load();
    } catch (e: any) { toast.error(e.message); }
    finally { setSavingSubj(false); }
  }
  async function removeSubj(it: CurSubject) {
    const ok = await confirm({ title: "Нест кардан", description: "Ин фанро аз нақша нест мекунед?" });
    if (!ok) return;
    const { error } = await supabase.from("curriculum_subjects").delete().eq("id", it.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "delete", resource_type: "curriculum_subjects", resource_id: it.id as string | undefined, details: { before: it, after: null } });
    await loadItems(activePlan!.id); void load();
    toast.success("Нест карда шуд");
  }

  const filtered = plans.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  const groupedItems = useMemo(() => {
    const map = new Map<number, CurSubject[]>();
    items.forEach((it) => {
      const arr = map.get(it.semester_number) ?? [];
      arr.push(it);
      map.set(it.semester_number, arr);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [items]);

  /* ══════════ МУҲАРРИРИ НАҚША ══════════ */
  if (activePlan) {
    const pal      = sPal(activePlan.status);
    const isLocked = activePlan.status !== "draft";

    return (
      <div className="space-y-5 w-full">
        {dialog}

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-[12.5px] flex-wrap">
          <button
            onClick={() => setActivePlan(null)}
            className="px-3 py-1.5 rounded-xl hover:bg-[hsl(var(--accent))] transition-colors flex items-center gap-1"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <ChevronLeft className="h-4 w-4" />{title}
          </button>
          <span style={{ color: "hsl(var(--muted-foreground))" }}>›</span>
          <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{activePlan.name}</span>
        </div>

        {/* Сарлавҳаи нақша */}
        <div className="p-5 rounded-2xl flex items-start justify-between gap-4 flex-wrap"
          style={{ background: "hsl(var(--card))", border: `1px solid ${pal.border}`, boxShadow: `0 2px 20px ${pal.bg}` }}>
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: pal.bg, color: pal.color }}>
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                  {activePlan.name}
                </h1>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg"
                  style={{ background: pal.bg, color: pal.color, border: `1px solid ${pal.border}` }}>
                  {STATUS_LABEL[activePlan.status]}
                </span>
              </div>
              <div className="flex items-center gap-4 mt-1.5 flex-wrap text-[12px]"
                style={{ color: "hsl(var(--muted-foreground))" }}>
                <span className="flex items-center gap-1"><Building2 className="h-3.5 w-3.5" />{facName(activePlan.faculty_id)}</span>
                <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{activePlan.admission_year}</span>
                <span className="flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5" />Курси {activePlan.course}</span>
                <span>{STUDY_LABEL[activePlan.study_form]}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activePlan.status === "draft" && (
              <Button size="sm" onClick={() => setPlanStatus(activePlan, "approved")}
                className="h-9 rounded-xl text-[12.5px] gap-1.5 font-semibold"
                style={{ background: "hsl(142 71% 42%)", color: "#fff" }}>
                <CheckCircle2 className="h-4 w-4" />Тасдиқ кун
              </Button>
            )}
            {activePlan.status === "approved" && (
              <Button size="sm" variant="outline" onClick={() => setPlanStatus(activePlan, "archived")}
                className="h-9 rounded-xl text-[12.5px] gap-1.5">
                <Archive className="h-4 w-4" />Бойгонӣ
              </Button>
            )}
            <Button size="sm" onClick={openSubjCreate} disabled={isLocked}
              className="h-9 rounded-xl text-[12.5px] gap-1.5 font-semibold">
              <Plus className="h-4 w-4" />Фан илова кун
            </Button>
          </div>
        </div>

        {/* Фанҳо аз рӯи семестр */}
        {itemsLoading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
          </div>
        ) : groupedItems.length === 0 ? (
          <div className="py-20 text-center rounded-2xl"
            style={{ border: "1.5px dashed hsl(var(--border))" }}>
            <BookOpen className="h-10 w-10 mx-auto mb-3"
              style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              Фанҳо ҳанӯз илова нашудаанд
            </p>
            {!isLocked && (
              <Button size="sm" onClick={openSubjCreate} className="mt-4 h-9 rounded-xl text-[12.5px] gap-1.5">
                <Plus className="h-4 w-4" />Фан илова кун
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedItems.map(([sem, list]) => {
              const totalCr = list.reduce((a, it) => a + Number(it.credits), 0);
              return (
                <div key={sem}>
                  {/* Семестр header */}
                  <div className="flex items-center gap-3 mb-2.5">
                    <div className="h-7 w-7 rounded-lg flex items-center justify-center text-[12px] font-bold flex-shrink-0"
                      style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}>
                      {sem}
                    </div>
                    <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      Семестри {sem}
                    </span>
                    <div className="flex-1 h-px" style={{ background: "hsl(var(--border))" }} />
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {list.length} фан · {totalCr} кредит
                    </span>
                  </div>

                  {/* Ҷадвал */}
                  <div className="rounded-2xl overflow-hidden"
                    style={{ border: "1px solid hsl(var(--border))" }}>
                    <Table>
                      <TableHeader>
                        <TableRow style={{ background: "hsl(var(--muted)/0.4)" }}>
                          {["Фан", "Кредит", "Лек.", "Сем.", "Лаб.", "СРС", "Ҳафта", "Имтиҳон", ""].map((h, i) => (
                            <TableHead key={i}
                              className={`text-[11px] font-semibold py-3 ${i > 0 && i < 8 ? "text-center" : ""} ${i === 8 ? "text-right pr-4 w-20" : "pl-4"}`}
                              style={{ color: "hsl(var(--muted-foreground))" }}>
                              {h}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {list.map((it) => {
                          const s = subjName(it.subject_id);
                          return (
                            <TableRow key={it.id}
                              className="transition-colors"
                              style={{ borderColor: "hsl(var(--border))" }}>
                              <TableCell className="pl-4 py-3">
                                <div>
                                  <span className="text-[10px] font-semibold"
                                    style={{ color: "hsl(var(--primary))" }}>{s?.code}</span>
                                  <p className="text-[12.5px] font-medium mt-0.5"
                                    style={{ color: "hsl(var(--foreground))" }}>{s?.name_tg}</p>
                                  {it.is_elective && (
                                    <span className="text-[9px] font-semibold uppercase"
                                      style={{ color: "hsl(45 93% 32%)" }}>Интихобӣ</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-center text-[13px] font-bold"
                                style={{ color: "hsl(var(--primary))" }}>{it.credits}</TableCell>
                              {[it.lecture_hours, it.seminar_hours, it.lab_hours, it.srs_hours, it.weeks].map((v, i) => (
                                <TableCell key={i} className="text-center text-[12px]"
                                  style={{ color: "hsl(var(--muted-foreground))" }}>{v}</TableCell>
                              ))}
                              <TableCell className="text-[12px]"
                                style={{ color: "hsl(var(--foreground))" }}>
                                {EXAM_LABEL[it.exam_type] ?? it.exam_type}
                              </TableCell>
                              <TableCell className="text-right pr-4">
                                {!isLocked && (
                                  <div className="flex justify-end gap-1">
                                    <button onClick={() => openSubjEdit(it)}
                                      className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]"
                                      style={{ color: "hsl(var(--muted-foreground))" }}>
                                      <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button onClick={() => removeSubj(it)}
                                      className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors hover:bg-red-50 hover:!text-red-500"
                                      style={{ color: "hsl(var(--muted-foreground))" }}>
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Диалог — фан */}
        <Dialog open={subjDlg} onOpenChange={setSubjDlg}>
          <DialogContent className="max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-[16px] font-bold">
                {editingSubj ? "Таҳрири фан" : "Иловаи фан ба нақша"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Фанни таълимӣ</Label>
                <Select value={subjForm.subject_id}
                  onValueChange={(v) => setSubjForm({ ...subjForm, subject_id: v })}>
                  <SelectTrigger className="rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.code} — {s.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[12px] font-semibold">Семестр</Label>
                  <Input type="number" min={1} max={12}
                    value={subjForm.semester_number}
                    onChange={(e) => setSubjForm({ ...subjForm, semester_number: Number(e.target.value) })}
                    className="rounded-xl text-center" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[12px] font-semibold">Кредит</Label>
                  <Input type="number" min={0} step={0.5}
                    value={subjForm.credits}
                    onChange={(e) => setSubjForm({ ...subjForm, credits: Number(e.target.value) })}
                    className="rounded-xl text-center" />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {([
                  { l: "Лек.", k: "lecture_hours"  },
                  { l: "Сем.", k: "seminar_hours"  },
                  { l: "Лаб.", k: "lab_hours"      },
                  { l: "СРС",  k: "srs_hours"      },
                ] as { l: string; k: keyof typeof subjForm }[]).map((h) => (
                  <div key={h.k} className="space-y-1.5">
                    <Label className="text-[11px] font-semibold text-center block">{h.l}</Label>
                    <Input type="number" min={0}
                      value={subjForm[h.k] as number}
                      onChange={(e) => setSubjForm({ ...subjForm, [h.k]: Number(e.target.value) })}
                      className="rounded-xl text-center text-[13px]" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[12px] font-semibold">Ҳафтаҳо</Label>
                  <Input type="number" min={1} max={52}
                    value={subjForm.weeks}
                    onChange={(e) => setSubjForm({ ...subjForm, weeks: Number(e.target.value) })}
                    className="rounded-xl text-center" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[12px] font-semibold">Намуди имтиҳон</Label>
                  <Select value={subjForm.exam_type}
                    onValueChange={(v) => setSubjForm({ ...subjForm, exam_type: v as ExamType })}>
                    <SelectTrigger className="rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EXAM_TYPES.map((x) => (
                        <SelectItem key={x} value={x}>{EXAM_LABEL[x] ?? x}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Checkbox id="elective" checked={subjForm.is_elective}
                  onCheckedChange={(v) => setSubjForm({ ...subjForm, is_elective: v === true })} />
                <Label htmlFor="elective" className="text-[13px] font-medium cursor-pointer select-none">
                  Фанни интихобӣ
                </Label>
              </div>
            </div>
            <DialogFooter className="mt-2">
              <Button variant="outline" onClick={() => setSubjDlg(false)} className="rounded-xl">Бекор</Button>
              <Button onClick={saveSubj} disabled={savingSubj} className="rounded-xl min-w-[100px]">
                {savingSubj ? <Loader2 className="h-4 w-4 animate-spin" /> : editingSubj ? "Захира кун" : "Илова кун"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  /* ══════════ РӮЙХАТИ НАҚШАҲО ══════════ */
  return (
    <div className="space-y-5 w-full">
      {dialog}

      {/* Сарлавҳа */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            {eyebrow}
          </p>
          <h1 className="text-[22px] font-bold tracking-tight"
            style={{ color: "hsl(var(--foreground))" }}>
            {title}
          </h1>
          {subtitle && (
            <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: "hsl(var(--muted-foreground))" }}>
              {subtitle}
            </p>
          )}
        </div>
        <Button onClick={openPlanCreate} className="h-9 rounded-xl text-[12.5px] gap-1.5 font-semibold">
          <Plus className="h-4 w-4" />Нақшаи нав
        </Button>
      </div>

      {/* Оморҳо */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Ҷамъ",       value: plans.length,                                   sub: "нақша" },
          { label: "Лоиҳа",      value: plans.filter(p => p.status === "draft").length,    sub: "тасдиқ нашуда" },
          { label: "Тасдиқшуда", value: plans.filter(p => p.status === "approved").length, sub: "амалӣ" },
          { label: "Бойгонӣ",    value: plans.filter(p => p.status === "archived").length, sub: "архив" },
        ].map((s, i) => (
          <div key={i} className="px-4 py-3 rounded-2xl flex items-center gap-3"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[18px] font-bold leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
            <div>
              <p className="text-[12px] font-medium" style={{ color: "hsl(var(--foreground))" }}>{s.label}</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Ҷустуҷӯ + режими намоиш */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
            style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input
            placeholder="Ҷустуҷӯи нақша..."
            className="pl-9 h-9 w-56 rounded-xl text-[13px]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center rounded-xl overflow-hidden"
          style={{ border: "1px solid hsl(var(--border))" }}>
          {(["grid", "table"] as const).map((m) => (
            <button key={m} onClick={() => setViewMode(m)}
              className="h-9 w-9 flex items-center justify-center transition-colors"
              style={viewMode === m
                ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))" }}>
              {m === "grid" ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </div>

      {/* Мундариҷа */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center rounded-2xl"
          style={{ border: "1.5px dashed hsl(var(--border))" }}>
          <Layers className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Нақшаҳои таълимӣ ёфт нашуданд
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* ── Grid ── */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => {
            const pal = sPal(p.status);
            return (
              <div key={p.id}
                onClick={() => { setActivePlan(p); loadItems(p.id); }}
                className="group relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-1"
                style={{ background: "hsl(var(--card))", border: `1px solid hsl(var(--border))` }}>
                {/* Аксент чизиқ */}
                <div style={{ height: "3px", background: pal.accent }} />
                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: pal.bg, color: pal.color }}>
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {p.status === "draft" && (
                        <button
                          onClick={(e) => openPlanEdit(e, p)}
                          className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]"
                          style={{ color: "hsl(var(--muted-foreground))" }}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={(e) => removePlan(e, p)}
                        className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors hover:bg-red-50 hover:!text-red-500"
                        style={{ color: "hsl(var(--muted-foreground))" }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-[13.5px] font-semibold leading-snug mb-1 line-clamp-2"
                    style={{ color: "hsl(var(--foreground))" }}>{p.name}</h3>
                  <p className="text-[11px] mb-2.5 truncate"
                    style={{ color: "hsl(var(--muted-foreground))" }}>{facName(p.faculty_id)}</p>

                  <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-lg"
                    style={{ background: pal.bg, color: pal.color }}>
                    {STATUS_LABEL[p.status]}
                  </span>

                  <div className="flex items-center justify-between mt-3 pt-3"
                    style={{ borderTop: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Calendar className="h-3 w-3" />
                      <span className="text-[11px]">{p.admission_year}</span>
                    </div>
                    <div className="flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <GraduationCap className="h-3 w-3" />
                      <span className="text-[11px]">Курс {p.course}</span>
                    </div>
                    {p.total_credits > 0 && (
                      <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--primary))" }}>
                        {p.total_credits} кр.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Плитка — нав */}
          <button onClick={openPlanCreate}
            className="h-44 rounded-2xl flex flex-col items-center justify-center gap-2 transition-colors hover:bg-[hsl(var(--accent))]"
            style={{ border: "1.5px dashed hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
            <Plus className="h-6 w-6" />
            <span className="text-[12px] font-medium">Нақшаи нав</span>
          </button>
        </div>
      ) : (
        /* ── Table ── */
        <div className="rounded-2xl overflow-hidden"
          style={{ border: "1px solid hsl(var(--border))" }}>
          <Table>
            <TableHeader>
              <TableRow style={{ background: "hsl(var(--muted)/0.4)" }}>
                {["Номи нақша", "Факултет", "Сол", "Курс", "Шакл", "Статус", ""].map((h, i) => (
                  <TableHead key={i}
                    className={`text-[11px] font-semibold py-3 ${i === 6 ? "text-right pr-4 w-20" : "pl-4"}`}
                    style={{ color: "hsl(var(--muted-foreground))" }}>
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => {
                const pal = sPal(p.status);
                return (
                  <TableRow key={p.id}
                    onClick={() => { setActivePlan(p); loadItems(p.id); }}
                    className="cursor-pointer transition-colors"
                    style={{ borderColor: "hsl(var(--border))" }}>
                    <TableCell className="pl-4 py-3">
                      <span className="text-[13px] font-medium" style={{ color: "hsl(var(--foreground))" }}>
                        {p.name}
                      </span>
                    </TableCell>
                    <TableCell className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {facName(p.faculty_id)}
                    </TableCell>
                    <TableCell className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {p.admission_year}
                    </TableCell>
                    <TableCell className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {p.course}
                    </TableCell>
                    <TableCell className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {STUDY_LABEL[p.study_form]}
                    </TableCell>
                    <TableCell>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg"
                        style={{ background: pal.bg, color: pal.color }}>
                        {STATUS_LABEL[p.status]}
                      </span>
                    </TableCell>
                    <TableCell className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        {p.status === "draft" && (
                          <button onClick={(e) => openPlanEdit(e, p)}
                            className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]"
                            style={{ color: "hsl(var(--muted-foreground))" }}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button onClick={(e) => removePlan(e, p)}
                          className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors hover:bg-red-50 hover:!text-red-500"
                          style={{ color: "hsl(var(--muted-foreground))" }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ── Диалог — нақшаи нав / таҳрир ── */}
      <Dialog open={planDlg} onOpenChange={setPlanDlg}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-bold">
              {editingPlan ? "Таҳрири нақша" : "Нақшаи нав"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Номи нақша</Label>
              <Input
                value={planForm.name}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                placeholder="Масалан: Нақшаи бакалавр 2024..."
                className="rounded-xl text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Факултет</Label>
              <Select value={planForm.faculty_id}
                onValueChange={(v) => setPlanForm({ ...planForm, faculty_id: v })}>
                <SelectTrigger className="rounded-xl text-[13px]"><SelectValue placeholder="Интихоб кун" /></SelectTrigger>
                <SelectContent>
                  {faculties.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Соли қабул</Label>
                <Input type="number" min={2000} max={2099}
                  value={planForm.admission_year}
                  onChange={(e) => setPlanForm({ ...planForm, admission_year: Number(e.target.value) })}
                  className="rounded-xl text-center text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Курс</Label>
                <Input type="number" min={1} max={6}
                  value={planForm.course}
                  onChange={(e) => setPlanForm({ ...planForm, course: Number(e.target.value) })}
                  className="rounded-xl text-center text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Шакли таҳсил</Label>
                <Select value={planForm.study_form}
                  onValueChange={(v) => setPlanForm({ ...planForm, study_form: v as StudyForm })}>
                  <SelectTrigger className="rounded-xl text-[12px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STUDY_FORMS.map((x) => (
                      <SelectItem key={x} value={x}>{STUDY_LABEL[x] ?? x}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setPlanDlg(false)} className="rounded-xl">Бекор</Button>
            <Button onClick={savePlan} disabled={savingPlan} className="rounded-xl min-w-[100px]">
              {savingPlan
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : editingPlan ? "Захира кун" : "Эҷод кун"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
