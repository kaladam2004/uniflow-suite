import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  BookOpen, Search, Layers, CheckCircle2, Clock, AlertCircle,
  ChevronRight, Plus, Download, BookMarked, GraduationCap,
  Calendar, Book, Loader2, Check, X,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

interface CurriculumPlan {
  id: string; name: string; study_form: string; course: number;
  total_credits: number; status: string; faculty_id: string;
  admission_year: number; created_at: string; subjects_count: number;
}
interface CurriculumSubject {
  id: string; subject_id: string; semester_number: number; credits: number;
  lecture_hours: number; seminar_hours: number; lab_hours: number; srs_hours: number;
  exam_type: string; is_elective: boolean;
  subject: { name_tg: string; code: string };
}

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string }> = {
  approved: { label: "Тасдиқшуда", bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  draft:    { label: "Лоиҳа",       bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)"  },
  archived: { label: "Бойгонӣ",     bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};
const STUDY_FORM_LABEL: Record<string, string> = { full_time: "Рӯзона", part_time: "Ғоибона", evening: "Шабона", distance: "Фосилавӣ" };

function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
}
function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function DeanCurriculumPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [plans, setPlans] = useState<CurriculumPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");

  const [selectedPlan, setSelectedPlan] = useState<CurriculumPlan | null>(null);
  const [subjects, setSubjects] = useState<CurriculumSubject[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: "", study_form: "full_time", course: "1", total_credits: "240", admission_year: String(new Date().getFullYear()) });
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (facultyId) void fetchPlans(); }, [facultyId]);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const { data: plansData, error } = await supabase
        .from("curriculum_plans")
        .select("id, name, study_form, course, total_credits, status, faculty_id, admission_year, created_at")
        .eq("faculty_id", facultyId!).is("deleted_at", null).order("created_at", { ascending: false });
      if (error) throw error;

      const enriched = await Promise.all((plansData ?? []).map(async (p) => {
        const { count } = await supabase.from("curriculum_subjects").select("*", { count: "exact", head: true }).eq("curriculum_plan_id", p.id);
        return { ...p, subjects_count: count ?? 0 };
      }));
      setPlans(enriched);
    } catch (e) {
      toast.error(e instanceof Error ? `Хатогӣ: ${e.message}` : "Хатогӣ");
    } finally { setLoading(false); }
  };

  const fetchSubjects = async (planId: string) => {
    try {
      setSubjectsLoading(true);
      const { data, error } = await supabase
        .from("curriculum_subjects")
        .select("id, subject_id, semester_number, credits, lecture_hours, seminar_hours, lab_hours, srs_hours, exam_type, is_elective, subject:subjects(name_tg, code)")
        .eq("curriculum_plan_id", planId).order("semester_number");
      if (error) throw error;
      setSubjects((data ?? []) as unknown as CurriculumSubject[]);
    } catch (e) {
      toast.error(e instanceof Error ? `Хатогӣ: ${e.message}` : "Хатогӣ");
    } finally { setSubjectsLoading(false); }
  };

  const handleOpenDetail = (plan: CurriculumPlan) => { setSelectedPlan(plan); void fetchSubjects(plan.id); };

  const createPlan = async () => {
    if (!form.name.trim() || !facultyId) { toast.error("Номи нақшаро дохил кунед"); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from("curriculum_plans").insert({
        name: form.name.trim(), faculty_id: facultyId, study_form: form.study_form as "full_time" | "part_time" | "evening" | "distance",
        course: +form.course, total_credits: +form.total_credits, admission_year: +form.admission_year, status: "draft",
      });
      if (error) throw error;
      toast.success("Нақшаи нав сохта шуд");
      setCreateOpen(false);
      setForm({ name: "", study_form: "full_time", course: "1", total_credits: "240", admission_year: String(new Date().getFullYear()) });
      void fetchPlans();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setSaving(false); }
  };

  const exportPlans = () => {
    const rows = [["Ном", "Шакли таҳсил", "Курс", "Кредит", "Ҳолат", "Соли қабул"],
      ...filteredPlans.map((p) => [p.name, STUDY_FORM_LABEL[p.study_form] ?? p.study_form, p.course, p.total_credits, STATUS_STYLE[p.status]?.label ?? p.status, p.admission_year])];
    downloadCsv("naqshahoi-taelimi.csv", toCsv(rows));
  };

  const exportSubjects = () => {
    if (!selectedPlan) return;
    const rows = [["Семестр", "Фан", "Код", "Кредит", "Лексия", "Семинар", "Лаб.", "СРС", "Санҷиш"],
      ...subjects.map((s) => [s.semester_number, s.subject.name_tg, s.subject.code, s.credits, s.lecture_hours, s.seminar_hours, s.lab_hours, s.srs_hours, s.exam_type])];
    downloadCsv(`${selectedPlan.name}.csv`, toCsv(rows));
  };

  const filteredPlans = useMemo(() => plans.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    const matchesCourse = courseFilter === "all" || String(p.course) === courseFilter;
    return matchesSearch && matchesStatus && matchesCourse;
  }), [plans, search, statusFilter, courseFilter]);

  const stats = useMemo(() => ({
    total: plans.length,
    approved: plans.filter((p) => p.status === "approved").length,
    draft: plans.filter((p) => p.status === "draft").length,
    archived: plans.filter((p) => p.status === "archived").length,
  }), [plans]);

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Нақшаҳои таълимӣ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Нақшаҳои таълимии факултет ва тақсимоти кредитҳо аз рӯи курсҳо</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportPlans} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl"><Download className="h-3.5 w-3.5" />Экспорт</Button>
          <Button size="sm" onClick={() => setCreateOpen(true)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl"><Plus className="h-3.5 w-3.5" />Нақшаи нав</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: BookMarked, label: "Ҷамъи нақшаҳо", value: stats.total },
          { icon: CheckCircle2, label: "Тасдиқшуда", value: stats.approved, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: Clock, label: "Лоиҳа", value: stats.draft, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { icon: AlertCircle, label: "Бойгонӣ", value: stats.archived, color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg ?? "hsl(258 83% 58% / 0.12)" }}>
              <s.icon style={{ width: 16, height: 16, color: s.color ?? "hsl(258 76% 50%)" }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{loading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ҷустуҷӯ бо номи нақша..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
          </div>
        </div>
        <Select value={courseFilter} onValueChange={setCourseFilter}>
          <SelectTrigger className="h-9 w-[140px] rounded-xl text-[12.5px]"><SelectValue placeholder="Курс" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама курсҳо</SelectItem>{[1,2,3,4,5].map((c) => <SelectItem key={c} value={String(c)}>{c}-курс</SelectItem>)}</SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-[160px] rounded-xl text-[12.5px]"><SelectValue placeholder="Ҳолат" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама ҳолатҳо</SelectItem>{Object.entries(STATUS_STYLE).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}</div>
      ) : filteredPlans.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <BookOpen className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Нақша ёфт нашуд</p>
          {(search || statusFilter !== "all" || courseFilter !== "all") && (
            <Button variant="outline" size="sm" onClick={() => { setSearch(""); setStatusFilter("all"); setCourseFilter("all"); }} className="rounded-xl text-[12px]">Тоза кардани филтр</Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPlans.map((plan) => {
            const st = STATUS_STYLE[plan.status] ?? { label: plan.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
            return (
              <div key={plan.id} className="group rounded-2xl overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = `0 8px 24px ${st.bg}`; }}
                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = ""; }}
                onClick={() => handleOpenDetail(plan)}>
                <div style={{ height: "3px", background: st.color }} />
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-block text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-lg mb-2" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                      <h4 className="font-bold text-[14px] leading-snug line-clamp-2" style={{ color: "hsl(var(--foreground))" }}>{plan.name}</h4>
                    </div>
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                      <BookOpen className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-3" style={{ borderTop: "1px solid hsl(var(--border))", borderBottom: "1px solid hsl(var(--border))" }}>
                    <div>
                      <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <GraduationCap className="h-3.5 w-3.5" style={{ color: "hsl(258 76% 50%)" }} />
                        <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{STUDY_FORM_LABEL[plan.study_form] ?? plan.study_form}</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Курс</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(258 76% 50%)" }} />
                        <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{plan.course}-курс</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[18px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{plan.total_credits}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-widest ml-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>кредит</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[18px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{plan.subjects_count}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-widest ml-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>фан</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11.5px] font-semibold flex items-center gap-1" style={{ color: "hsl(258 76% 50%)" }}>
                      Тафсилот <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Sheet open={!!selectedPlan} onOpenChange={(o) => !o && setSelectedPlan(null)}>
        <SheetContent className="w-full sm:max-w-3xl overflow-y-auto p-0">
          {selectedPlan && (
            <div className="pb-10">
              <div className="p-6" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <SheetHeader>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-lg" style={{ background: STATUS_STYLE[selectedPlan.status]?.bg, color: STATUS_STYLE[selectedPlan.status]?.color }}>
                      {STATUS_STYLE[selectedPlan.status]?.label ?? selectedPlan.status}
                    </span>
                    <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>· {selectedPlan.course}-курс · {selectedPlan.total_credits} кредит</span>
                  </div>
                  <SheetTitle className="text-[19px] font-bold">{selectedPlan.name}</SheetTitle>
                  <SheetDescription className="text-[12.5px]">Рӯйхати пурраи фанҳо, кредитҳо ва соатҳои таълимӣ дар асоси нақша</SheetDescription>
                </SheetHeader>
              </div>

              <div className="p-6">
                {subjectsLoading ? (
                  <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
                ) : subjects.length === 0 ? (
                  <div className="py-16 text-center">
                    <Book className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Дар ин нақша ягон фан сабт нашудааст</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {[...new Set(subjects.map((s) => s.semester_number))].sort((a, b) => a - b).map((sem) => (
                      <div key={sem} className="space-y-2.5">
                        <div className="flex items-center gap-2">
                          <h5 className="text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5" style={{ color: "hsl(258 76% 50%)" }}>
                            <Calendar className="h-3.5 w-3.5" />Семестри {sem}
                          </h5>
                          <div className="flex-1 h-px" style={{ background: "hsl(var(--border))" }} />
                          <span className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{subjects.filter((s) => s.semester_number === sem).length} фан</span>
                        </div>
                        <div className="space-y-2">
                          {subjects.filter((s) => s.semester_number === sem).map((sub) => (
                            <div key={sub.id} className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                                  <Book className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{sub.subject.name_tg}</span>
                                    {sub.is_elective && <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md" style={{ background: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)" }}>Интихобӣ</span>}
                                  </div>
                                  <p className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{sub.subject.code}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-5 flex-shrink-0">
                                <div className="text-right">
                                  <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Л/С/Лаб/СРС</p>
                                  <p className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{sub.lecture_hours}/{sub.seminar_hours}/{sub.lab_hours}/{sub.srs_hours}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Санҷиш</p>
                                  <p className="text-[11.5px] font-semibold uppercase" style={{ color: "hsl(var(--foreground))" }}>{sub.exam_type}</p>
                                </div>
                                <div className="h-11 w-11 rounded-xl flex flex-col items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.08)" }}>
                                  <span className="text-[15px] font-bold leading-none" style={{ color: "hsl(258 76% 50%)" }}>{sub.credits}</span>
                                  <span className="text-[7px] font-bold uppercase" style={{ color: "hsl(258 76% 50%)" }}>кред.</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-end pt-2">
                      <Button variant="outline" size="sm" onClick={exportSubjects} className="rounded-xl text-[12px] gap-1.5"><Download className="h-3.5 w-3.5" />Экспорти CSV</Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <BookMarked className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">Нақшаи таълимии нав</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ном <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 rounded-xl text-[13px]" placeholder="Нақшаи таълимии ихтисоси..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</Label>
                <Select value={form.study_form} onValueChange={(v) => setForm({ ...form, study_form: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(STUDY_FORM_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Курс</Label>
                <Select value={form.course} onValueChange={(v) => setForm({ ...form, course: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{[1,2,3,4,5,6].map((c) => <SelectItem key={c} value={String(c)}>{c}-курс</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷамъи кредитҳо</Label>
                <Input type="number" value={form.total_credits} onChange={(e) => setForm({ ...form, total_credits: e.target.value })} className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Соли қабул</Label>
                <Input type="number" value={form.admission_year} onChange={(e) => setForm({ ...form, admission_year: e.target.value })} className="h-10 rounded-xl text-[13px]" />
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} className="rounded-xl text-[13px]"><X className="h-4 w-4 mr-1" />Бекор</Button>
            <Button onClick={createPlan} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Сохтан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
