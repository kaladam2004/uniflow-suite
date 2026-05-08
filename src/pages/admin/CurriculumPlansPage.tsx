import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { 
  Plus, Edit, Trash2, ChevronLeft, CheckCircle2, Archive, 
  FileText, Search, LayoutGrid, Target, Clock, Star, 
  BookOpen, Users, Calendar, ArrowUpRight, Zap, 
  ShieldCheck, Info, Building2, Layers, 
  Activity, GraduationCap, Microscope, Loader2,
  CalendarDays, Award, FileCheck, List
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SmartBadge, useConfirm } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { STUDY_FORMS, useEnumLabels, EXAM_TYPES } from "@/lib/enums";
import type { Database } from "@/integrations/supabase/types";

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

export default function CurriculumPlansPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { confirm, dialog } = useConfirm();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const [planOpen, setPlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [planForm, setPlanForm] = useState({ name: "", faculty_id: "", admission_year: new Date().getFullYear(), course: 1, study_form: "full_time" as StudyForm });
  const [savingPlan, setSavingPlan] = useState(false);

  // Editor View
  const [activePlan, setActivePlan] = useState<Plan | null>(null);
  const [items, setItems] = useState<CurSubject[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  const [subjOpen, setSubjOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CurSubject | null>(null);
  const [subjForm, setSubjForm] = useState({ subject_id: "", semester_number: 1, credits: 3, lecture_hours: 0, seminar_hours: 0, lab_hours: 0, srs_hours: 0, weeks: 18, exam_type: "exam" as ExamType, is_elective: false });
  const [savingSubj, setSavingSubj] = useState(false);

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
    } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const loadItems = async (planId: string) => {
    setItemsLoading(true);
    const { data, error } = await supabase.from("curriculum_subjects").select("*").eq("curriculum_plan_id", planId).order("semester_number");
    if (!error) setItems((data ?? []) as CurSubject[]);
    setItemsLoading(false);
  };

  const openPlanCreate = () => {
    setEditingPlan(null);
    setPlanForm({ name: "", faculty_id: faculties[0]?.id || "", admission_year: new Date().getFullYear(), course: 1, study_form: "full_time" });
    setPlanOpen(true);
  };

  const openPlanEdit = (e: React.MouseEvent, p: Plan) => {
    e.stopPropagation();
    setEditingPlan(p);
    setPlanForm({ name: p.name, faculty_id: p.faculty_id, admission_year: p.admission_year, course: p.course, study_form: p.study_form });
    setPlanOpen(true);
  };

  const savePlan = async () => {
    if (!planForm.name || !planForm.faculty_id) return toast.error("Маълумотро пурра кунед");
    setSavingPlan(true);
    try {
      const { error } = editingPlan ? await supabase.from("curriculum_plans").update(planForm).eq("id", editingPlan.id) : await supabase.from("curriculum_plans").insert({ ...planForm, status: "draft" });
      if (error) throw error;
      toast.success("Нақша сабт шуд"); setPlanOpen(false); void load();
    } catch (e: any) { toast.error(e.message); } finally { setSavingPlan(false); }
  };

  const removePlan = async (e: React.MouseEvent, p: Plan) => {
    e.stopPropagation();
    const ok = await confirm({ title: "Нест кардан", description: `Оё шумо боварӣ доред?` });
    if (!ok) return;
    const { error } = await supabase.from("curriculum_plans").update({ deleted_at: new Date().toISOString() }).eq("id", p.id);
    if (!error) { toast.success("Нест шуд"); void load(); }
  };

  const setPlanStatus = async (p: Plan, status: CurriculumStatus) => {
    const ok = await confirm({ title: "Тағйири статус", description: `Оё шумо мехоҳед статусро ба "${labels.curriculumStatus(status)}" тағйир диҳед?` });
    if (!ok) return;
    const patch: any = { status };
    if (status === "approved") patch.approved_at = new Date().toISOString();
    const { error } = await supabase.from("curriculum_plans").update(patch).eq("id", p.id);
    if (!error) { toast.success("Статус иваз шуд"); void load(); if (activePlan?.id === p.id) setActivePlan({ ...activePlan, status }); }
  };

  const saveSubj = async () => {
    if (!activePlan || !subjForm.subject_id) return toast.error("Фанро интихоб кунед");
    setSavingSubj(true);
    try {
      const totalHours = subjForm.lecture_hours + subjForm.seminar_hours + subjForm.lab_hours + subjForm.srs_hours;
      const payload = { curriculum_plan_id: activePlan.id, ...subjForm, total_hours: totalHours };
      const { error } = editingItem ? await supabase.from("curriculum_subjects").update(payload).eq("id", editingItem.id) : await supabase.from("curriculum_subjects").insert(payload);
      if (error) throw error;
      setSubjOpen(false); await loadItems(activePlan.id); void load(); toast.success("Сабт шуд");
    } catch (e: any) { toast.error(e.message); } finally { setSavingSubj(false); }
  };

  const removeSubj = async (it: CurSubject) => {
    const ok = await confirm({ title: "Нест кардан", description: "Боварӣ доред?" });
    if (!ok) return;
    const { error } = await supabase.from("curriculum_subjects").delete().eq("id", it.id);
    if (!error) { await loadItems(activePlan!.id); void load(); toast.success("Нест шуд"); }
  };

  const filteredPlans = plans.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const groupedItems = useMemo(() => {
    const map = new Map<number, CurSubject[]>();
    items.forEach(it => { const arr = map.get(it.semester_number) ?? []; arr.push(it); map.set(it.semester_number, arr); });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [items]);

  // ================= EDITOR VIEW =================
  if (activePlan) {
    const isLocked = activePlan.status !== "draft";
    return (
      <div className="premium-page animate-in fade-in slide-in-from-left-4 duration-500">
        {dialog}
        <div className="max-w-[1600px] mx-auto px-6 space-y-8 pb-20">
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white/40 backdrop-blur-xl p-8 rounded-[3rem] border border-white shadow-sm">
             <div className="flex items-center gap-6">
                <Button variant="ghost" onClick={() => setActivePlan(null)} className="w-12 h-12 rounded-2xl bg-white shadow-sm text-slate-400 hover:text-indigo-600 border border-slate-100"><ChevronLeft className="h-6 w-6" /></Button>
                <div>
                   <div className="flex items-center gap-3 mb-1.5">
                      <h2 className="text-2xl font-black text-slate-900 tracking-tight">{activePlan.name}</h2>
                      <SmartBadge variant={activePlan.status === 'approved' ? 'success' : activePlan.status === 'draft' ? 'warning' : 'neutral'} className="text-[9px] font-black uppercase tracking-widest px-3 py-1">{labels.curriculumStatus(activePlan.status)}</SmartBadge>
                   </div>
                   <p className="text-xs font-bold text-slate-400 flex items-center gap-4">
                      <Building2 className="h-4 w-4 text-indigo-500" /> {facName(activePlan.faculty_id)} • <CalendarDays className="h-4 w-4 text-indigo-500" /> {activePlan.admission_year} • <GraduationCap className="h-4 w-4 text-indigo-500" /> Курси {activePlan.course}
                   </p>
                </div>
             </div>
             <div className="flex items-center gap-3">
                {activePlan.status === 'draft' && (
                  <Button onClick={() => setPlanStatus(activePlan, 'approved')} className="h-12 px-8 rounded-2xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest bg-emerald-600 hover:bg-emerald-700 text-white border-none transition-all"><CheckCircle2 className="h-4 w-4" /> Тасдиқ кардан</Button>
                )}
                <Button onClick={() => { setEditingItem(null); setSubjForm({subject_id:subjects[0]?.id||"", semester_number:1, credits:3, lecture_hours:0, seminar_hours:0, lab_hours:0, srs_hours:0, weeks:18, exam_type:"exam", is_elective:false}); setSubjOpen(true); }} disabled={isLocked} className="h-12 px-8 rounded-2xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest bg-indigo-600 hover:bg-indigo-700 text-white border-none transition-all"><Plus className="h-4 w-4" /> Фанни нав</Button>
             </div>
          </div>

          <div className="space-y-10">
            {itemsLoading ? (
              <div className="grid grid-cols-1 gap-6">{Array.from({length:3}).map((_,i)=><Skeleton key={i} className="h-48 rounded-[3rem]" />)}</div>
            ) : groupedItems.length === 0 ? (
              <div className="py-24 text-center space-y-6 bg-white/40 rounded-[3rem] border border-dashed border-slate-200">
                 <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><FileText className="h-10 w-10" /></div>
                 <p className="text-slate-400 font-bold italic text-sm">Фанҳо ҳанӯз илова нашудаанд.</p>
              </div>
            ) : (
              groupedItems.map(([sem, list]) => (
                <div key={sem} className="space-y-4">
                  <div className="flex items-center gap-4 px-8">
                     <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-black text-xs">{sem}</div>
                     <h3 className="text-sm font-black text-slate-800 tracking-tight">Семестри {sem}</h3>
                     <div className="h-px flex-1 bg-slate-100" />
                     <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{list.length} Фан • {list.reduce((a,it)=>a+Number(it.credits),0)} Кредит</span>
                  </div>
                  <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/20 overflow-hidden">
                     <Table>
                        <TableHeader className="bg-slate-50/50">
                           <TableRow className="hover:bg-transparent border-none">
                              <TableHead className="text-[10px] font-black uppercase text-slate-400 px-8">Фан</TableHead>
                              <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Кредит</TableHead>
                              <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Лек.</TableHead>
                              <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Сем.</TableHead>
                              <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Лаб.</TableHead>
                              <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">СРС</TableHead>
                              <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Ҳафта</TableHead>
                              <TableHead className="text-[10px] font-black uppercase text-slate-400">Намуди имтиҳон</TableHead>
                              <TableHead className="text-right px-8">Амал</TableHead>
                           </TableRow>
                        </TableHeader>
                        <TableBody>
                           {list.map(it => {
                             const s = subjects.find(x=>x.id===it.subject_id);
                             return (
                               <TableRow key={it.id} className="hover:bg-slate-50 transition-all">
                                  <TableCell className="px-8 font-bold text-xs">
                                     <div className="flex flex-col">
                                        <span className="text-[8px] font-black text-indigo-600 mb-1">{s?.code}</span>
                                        <span>{i18n.language === 'ru' ? s?.name_ru : s?.name_tg}</span>
                                        {it.is_elective && <span className="text-[8px] text-amber-600 uppercase font-black mt-1 tracking-widest">Интихобӣ</span>}
                                     </div>
                                  </TableCell>
                                  <TableCell className="text-center font-black text-indigo-600">{it.credits}</TableCell>
                                  <TableCell className="text-center font-bold text-slate-500">{it.lecture_hours}</TableCell>
                                  <TableCell className="text-center font-bold text-slate-500">{it.seminar_hours}</TableCell>
                                  <TableCell className="text-center font-bold text-slate-500">{it.lab_hours}</TableCell>
                                  <TableCell className="text-center font-bold text-slate-500">{it.srs_hours}</TableCell>
                                  <TableCell className="text-center font-bold text-slate-500">{it.weeks}</TableCell>
                                  <TableCell className="text-xs font-bold">{labels.examType(it.exam_type)}</TableCell>
                                  <TableCell className="text-right px-8">
                                     <div className="flex justify-end gap-1">
                                        <Button variant="ghost" size="icon" onClick={() => { setEditingItem(it); setSubjForm({subject_id:it.subject_id, semester_number:it.semester_number, credits:Number(it.credits), lecture_hours:it.lecture_hours, seminar_hours:it.seminar_hours, lab_hours:it.lab_hours, srs_hours:it.srs_hours, weeks:it.weeks, exam_type:it.exam_type, is_elective:it.is_elective}); setSubjOpen(true); }} disabled={isLocked} className="h-8 w-8 rounded-lg hover:bg-indigo-50 hover:text-indigo-600"><Edit className="h-4 w-4" /></Button>
                                        <Button variant="ghost" size="icon" onClick={() => removeSubj(it)} disabled={isLocked} className="h-8 w-8 rounded-lg hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></Button>
                                     </div>
                                  </TableCell>
                               </TableRow>
                             );
                           })}
                        </TableBody>
                     </Table>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Subj Form Dialog */}
        <Dialog open={subjOpen} onOpenChange={setSubjOpen}>
          <DialogContent className="max-w-xl p-0 overflow-hidden rounded-[3rem] border-none shadow-2xl bg-white outline-none">
             <div className="p-10 bg-indigo-500/5 border-b border-indigo-500/10 flex flex-col items-center text-center gap-4">
                <div className="w-16 h-16 rounded-[24px] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/20"><Plus className="h-8 w-8" /></div>
                <DialogTitle className="text-xl font-black text-slate-900">{editingItem ? "Таҳрири Фан" : "Иловаи Фан ба Нақша"}</DialogTitle>
             </div>
             <div className="p-8 space-y-6">
                <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Фанни таълимӣ</Label>
                   <Select value={subjForm.subject_id} onValueChange={(v) => setSubjForm({ ...subjForm, subject_id: v })}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl border-none shadow-2xl p-1">{subjects.map(s => <SelectItem key={s.id} value={s.id} className="rounded-lg font-bold py-3">{s.code} — {s.name_tg}</SelectItem>)}</SelectContent>
                   </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Семестр</Label><Input type="number" value={subjForm.semester_number} onChange={(e) => setSubjForm({ ...subjForm, semester_number: Number(e.target.value) })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs text-center" /></div>
                   <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Кредит</Label><Input type="number" step="0.5" value={subjForm.credits} onChange={(e) => setSubjForm({ ...subjForm, credits: Number(e.target.value) })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs text-center" /></div>
                </div>
                <div className="grid grid-cols-4 gap-3">
                   {[{l:"Лек.", k:"lecture_hours"}, {l:"Сем.", k:"seminar_hours"}, {l:"Лаб.", k:"lab_hours"}, {l:"СРС", k:"srs_hours"}].map(h => (
                      <div key={h.k} className="space-y-1.5"><Label className="text-[8px] font-black uppercase text-slate-400 text-center block">{h.l}</Label><Input type="number" value={(subjForm as any)[h.k]} onChange={(e) => setSubjForm({ ...subjForm, [h.k]: Number(e.target.value) })} className="h-10 rounded-lg bg-slate-50 border-none font-black text-xs text-center" /></div>
                   ))}
                </div>
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Ҳафтаҳо</Label><Input type="number" value={subjForm.weeks} onChange={(e) => setSubjForm({ ...subjForm, weeks: Number(e.target.value) })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs text-center" /></div>
                   <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Намуди имтиҳон</Label>
                      <Select value={subjForm.exam_type} onValueChange={(v) => setSubjForm({ ...subjForm, exam_type: v as ExamType })}>
                         <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4"><SelectValue /></SelectTrigger>
                         <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                            {EXAM_TYPES.map(x => <SelectItem key={x} value={x} className="rounded-lg font-bold py-3">{labels.examType(x)}</SelectItem>)}
                         </SelectContent>
                      </Select>
                   </div>
                </div>
                <div className="flex items-center gap-2 px-2">
                   <Checkbox id="elective" checked={subjForm.is_elective} onCheckedChange={(v) => setSubjForm({ ...subjForm, is_elective: v === true })} />
                   <Label htmlFor="elective" className="text-xs font-bold cursor-pointer">Фанни интихобӣ (Elective)</Label>
                </div>
             </div>
             <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3">
                <Button variant="ghost" onClick={() => setSubjOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">Бекор</Button>
                <Button onClick={saveSubj} disabled={savingSubj} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-indigo-600 text-white flex-1">{savingSubj ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}</Button>
             </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ================= LIST VIEW =================
  return (
    <div className="premium-page animate-in fade-in duration-500 pb-20">
      {dialog}
      <div className="max-w-[1440px] mx-auto px-6 space-y-8">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
           <div className="flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-500/10"><Layers className="h-8 w-8" /></div>
              <div>
                 <h1 className="text-3xl font-black tracking-tight text-slate-900 leading-none">Нақшаҳои таълимӣ</h1>
                 <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-indigo-500" /> Curriculum Plans Management
                 </p>
              </div>
           </div>
           
           <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-3xl border border-white shadow-sm overflow-x-auto no-scrollbar">
              <div className="relative group shrink-0">
                 <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                 <Input placeholder="Ҷустуҷӯ..." className="h-10 pl-11 w-[200px] rounded-xl bg-white border-none shadow-none font-bold text-xs" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="h-10 p-1 bg-slate-100/50 rounded-xl flex items-center gap-1">
                 <Button variant="ghost" size="icon" onClick={() => setViewMode("grid")} className={cn("h-8 w-8 rounded-lg", viewMode === 'grid' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400")}><LayoutGrid className="h-4 w-4" /></Button>
                 <Button variant="ghost" size="icon" onClick={() => setViewMode("table")} className={cn("h-8 w-8 rounded-lg", viewMode === 'table' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-400")}><List className="h-4 w-4" /></Button>
              </div>
              <Button onClick={openPlanCreate} className="h-10 px-8 rounded-xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest bg-indigo-600 hover:bg-indigo-700 text-white border-none transition-all shrink-0"><Plus className="h-4 w-4" /> Нақшаи Нав</Button>
           </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-4 gap-4">{Array.from({length:8}).map((_,i)=><Skeleton key={i} className="h-48 rounded-[2.5rem]" />)}</div>
        ) : filteredPlans.length === 0 ? (
          <div className="py-24 text-center space-y-6 bg-white/40 rounded-[3rem] border border-dashed border-slate-200">
             <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><Archive className="h-10 w-10" /></div>
             <p className="text-slate-400 font-bold italic text-sm">Нақшаҳои таълимӣ ёфт нашуданд.</p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
             {filteredPlans.map(p => (
               <div key={p.id} onClick={() => { setActivePlan(p); loadItems(p.id); }} className="group relative h-48 rounded-[2.5rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-indigo-500/20 transition-all duration-500 cursor-pointer overflow-hidden">
                  <div className={cn("absolute left-0 top-0 bottom-0 w-1.5 transition-colors", p.status === 'approved' ? "bg-emerald-500/20 group-hover:bg-emerald-500" : p.status === 'draft' ? "bg-amber-500/20 group-hover:bg-amber-500" : "bg-slate-300/20 group-hover:bg-slate-400")} />
                  <div className="p-6 pl-8 flex flex-col h-full">
                     <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 text-indigo-600 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm"><FileText className="h-5 w-5" /></div>
                        <div className="flex items-center gap-1">
                           <Button variant="ghost" size="icon" onClick={(e) => openPlanEdit(e, p)} disabled={p.status !== 'draft'} className="h-7 w-7 rounded-lg bg-slate-50 text-slate-300 hover:text-indigo-600"><Edit className="h-3.5 w-3.5" /></Button>
                           <Button variant="ghost" size="icon" onClick={(e) => removePlan(e, p)} className="h-7 w-7 rounded-lg bg-slate-50 text-slate-300 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                     </div>
                     <div className="flex-1">
                        <h3 className="text-[13px] font-black text-slate-900 leading-snug group-hover:text-indigo-600 transition-colors line-clamp-2">{p.name}</h3>
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mt-1.5 line-clamp-1">{facName(p.faculty_id)}</p>
                     </div>
                     <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                        <div className="flex items-center gap-3">
                           <div className="flex items-center gap-1"><Calendar className="h-3 w-3 text-indigo-500" /><span className="text-[9px] font-black text-slate-700">{p.admission_year}</span></div>
                           <div className="flex items-center gap-1 text-indigo-600 font-black text-[9px]">{p.total_credits} Cr</div>
                        </div>
                        <SmartBadge variant={p.status === 'approved' ? 'success' : p.status === 'draft' ? 'warning' : 'neutral'} className="text-[6px] px-1.5 py-0 uppercase tracking-widest font-black">{labels.curriculumStatus(p.status)}</SmartBadge>
                     </div>
                  </div>
               </div>
             ))}
          </div>
        ) : (
          <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/20 overflow-hidden">
             <Table>
                <TableHeader className="bg-slate-50/50">
                   <TableRow className="hover:bg-transparent border-none">
                      <TableHead className="text-[10px] font-black uppercase text-slate-400 px-8 py-5">Номи Нақша</TableHead>
                      <TableHead className="text-[10px] font-black uppercase text-slate-400">Факултет</TableHead>
                      <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Курс</TableHead>
                      <TableHead className="text-[10px] font-black uppercase text-slate-400 text-center">Сол</TableHead>
                      <TableHead className="text-[10px] font-black uppercase text-slate-400">Статус</TableHead>
                      <TableHead className="text-right px-8">Амал</TableHead>
                   </TableRow>
                </TableHeader>
                <TableBody>
                   {filteredPlans.map(p => (
                      <TableRow key={p.id} onClick={() => { setActivePlan(p); loadItems(p.id); }} className="group cursor-pointer hover:bg-slate-50/50 transition-all border-slate-50">
                         <TableCell className="px-8 py-5 text-xs font-black text-slate-900 group-hover:text-indigo-600">{p.name}</TableCell>
                         <TableCell className="text-xs font-bold text-slate-500">{facName(p.faculty_id)}</TableCell>
                         <TableCell className="text-center text-xs font-black">{p.course}</TableCell>
                         <TableCell className="text-center text-xs font-bold text-slate-400">{p.admission_year}</TableCell>
                         <TableCell><SmartBadge variant={p.status === 'approved' ? 'success' : p.status === 'draft' ? 'warning' : 'neutral'} className="text-[8px] font-black uppercase tracking-widest">{labels.curriculumStatus(p.status)}</SmartBadge></TableCell>
                         <TableCell className="text-right px-8" onClick={e => e.stopPropagation()}>
                            <div className="flex justify-end gap-1">
                               <Button variant="ghost" size="icon" onClick={(e) => openPlanEdit(e, p)} disabled={p.status !== 'draft'} className="h-8 w-8 rounded-lg hover:bg-white hover:text-indigo-600 transition-all"><Edit className="h-4 w-4" /></Button>
                               <Button variant="ghost" size="icon" onClick={(e) => removePlan(e, p)} className="h-8 w-8 rounded-lg hover:bg-white hover:text-rose-600 transition-all"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                         </TableCell>
                      </TableRow>
                   ))}
                </TableBody>
             </Table>
          </div>
        )}
      </div>

      {/* Plan Form Dialog */}
      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
         <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl bg-white outline-none">
            <div className="p-10 bg-indigo-500/5 border-b border-indigo-500/10 flex flex-col items-center text-center gap-4">
               <div className="w-16 h-16 rounded-[24px] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/20 transform rotate-3"><Plus className="h-8 w-8" /></div>
               <DialogTitle className="text-lg font-black text-slate-900">{editingPlan ? "Таҳрири Нақша" : "Нақшаи Нав"}</DialogTitle>
            </div>
            <div className="p-8 space-y-5">
               <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Номи нақша</Label><Input value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4" /></div>
               <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Факултет</Label>
                  <Select value={planForm.faculty_id} onValueChange={(v) => setPlanForm({ ...planForm, faculty_id: v })}>
                     <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-4"><SelectValue /></SelectTrigger>
                     <SelectContent className="rounded-xl border-none shadow-2xl p-1">{faculties.map(f => <SelectItem key={f.id} value={f.id} className="rounded-lg font-bold py-3">{f.name_tg}</SelectItem>)}</SelectContent>
                  </Select>
               </div>
               <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Соли қабул</Label><Input type="number" value={planForm.admission_year} onChange={(e) => setPlanForm({ ...planForm, admission_year: Number(e.target.value) })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs text-center" /></div>
                  <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Курс</Label><Input type="number" value={planForm.course} onChange={(e) => setPlanForm({ ...planForm, course: Number(e.target.value) })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs text-center" /></div>
                  <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5">Шакл</Label>
                     <Select value={planForm.study_form} onValueChange={(v) => setPlanForm({ ...planForm, study_form: v as StudyForm })}>
                        <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs px-2"><SelectValue /></SelectTrigger>
                        <SelectContent className="rounded-xl border-none shadow-2xl p-1">{STUDY_FORMS.map(x => <SelectItem key={x} value={x} className="rounded-lg font-bold py-3">{labels.studyForm(x)}</SelectItem>)}</SelectContent>
                     </Select>
                  </div>
               </div>
            </div>
            <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3">
               <Button variant="ghost" onClick={() => setPlanOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">Бекор</Button>
               <Button onClick={savePlan} disabled={savingPlan} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-indigo-600 text-white flex-1">{savingPlan ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}</Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
    </div>
  );

  function facName(id: string) { const f = faculties.find(x => x.id === id); return f ? (i18n.language === "ru" ? f.name_ru : f.name_tg) : "—"; }
}
