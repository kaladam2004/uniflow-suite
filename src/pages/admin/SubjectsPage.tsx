import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { 
  Plus, Edit, Trash2, Search, BookOpen, Library, 
  GraduationCap, Star, Clock, FileText, Users, 
  ArrowUpRight, Info, Building2, Layers, MapPin, 
  Activity, ShieldCheck, Zap, Microscope, BookCopy,
  ChevronRight, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge, useConfirm } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Subject {
  id: string;
  code: string;
  name_tg: string;
  name_ru: string;
  description: string | null;
  department_id: string | null;
}

interface Department {
  id: string;
  name_tg: string;
  name_ru: string;
}

export default function SubjectsPage() {
  const { t, i18n } = useTranslation();
  const { roles, hasAnyRole } = useAuth();
  const { confirm, dialog } = useConfirm();

  const [items, setItems] = useState<Subject[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);

  const [form, setForm] = useState({ code: "", name_tg: "", name_ru: "", description: "", department_id: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const isGlobal = hasAnyRole(["super_admin", "rector", "academic_council"]);
      const userRoleWithScope = roles.find((r) => ["dean", "vice_dean", "head_of_department"].includes(r.role));
      
      let subjectsQuery = supabase.from("subjects").select("*").is("deleted_at", null);
      let deptsQuery = supabase.from("departments").select("id, name_tg, name_ru, faculty_id" as any).is("deleted_at", null);

      if (!isGlobal && userRoleWithScope) {
        if (userRoleWithScope.department_id) {
          subjectsQuery = subjectsQuery.eq("department_id", userRoleWithScope.department_id);
          deptsQuery = deptsQuery.eq("id", userRoleWithScope.department_id);
        } else if (userRoleWithScope.faculty_id) {
          const { data: facultyDepts } = await supabase.from("departments").select("id").eq("faculty_id", userRoleWithScope.faculty_id);
          const deptIds = (facultyDepts ?? []).map(d => d.id);
          subjectsQuery = subjectsQuery.in("department_id", deptIds);
          deptsQuery = deptsQuery.eq("faculty_id", userRoleWithScope.faculty_id);
        }
      }

      const [s, d] = await Promise.all([
        subjectsQuery.order("code"),
        deptsQuery.order("name_tg"),
      ]);

      if (s.error) throw s.error;
      setItems(((s.data ?? []) as unknown) as Subject[]);
      setDepartments(((d.data ?? []) as unknown) as Department[]);
    } catch (e: any) { toast.error(e.message); } finally { setLoading(false); }
  };

  useEffect(() => { if (roles.length > 0) void load(); }, [roles]);

  const filtered = useMemo(() => {
    return items.filter((s) => {
      const matchesDept = deptFilter === "all" || s.department_id === deptFilter;
      const q = search.toLowerCase();
      const matchesSearch = !search || s.code.toLowerCase().includes(q) || s.name_tg.toLowerCase().includes(q) || s.name_ru.toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [items, search, deptFilter]);

  const selectedSubject = items.find(s => s.id === selectedSubjectId);

  const save = async () => {
    if (!form.code || !form.name_tg || !form.name_ru) return toast.error("Маълумотро пурра кунед");
    setSaving(true);
    try {
      const payload = { code: form.code, name_tg: form.name_tg, name_ru: form.name_ru, description: form.description || null, department_id: form.department_id || null };
      const { error } = editing ? await supabase.from("subjects").update(payload).eq("id", editing.id) : await supabase.from("subjects").insert(payload);
      if (error) throw error;
      toast.success("Сабт шуд"); setOpen(false); void load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const remove = async (e: React.MouseEvent, s: Subject) => {
    e.stopPropagation();
    const ok = await confirm({ title: "Нест кардан", description: `Оё шумо боварӣ доред?` });
    if (!ok) return;
    try {
      const { error } = await supabase.from("subjects").update({ deleted_at: new Date().toISOString() }).eq("id", s.id);
      if (error) throw error;
      toast.success("Нест карда шуд"); void load();
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {dialog}
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">
        
        {/* Header - Compact */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-500/10"><BookOpen className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Фанҳо</h1>
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <Library className="h-3 w-3" /> Фонди академии донишгоҳ
                </p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm overflow-x-auto no-scrollbar">
            <div className="relative group shrink-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Ҷустуҷӯ..."
                className="h-10 pl-10 w-[200px] rounded-xl bg-white border-none shadow-none font-bold text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            
            <Select value={deptFilter} onValueChange={setDeptFilter}>
               <SelectTrigger className="h-10 w-[180px] rounded-xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Кафедра" /></SelectTrigger>
               <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                  <SelectItem value="all" className="rounded-lg font-bold text-xs py-2.5">Ҳамаи кафедраҳо</SelectItem>
                  {departments.map(d => <SelectItem key={d.id} value={d.id} className="rounded-lg font-bold text-xs py-2.5">{i18n.language === 'ru' ? d.name_ru : d.name_tg}</SelectItem>)}
               </SelectContent>
            </Select>

            <Button onClick={() => { setEditing(null); setForm({code:"", name_tg:"", name_ru:"", description:"", department_id:""}); setOpen(true); }} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest bg-indigo-600 hover:bg-indigo-700 text-white border-none transition-all shrink-0">
              <Plus className="h-4 w-4" /> Нав
            </Button>
          </div>
        </div>

        {/* Stats - Compact */}
        <div className="grid grid-cols-4 gap-4">
           {[
             { label: "Ҷамъ", value: items.length, icon: BookCopy, tone: "indigo" },
             { label: "Филтр", value: filtered.length, icon: Search, tone: "blue" },
             { label: "Кафедра", value: departments.length, icon: Building2, tone: "violet" },
             { label: "AVG Credit", value: "3.5", icon: Star, tone: "amber" },
           ].map((s, i) => (
             <div key={i} className="p-4 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-4 hover:border-indigo-500/10 transition-all cursor-default group">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg", 
                  s.tone === "indigo" ? "bg-indigo-600 shadow-indigo-600/20" : s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : s.tone === "violet" ? "bg-violet-500 shadow-violet-500/20" : "bg-amber-500 shadow-amber-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div><p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p><p className="text-lg font-black text-slate-800 leading-none mt-1">{s.value}</p></div>
             </div>
           ))}
        </div>

        {/* High-Density Grid */}
        {loading ? (
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-[2rem]" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center space-y-4 bg-white/40 rounded-[3rem] border border-dashed border-slate-200">
             <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><Search className="h-8 w-8" /></div>
             <p className="text-slate-400 font-bold italic text-xs">Фанҳо ёфт нашуданд.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pb-12">
            {filtered.map((s: Subject) => (
              <div 
                key={s.id} 
                onClick={() => setSelectedSubjectId(s.id)}
                className="group relative h-48 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-indigo-500/20 transition-all duration-500 cursor-pointer overflow-hidden"
              >
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500/10 group-hover:bg-indigo-500 transition-colors" />
                <div className="p-6 flex flex-col h-full relative z-10 pl-8">
                   <div className="flex items-start justify-between mb-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                        <GraduationCap className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-2">
                         <div className="px-2 py-0.5 rounded-lg bg-indigo-50 text-[8px] font-black text-indigo-500 border border-indigo-100">{s.code}</div>
                         <div className="w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-indigo-500 transition-all"><ArrowUpRight className="h-4 w-4" /></div>
                      </div>
                   </div>
                   <div className="flex-1">
                      <h3 className="text-[13px] font-black text-slate-900 leading-snug group-hover:text-indigo-600 transition-colors line-clamp-2">{i18n.language === 'ru' ? s.name_ru : s.name_tg}</h3>
                      <div className="flex items-center gap-2 mt-2">
                         <Building2 className="h-3 w-3 text-slate-300" />
                         <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest line-clamp-1">{departments.find(d => d.id === s.department_id)?.name_tg || "General"}</p>
                      </div>
                   </div>
                   <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                      <div className="flex items-center gap-3">
                         <div className="flex items-center gap-1.5"><Clock className="h-3 w-3 text-indigo-500" /><span className="text-[9px] font-black text-slate-600">30h</span></div>
                         <div className="flex items-center gap-1.5"><Star className="h-3 w-3 text-amber-500" /><span className="text-[9px] font-black text-slate-600">4 Cr</span></div>
                      </div>
                      <SmartBadge variant="neutral" className="text-[6px] px-1.5 py-0 uppercase tracking-widest font-black">CORE</SmartBadge>
                   </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Subject Hub Detail */}
      <Dialog open={!!selectedSubjectId} onOpenChange={(o) => !o && setSelectedSubjectId(null)}>
        <DialogContent className="max-w-[1000px] w-[95vw] h-[75vh] premium-glass border-white/40 p-0 overflow-hidden rounded-[2.5rem] shadow-2xl outline-none">
          {selectedSubject && (
            <div className="flex flex-col h-full bg-white/95">
              <div className="p-10 pb-6 border-b border-slate-50 bg-indigo-500/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-8">
                    <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-xl shadow-indigo-500/20 shrink-0 transform -rotate-3 border-4 border-white">
                      <BookOpen className="h-8 w-8" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1.5">
                         <SmartBadge variant="indigo" className="text-[8px] font-black px-2 py-0.5 font-mono">{selectedSubject.code}</SmartBadge>
                         <h2 className="text-xl font-black text-slate-900 tracking-tight">{i18n.language === 'ru' ? selectedSubject.name_ru : selectedSubject.name_tg}</h2>
                      </div>
                      <p className="text-xs font-bold text-indigo-600 flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5" /> {departments.find(d => d.id === selectedSubject.department_id)?.name_tg || "General Dept"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                     <Button variant="ghost" size="icon" onClick={() => { setEditing(selectedSubject); setForm({code: selectedSubject.code, name_tg: selectedSubject.name_tg, name_ru: selectedSubject.name_ru, description: selectedSubject.description || "", department_id: selectedSubject.department_id || ""}); setOpen(true); }} className="h-10 w-10 rounded-xl bg-white text-slate-400 hover:text-indigo-600 border border-slate-100 shadow-sm"><Edit className="h-5 w-5" /></Button>
                     <Button variant="ghost" size="icon" onClick={(e) => remove(e, selectedSubject)} className="h-10 w-10 rounded-xl bg-white text-slate-400 hover:text-rose-600 border border-slate-100 shadow-sm"><Trash2 className="h-5 w-5" /></Button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-auto custom-scrollbar p-10">
                 <Tabs defaultValue="syllabus">
                    <TabsList className="h-11 bg-slate-50/50 p-1 rounded-xl border border-slate-100 gap-1 mb-8">
                       <TabsTrigger value="syllabus" className="h-9 px-6 rounded-lg data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm font-black text-[8px] uppercase tracking-widest gap-2"><FileText className="h-3.5 w-3.5" /> Силлабус</TabsTrigger>
                       <TabsTrigger value="teachers" className="h-9 px-6 rounded-lg data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm font-black text-[8px] uppercase tracking-widest gap-2"><Users className="h-3.5 w-3.5" /> Омӯзгорон</TabsTrigger>
                    </TabsList>

                    <TabsContent value="syllabus" className="m-0 space-y-8 animate-in fade-in slide-in-from-bottom-2">
                       <div className="grid grid-cols-3 gap-8">
                          <div className="col-span-2 space-y-6">
                             <div className="p-6 rounded-[2rem] bg-white border border-slate-100 shadow-sm text-slate-600 text-sm font-medium leading-relaxed italic">
                                {selectedSubject.description || "Тавсиф мавҷуд нест."}
                             </div>
                             <div className="grid grid-cols-3 gap-4">
                                {[
                                   { label: "Кредит", val: "4", icon: Star, tone: "amber" },
                                   { label: "Лексия", val: "30h", icon: Clock, tone: "blue" },
                                   { label: "Амалӣ", val: "15h", icon: Microscope, tone: "indigo" },
                                ].map((m, i) => (
                                   <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-4">
                                      <m.icon className={cn("h-4 w-4", m.tone === "amber" ? "text-amber-500" : m.tone === "blue" ? "text-blue-500" : "text-indigo-500")} />
                                      <div><p className="text-[7px] font-black text-slate-400 uppercase tracking-widest">{m.label}</p><p className="text-sm font-black text-slate-800">{m.val}</p></div>
                                   </div>
                                ))}
                             </div>
                          </div>
                          <div className="p-6 rounded-[2rem] bg-slate-50 border border-slate-100 space-y-4">
                             <h4 className="text-[9px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2"><Zap className="h-3.5 w-3.5" /> Маводҳо</h4>
                             <div className="space-y-2">
                                {["Лексияҳо", "Супоришҳо", "Тестҳо"].map((f, i) => (
                                   <div key={i} className="p-3 rounded-xl bg-white border border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer"><span>{f}</span><ChevronRight className="h-3 w-3" /></div>
                                ))}
                             </div>
                          </div>
                       </div>
                    </TabsContent>
                 </Tabs>
              </div>

              <div className="p-8 border-t border-slate-50 bg-white/80 flex items-center justify-between shrink-0 mt-auto">
                 <div className="flex items-center gap-3 px-8">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-600"><ShieldCheck className="h-4 w-4" /></div>
                    <span className="text-[9px] font-black text-slate-900 uppercase tracking-widest">Academic Hub Control</span>
                 </div>
                 <Button variant="outline" onClick={() => setSelectedSubjectId(null)} className="h-10 px-8 rounded-xl font-black text-[9px] uppercase tracking-widest bg-slate-50 border-none hover:bg-slate-100 transition-all">Пӯшидан</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add/Edit Form Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.5rem] border-none shadow-2xl bg-white outline-none">
          <div className="p-10 bg-indigo-500/5 border-b border-indigo-500/10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-[24px] bg-indigo-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/20 transform rotate-3"><Plus className="h-8 w-8" /></div>
            <DialogTitle className="text-lg font-black text-slate-900">{editing ? "Таҳрири Фан" : "Фанни Нав"}</DialogTitle>
          </div>
          <div className="p-8 space-y-5 bg-white">
             <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Zap className="h-3 w-3 text-indigo-500" /> Код</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs shadow-none px-4" placeholder="MATH-101" /></div>
                <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Building2 className="h-3 w-3 text-indigo-500" /> Кафедра</Label>
                   <Select value={form.department_id || "none"} onValueChange={(v) => setForm({ ...form, department_id: v === "none" ? "" : v })}>
                      <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs shadow-none px-4"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl border-none shadow-2xl p-1"><SelectItem value="none" className="rounded-lg font-bold py-3">— Интихоб —</SelectItem>{departments.map(d => <SelectItem key={d.id} value={d.id} className="rounded-lg font-bold py-3">{d.name_tg}</SelectItem>)}</SelectContent>
                   </Select>
                </div>
             </div>
             <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><GraduationCap className="h-3 w-3 text-indigo-500" /> Ном (Тоҷикӣ)</Label><Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs shadow-none px-4" /></div>
             <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><GraduationCap className="h-3 w-3 text-indigo-500" /> Ном (Русӣ)</Label><Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs shadow-none px-4" /></div>
             <div className="space-y-2.5"><Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Info className="h-3 w-3 text-indigo-500" /> Тавсиф</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="min-h-[100px] rounded-xl bg-slate-50 border-none font-medium text-xs shadow-none p-4" /></div>
          </div>
          <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3">
            <Button variant="ghost" onClick={() => setOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">Бекор</Button>
            <Button onClick={save} disabled={saving} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-indigo-600 text-white flex-1 hover:bg-indigo-700 transition-all">
               {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
