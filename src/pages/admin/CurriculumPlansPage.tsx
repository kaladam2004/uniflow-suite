import { confirmDialog } from "@/lib/confirmDialog";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, ChevronLeft, CheckCircle2, Archive, FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Database } from "@/integrations/supabase/types";
import { CURRICULUM_STATUSES, EXAM_TYPES, STUDY_FORMS, useEnumLabels } from "@/lib/enums";

type StudyForm = Database["public"]["Enums"]["study_form"];
type CurriculumStatus = Database["public"]["Enums"]["curriculum_status"];
type ExamType = Database["public"]["Enums"]["exam_type"];

interface Plan {
  id: string;
  name: string;
  faculty_id: string;
  admission_year: number;
  course: number;
  study_form: StudyForm;
  status: CurriculumStatus;
  total_credits: number;
  approved_at: string | null;
}
interface Faculty { id: string; name_tg: string; name_ru: string; }
interface Subject { id: string; code: string; name_tg: string; name_ru: string; }
interface CurSubject {
  id: string;
  curriculum_plan_id: string;
  subject_id: string;
  semester_number: number;
  credits: number;
  lecture_hours: number;
  seminar_hours: number;
  lab_hours: number;
  srs_hours: number;
  weeks: number;
  exam_type: ExamType;
  is_elective: boolean;
  total_hours: number | null;
}

const statusBadge = (s: CurriculumStatus) => {
  switch (s) {
    case "approved": return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400";
    case "archived": return "bg-muted text-muted-foreground";
    default: return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400";
  }
};

export default function CurriculumPlansPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  const [planOpen, setPlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    faculty_id: "",
    admission_year: new Date().getFullYear(),
    course: 1,
    study_form: "full_time" as StudyForm,
  });

  // Editor view
  const [activePlan, setActivePlan] = useState<Plan | null>(null);
  const [items, setItems] = useState<CurSubject[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  const [subjOpen, setSubjOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CurSubject | null>(null);
  const [subjForm, setSubjForm] = useState({
    subject_id: "",
    semester_number: 1,
    credits: 3,
    lecture_hours: 0,
    seminar_hours: 0,
    lab_hours: 0,
    srs_hours: 0,
    weeks: 18,
    exam_type: "exam" as ExamType,
    is_elective: false,
  });

  const load = async () => {
    setLoading(true);
    const [p, f, s] = await Promise.all([
      supabase.from("curriculum_plans").select("*").is("deleted_at", null).order("admission_year", { ascending: false }),
      supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null).order("name_tg"),
      supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
    ]);
    if (p.error) toast.error(p.error.message);
    setPlans((p.data ?? []) as Plan[]);
    setFaculties((f.data ?? []) as Faculty[]);
    setSubjects((s.data ?? []) as Subject[]);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const loadItems = async (planId: string) => {
    setItemsLoading(true);
    const { data, error } = await supabase
      .from("curriculum_subjects")
      .select("*")
      .eq("curriculum_plan_id", planId)
      .order("semester_number")
      .order("created_at");
    if (error) toast.error(error.message);
    setItems((data ?? []) as CurSubject[]);
    setItemsLoading(false);
  };

  const recomputeTotalCredits = async (planId: string) => {
    const { data } = await supabase
      .from("curriculum_subjects")
      .select("credits")
      .eq("curriculum_plan_id", planId);
    const total = (data ?? []).reduce((acc, r: any) => acc + Number(r.credits || 0), 0);
    await supabase.from("curriculum_plans").update({ total_credits: Math.round(total) }).eq("id", planId);
  };

  const openPlan = () => {
    setEditingPlan(null);
    setPlanForm({
      name: "",
      faculty_id: faculties[0]?.id ?? "",
      admission_year: new Date().getFullYear(),
      course: 1,
      study_form: "full_time",
    });
    setPlanOpen(true);
  };
  const openPlanEdit = (p: Plan) => {
    setEditingPlan(p);
    setPlanForm({
      name: p.name,
      faculty_id: p.faculty_id,
      admission_year: p.admission_year,
      course: p.course,
      study_form: p.study_form,
    });
    setPlanOpen(true);
  };

  const savePlan = async () => {
    if (!planForm.name || !planForm.faculty_id) return toast.error(t("common.required"));
    const { error } = editingPlan
      ? await supabase.from("curriculum_plans").update(planForm).eq("id", editingPlan.id)
      : await supabase.from("curriculum_plans").insert({ ...planForm, status: "draft" as CurriculumStatus });
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    setPlanOpen(false);
    void load();
  };

  const removePlan = async (p: Plan) => {
    if (!(await confirmDialog(`${t("common.delete")} "${p.name}"?`))) return;
    const { error } = await supabase.from("curriculum_plans").update({ deleted_at: new Date().toISOString() }).eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    void load();
  };

  const setPlanStatus = async (p: Plan, status: CurriculumStatus) => {
    const patch: any = { status };
    if (status === "approved") {
      patch.approved_at = new Date().toISOString();
      const { data: u } = await supabase.auth.getUser();
      patch.approved_by = u.user?.id ?? null;
    }
    const { error } = await supabase.from("curriculum_plans").update(patch).eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success(t("common.success"));
    void load();
    if (activePlan?.id === p.id) setActivePlan({ ...activePlan, status });
  };

  const openSubj = () => {
    setEditingItem(null);
    setSubjForm({
      subject_id: subjects[0]?.id ?? "",
      semester_number: 1,
      credits: 3,
      lecture_hours: 0,
      seminar_hours: 0,
      lab_hours: 0,
      srs_hours: 0,
      weeks: 18,
      exam_type: "exam",
      is_elective: false,
    });
    setSubjOpen(true);
  };
  const openSubjEdit = (it: CurSubject) => {
    setEditingItem(it);
    setSubjForm({
      subject_id: it.subject_id,
      semester_number: it.semester_number,
      credits: Number(it.credits),
      lecture_hours: it.lecture_hours,
      seminar_hours: it.seminar_hours,
      lab_hours: it.lab_hours,
      srs_hours: it.srs_hours,
      weeks: it.weeks,
      exam_type: it.exam_type,
      is_elective: it.is_elective,
    });
    setSubjOpen(true);
  };

  const subjFormTotal = useMemo(
    () => subjForm.lecture_hours + subjForm.seminar_hours + subjForm.lab_hours + subjForm.srs_hours,
    [subjForm.lecture_hours, subjForm.seminar_hours, subjForm.lab_hours, subjForm.srs_hours],
  );

  const saveSubj = async () => {
    if (!activePlan) return;
    if (!subjForm.subject_id) return toast.error(t("common.required"));
    const payload = {
      curriculum_plan_id: activePlan.id,
      ...subjForm,
      total_hours: subjFormTotal,
    };
    const { error } = editingItem
      ? await supabase.from("curriculum_subjects").update(payload).eq("id", editingItem.id)
      : await supabase.from("curriculum_subjects").insert(payload);
    if (error) return toast.error(error.message);
    setSubjOpen(false);
    await loadItems(activePlan.id);
    await recomputeTotalCredits(activePlan.id);
    void load();
    toast.success(t("common.success"));
  };

  const removeSubj = async (it: CurSubject) => {
    if (!activePlan) return;
    if (!(await confirmDialog(t("common.delete") + "?"))) return;
    const { error } = await supabase.from("curriculum_subjects").delete().eq("id", it.id);
    if (error) return toast.error(error.message);
    await loadItems(activePlan.id);
    await recomputeTotalCredits(activePlan.id);
    void load();
    toast.success(t("common.success"));
  };

  const facName = (id: string) => {
    const f = faculties.find((x) => x.id === id);
    return f ? (i18n.language === "ru" ? f.name_ru : f.name_tg) : "—";
  };
  const subjName = (id: string) => {
    const s = subjects.find((x) => x.id === id);
    return s ? `${s.code} — ${i18n.language === "ru" ? s.name_ru : s.name_tg}` : "—";
  };

  // Group items by semester for editor view
  const grouped = useMemo(() => {
    const map = new Map<number, CurSubject[]>();
    items.forEach((it) => {
      const arr = map.get(it.semester_number) ?? [];
      arr.push(it);
      map.set(it.semester_number, arr);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [items]);

  const totals = useMemo(() => {
    return items.reduce(
      (acc, it) => ({
        credits: acc.credits + Number(it.credits),
        lecture: acc.lecture + it.lecture_hours,
        seminar: acc.seminar + it.seminar_hours,
        lab: acc.lab + it.lab_hours,
        srs: acc.srs + it.srs_hours,
        total: acc.total + (it.total_hours ?? 0),
      }),
      { credits: 0, lecture: 0, seminar: 0, lab: 0, srs: 0, total: 0 },
    );
  }, [items]);

  const openEditor = async (p: Plan) => {
    setActivePlan(p);
    await loadItems(p.id);
  };

  // ============== EDITOR VIEW ==============
  if (activePlan) {
    const isLocked = activePlan.status !== "draft";
    return (
      <div className="space-y-4 max-w-[1400px]">
        <PageHeader
          title={activePlan.name}
          description={`${facName(activePlan.faculty_id)} • ${activePlan.admission_year} • ${labels.studyForm(activePlan.study_form)} • ${t("students.course")} ${activePlan.course}`}
          actions={
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={() => { setActivePlan(null); setItems([]); }}>
                <ChevronLeft className="h-4 w-4 mr-1" />
                {t("common.back")}
              </Button>
              {activePlan.status === "draft" && (
                <Button onClick={() => setPlanStatus(activePlan, "approved")} className="bg-gradient-primary">
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  {labels.curriculumStatus("approved")}
                </Button>
              )}
              {activePlan.status === "approved" && (
                <Button variant="outline" onClick={() => setPlanStatus(activePlan, "archived")}>
                  <Archive className="h-4 w-4 mr-1" />
                  {labels.curriculumStatus("archived")}
                </Button>
              )}
              <Button onClick={openSubj} disabled={isLocked} className="bg-gradient-primary">
                <Plus className="h-4 w-4 mr-1" />
                {t("curriculum.addSubjectToPlan")}
              </Button>
            </div>
          }
        />

        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className={statusBadge(activePlan.status)}>
            {labels.curriculumStatus(activePlan.status)}
          </Badge>
          <Badge variant="outline">{t("curriculum.totalCredits")}: {Math.round(totals.credits)}</Badge>
          <Badge variant="outline">{t("curriculum.totalHours")}: {totals.total}</Badge>
        </div>

        {itemsLoading ? (
          <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">{t("common.loading")}</CardContent></Card>
        ) : grouped.length === 0 ? (
          <Card><CardContent className="py-10"><EmptyState /></CardContent></Card>
        ) : (
          grouped.map(([sem, list]) => {
            const semTotals = list.reduce(
              (a, it) => ({
                credits: a.credits + Number(it.credits),
                lecture: a.lecture + it.lecture_hours,
                seminar: a.seminar + it.seminar_hours,
                lab: a.lab + it.lab_hours,
                srs: a.srs + it.srs_hours,
                total: a.total + (it.total_hours ?? 0),
              }),
              { credits: 0, lecture: 0, seminar: 0, lab: 0, srs: 0, total: 0 },
            );
            return (
              <Card key={sem}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-base">
                      {t("curriculum.semesterNumber")} {sem}
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {list.length} • {t("curriculum.credits")}: {Math.round(semTotals.credits)}
                    </span>
                  </div>
                  <div className="rounded-md border overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("curriculum.subject")}</TableHead>
                          <TableHead className="text-center w-[80px]">{t("curriculum.credits")}</TableHead>
                          <TableHead className="text-center w-[70px]">Лек.</TableHead>
                          <TableHead className="text-center w-[70px]">Сем.</TableHead>
                          <TableHead className="text-center w-[70px]">Лаб.</TableHead>
                          <TableHead className="text-center w-[70px]">СРС</TableHead>
                          <TableHead className="text-center w-[80px]">{t("common.total")}</TableHead>
                          <TableHead className="text-center w-[140px]">{t("curriculum.examType")}</TableHead>
                          <TableHead className="text-right w-[100px]">{t("common.actions")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {list.map((it) => (
                          <TableRow key={it.id}>
                            <TableCell>
                              <div className="font-medium text-sm">{subjName(it.subject_id)}</div>
                              {it.is_elective && (
                                <Badge variant="outline" className="mt-1 text-[10px]">
                                  {t("curriculum.elective")}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-center font-mono">{Number(it.credits)}</TableCell>
                            <TableCell className="text-center font-mono text-xs">{it.lecture_hours}</TableCell>
                            <TableCell className="text-center font-mono text-xs">{it.seminar_hours}</TableCell>
                            <TableCell className="text-center font-mono text-xs">{it.lab_hours}</TableCell>
                            <TableCell className="text-center font-mono text-xs">{it.srs_hours}</TableCell>
                            <TableCell className="text-center font-mono font-semibold">{it.total_hours ?? 0}</TableCell>
                            <TableCell className="text-center text-xs">{labels.examType(it.exam_type)}</TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" onClick={() => openSubjEdit(it)} disabled={isLocked}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => removeSubj(it)} disabled={isLocked} className="text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow>
                          <TableCell className="font-semibold">{t("common.total")}</TableCell>
                          <TableCell className="text-center font-mono font-semibold">{Math.round(semTotals.credits)}</TableCell>
                          <TableCell className="text-center font-mono">{semTotals.lecture}</TableCell>
                          <TableCell className="text-center font-mono">{semTotals.seminar}</TableCell>
                          <TableCell className="text-center font-mono">{semTotals.lab}</TableCell>
                          <TableCell className="text-center font-mono">{semTotals.srs}</TableCell>
                          <TableCell className="text-center font-mono font-semibold">{semTotals.total}</TableCell>
                          <TableCell colSpan={2} />
                        </TableRow>
                      </TableFooter>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}

        {/* Subject editor dialog */}
        <Dialog open={subjOpen} onOpenChange={setSubjOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingItem ? t("common.edit") : t("common.create")} — {t("curriculum.subject")}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>{t("curriculum.subject")} *</Label>
                <Select value={subjForm.subject_id} onValueChange={(v) => setSubjForm({ ...subjForm, subject_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.code} — {i18n.language === "ru" ? s.name_ru : s.name_tg}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{t("curriculum.semesterNumber")} *</Label>
                  <Input
                    type="number" min={1} max={12}
                    value={subjForm.semester_number}
                    onChange={(e) => setSubjForm({ ...subjForm, semester_number: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("curriculum.credits")} *</Label>
                  <Input
                    type="number" min={0} step="0.5"
                    value={subjForm.credits}
                    onChange={(e) => setSubjForm({ ...subjForm, credits: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("curriculum.lectureHours")}</Label>
                  <Input
                    type="number" min={0}
                    value={subjForm.lecture_hours}
                    onChange={(e) => setSubjForm({ ...subjForm, lecture_hours: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("curriculum.seminarHours")}</Label>
                  <Input
                    type="number" min={0}
                    value={subjForm.seminar_hours}
                    onChange={(e) => setSubjForm({ ...subjForm, seminar_hours: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("curriculum.labHours")}</Label>
                  <Input
                    type="number" min={0}
                    value={subjForm.lab_hours}
                    onChange={(e) => setSubjForm({ ...subjForm, lab_hours: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("curriculum.srsHours")}</Label>
                  <Input
                    type="number" min={0}
                    value={subjForm.srs_hours}
                    onChange={(e) => setSubjForm({ ...subjForm, srs_hours: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 items-end">
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("curriculum.weeks")}</Label>
                  <Input
                    type="number" min={1}
                    value={subjForm.weeks}
                    onChange={(e) => setSubjForm({ ...subjForm, weeks: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("curriculum.examType")}</Label>
                  <Select value={subjForm.exam_type} onValueChange={(v) => setSubjForm({ ...subjForm, exam_type: v as ExamType })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EXAM_TYPES.map((x) => <SelectItem key={x} value={x}>{labels.examType(x)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="rounded-md border bg-muted/40 px-3 py-2">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide">{t("curriculum.totalHours")}</div>
                  <div className="text-lg font-semibold font-mono">{subjFormTotal}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="elective"
                  checked={subjForm.is_elective}
                  onCheckedChange={(v) => setSubjForm({ ...subjForm, is_elective: v === true })}
                />
                <Label htmlFor="elective" className="cursor-pointer">{t("curriculum.elective")}</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSubjOpen(false)}>{t("common.cancel")}</Button>
              <Button onClick={saveSubj} className="bg-gradient-primary">{t("common.save")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ============== LIST VIEW ==============
  return (
    <div className="space-y-4 max-w-7xl">
      <PageHeader
        title={t("curriculum.title")}
        actions={
          <Button onClick={openPlan} className="bg-gradient-primary">
            <Plus className="h-4 w-4 mr-2" />{t("curriculum.addPlan")}
          </Button>
        }
      />
      <Card>
        <CardContent className="pt-6">
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("curriculum.planName")}</TableHead>
                  <TableHead>{t("nav.faculties")}</TableHead>
                  <TableHead className="text-center">{t("students.admissionYear")}</TableHead>
                  <TableHead className="text-center">{t("students.course")}</TableHead>
                  <TableHead>{t("students.studyForm")}</TableHead>
                  <TableHead className="text-center">{t("curriculum.totalCredits")}</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                ) : plans.length === 0 ? (
                  <TableRow><TableCell colSpan={8}><EmptyState /></TableCell></TableRow>
                ) : plans.map((p) => (
                  <TableRow key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => openEditor(p)}>
                    <TableCell className="font-medium flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      {p.name}
                    </TableCell>
                    <TableCell className="text-sm">{facName(p.faculty_id)}</TableCell>
                    <TableCell className="text-center font-mono text-xs">{p.admission_year}</TableCell>
                    <TableCell className="text-center font-mono">{p.course}</TableCell>
                    <TableCell className="text-sm">{labels.studyForm(p.study_form)}</TableCell>
                    <TableCell className="text-center font-mono font-semibold">{p.total_credits}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusBadge(p.status)}>
                        {labels.curriculumStatus(p.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" onClick={() => openPlanEdit(p)} disabled={p.status !== "draft"}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => removePlan(p)} className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingPlan ? t("common.edit") : t("common.create")} — {t("curriculum.title")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t("curriculum.planName")} *</Label>
              <Input value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("nav.faculties")} *</Label>
              <Select value={planForm.faculty_id} onValueChange={(v) => setPlanForm({ ...planForm, faculty_id: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {faculties.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{i18n.language === "ru" ? f.name_ru : f.name_tg}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>{t("students.admissionYear")} *</Label>
                <Input
                  type="number"
                  value={planForm.admission_year}
                  onChange={(e) => setPlanForm({ ...planForm, admission_year: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("students.course")} *</Label>
                <Input
                  type="number" min={1} max={6}
                  value={planForm.course}
                  onChange={(e) => setPlanForm({ ...planForm, course: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("students.studyForm")}</Label>
                <Select value={planForm.study_form} onValueChange={(v) => setPlanForm({ ...planForm, study_form: v as StudyForm })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STUDY_FORMS.map((x) => <SelectItem key={x} value={x}>{labels.studyForm(x)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={savePlan} className="bg-gradient-primary">{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
