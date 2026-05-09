import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { 
  Plus, Pencil, Trash2, Search, Library, Loader2, 
  Building2, Users, BookOpen, ExternalLink, 
  ArrowUpRight, Filter, Activity, User, ArrowLeft, X,
  Globe, Zap, Info, ShieldCheck, GraduationCap, Mail
} from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { SmartBadge } from "@/components/smart";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";

const departmentSchema = z.object({
  faculty_id: z.string().min(1, "Факултет"),
  code: z.string().min(1, "Код").max(20),
  name_tg: z.string().min(3, "Ном"),
  name_ru: z.string().min(3, "Ном"),
  description: z.string().optional(),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

export default function DepartmentsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const targetId = searchParams.get("id");
  const basePath = location.pathname.startsWith("/rector") ? "/rector" : "/super-admin";

  const [items, setItems] = useState<any[]>([]);
  const [faculties, setFaculties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: { faculty_id: "", code: "", name_tg: "", name_ru: "", description: "" },
  });

  const load = async () => {
    setLoading(true);
    const [{ data: facs }, { data: depts }] = await Promise.all([
      supabase.from("faculties").select("*").is("deleted_at", null).order("name_tg"),
      supabase.from("departments").select("*, faculties(name_tg, code)").is("deleted_at", null).order("code")
    ]);
    setFaculties(facs ?? []);
    setItems(depts ?? []);
    if (targetId) setSelectedDeptId(targetId);
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const { data: deptIntel, isLoading: intelLoading } = useQuery({
    queryKey: ["dept-intel-iconic", selectedDeptId],
    enabled: !!selectedDeptId,
    queryFn: async () => {
      const [{ data: teachers }, { data: subjects }] = await Promise.all([
        supabase.from("user_roles").select("user_id, profiles(*)").eq("department_id", selectedDeptId!).eq("role", "teacher").is("revoked_at", null),
        supabase.from("subjects").select("*").eq("department_id", selectedDeptId!).is("deleted_at", null)
      ]);
      return { teachers: (teachers ?? []).map((t: any) => ({ ...t.profiles, id: t.user_id })), subjects: subjects ?? [] };
    }
  });

  const onSubmit = async (values: DepartmentFormValues) => {
    setIsSubmitting(true);
    try {
      if (editing) await supabase.from("departments").update(values as any).eq("id", editing.id);
      else await supabase.from("departments").insert([values] as any);
      setOpen(false); void load(); toast.success("Захира шуд");
    } catch (e: any) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const filteredDepts = items.filter((d) => [d.code, d.name_tg, d.name_ru].some(x => x.toLowerCase().includes(search.toLowerCase())));

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-600 shadow-sm"><Library className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Кафедраҳо</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5">Шӯъбаҳои академӣ</p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm">
             <div className="relative group">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input placeholder="Ҷустуҷӯ..." className="h-10 pl-10 w-[240px] rounded-xl bg-white border-none text-xs font-bold shadow-none" value={search} onChange={(e) => setSearch(e.target.value)} />
             </div>
             <Button onClick={() => { setEditing(null); form.reset({faculty_id:"", code:"", name_tg:"", name_ru:"", description:""}); setOpen(true); }} className="h-10 px-6 rounded-xl premium-shadow font-black text-[10px] uppercase tracking-widest gap-2">
                <Plus className="h-4 w-4" /> Нав
             </Button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4">
           {[
             { label: "Ҷамъи кафедраҳо", value: items.length, icon: Library, tone: "blue" },
             { label: "Филтршуда", value: filteredDepts.length, icon: Filter, tone: "amber" },
             { label: "Факултетҳо", value: faculties.length, icon: Building2, tone: "violet" },
             { label: "Ҳолат", value: "Active", icon: Activity, tone: "emerald" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 hover:border-primary/10 transition-all cursor-default">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white", s.tone === "blue" ? "bg-blue-500" : s.tone === "amber" ? "bg-amber-500" : s.tone === "violet" ? "bg-violet-500" : "bg-emerald-500")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div><p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p><p className="text-xl font-black text-slate-800 leading-none mt-1">{s.value}</p></div>
             </div>
           ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-[2rem]" />)}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-6">
            {filteredDepts.map((d) => (
              <div key={d.id} onClick={() => setSelectedDeptId(d.id)} className="group relative h-52 rounded-[2.2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-blue-500/20 transition-all cursor-pointer overflow-hidden">
                {/* Visual Side Accent */}
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-blue-500/10 group-hover:bg-blue-500 transition-colors" />
                
                <div className="p-8 flex flex-col h-full relative z-10 pl-10">
                   <div className="flex items-start justify-between mb-4">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-black text-xs group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-blue-500 transition-all" />
                   </div>
                   <div className="flex-1">
                      <h3 className="text-[13px] font-black text-slate-800 leading-tight group-hover:text-blue-600 transition-colors line-clamp-2">{d.name_tg}</h3>
                      <div className="flex items-center gap-2 mt-3">
                         <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                         <p className="text-[8px] font-black text-blue-500 uppercase tracking-widest">Факултети {d.faculties?.code}</p>
                      </div>
                   </div>
                   <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">Code: {d.code}</span>
                      <SmartBadge variant="neutral" className="text-[7px] px-1.5 py-0">Dept</SmartBadge>
                   </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- Dept Hub --- */}
      <Dialog open={!!selectedDeptId} onOpenChange={(o) => !o && setSelectedDeptId(null)}>
        <DialogContent className="max-w-[1100px] w-[95vw] h-[80vh] premium-glass border-white/40 p-0 overflow-hidden rounded-[2.5rem] shadow-2xl outline-none">
          {items.find(d => d.id === selectedDeptId) && (() => {
            const d = items.find(x => x.id === selectedDeptId);
            return (
              <div className="flex flex-col bg-white/95 backdrop-blur-3xl">
                <div className="p-10 border-b border-slate-50">
                   <div className="flex items-start justify-between">
                      <div className="flex items-center gap-6">
                    <div className="w-16 h-16 rounded-[1.8rem] bg-blue-600 text-white flex items-center justify-center shadow-2xl shadow-blue-500/20 shrink-0 transform -rotate-3 border-4 border-white"><Library className="h-8 w-8" /></div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h2 className="text-xl font-black text-slate-900 tracking-tight">{d.name_tg}</h2>
                        <SmartBadge variant="neutral" className="text-[8px] px-2 py-0.5 uppercase tracking-widest">{d.code}</SmartBadge>
                      </div>
                      <p className="text-xs font-medium text-slate-400 max-w-2xl leading-relaxed">{d.description || "Маълумоти иловагӣ мавҷуд нест."}</p>
                    </div>
                  </div>
                   </div>
                </div>
                <div className="p-10">
                   <Tabs defaultValue="staff">
                      <TabsList className="h-11 bg-slate-50/50 p-1 rounded-xl border border-slate-100 gap-1 mb-8">
                         <TabsTrigger value="staff" className="h-9 px-8 rounded-lg font-black text-[9px] uppercase tracking-widest gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm"><Users className="h-4 w-4" /> Омӯзгорон</TabsTrigger>
                         <TabsTrigger value="subjects" className="h-9 px-8 rounded-lg font-black text-[9px] uppercase tracking-widest gap-2 data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm"><BookOpen className="h-4 w-4" /> Фанҳо</TabsTrigger>
                      </TabsList>
                      <div className="h-[40vh] overflow-auto custom-scrollbar pr-2 pb-10">
                        <TabsContent value="staff" className="m-0 grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-bottom-2">
                           {intelLoading ? <Skeleton className="h-20 rounded-2xl w-full" /> : 
                            deptIntel?.teachers.map((t: any) => (
                              <div key={t.id} onClick={() => navigate(`${basePath === '/rector' ? '/rector/staff' : '/super-admin/users'}/${t.id}`)} className="p-4 rounded-2xl bg-white border border-slate-50 flex items-center gap-5 hover:border-blue-500/20 hover:shadow-lg transition-all cursor-pointer group/t">
                                 <Avatar className="h-12 w-12 rounded-xl shadow-sm group-hover/t:rotate-6 transition-transform"><AvatarFallback className="bg-blue-50 text-blue-600 font-black text-xs">{initials(t.last_name, t.first_name)}</AvatarFallback></Avatar>
                                 <div className="min-w-0 flex-1">
                                    <h4 className="text-[11px] font-black text-slate-900 truncate leading-tight">{t.last_name} {t.first_name}</h4>
                                    <p className="text-[9px] font-bold text-slate-400 truncate mt-1 flex items-center gap-2"><Mail className="h-3 w-3" /> {t.email}</p>
                                 </div>
                                 <ArrowUpRight className="h-3.5 w-3.5 text-slate-200 group-hover/t:text-blue-600" />
                              </div>
                            ))}
                        </TabsContent>
                        <TabsContent value="subjects" className="m-0 grid grid-cols-3 gap-3 animate-in fade-in slide-in-from-bottom-2">
                           {deptIntel?.subjects.map((s: any) => (
                             <div key={s.id} className="p-5 rounded-2xl bg-white border border-slate-50 hover:border-blue-200 transition-all flex flex-col gap-3 group/s">
                                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover/s:bg-blue-600 group-hover/s:text-white transition-all"><BookOpen className="h-4 w-4" /></div>
                                <h4 className="font-black text-slate-800 text-[11px] leading-snug">{s.name_tg}</h4>
                                <div className="flex items-center justify-between border-t border-slate-50 pt-3">
                                   <span className="text-[8px] font-black text-slate-400 uppercase">Кредит: {s.credits}</span>
                                   <Zap className="h-3 w-3 text-amber-500" />
                                </div>
                             </div>
                           ))}
                        </TabsContent>
                      </div>
                   </Tabs>
                </div>
                <div className="p-8 border-t border-slate-50 bg-white/80 flex items-center justify-between mt-auto">
                   <div className="flex flex-col">
                      <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest">Management Panel</span>
                      <span className="text-[10px] font-black text-slate-900 mt-1 flex items-center gap-2"><ShieldCheck className="h-3 w-3 text-blue-500" /> Dept Control Mode</span>
                   </div>
                   <Button variant="outline" onClick={() => setSelectedDeptId(null)} className="h-11 px-10 rounded-xl font-black text-[9px] uppercase tracking-widest bg-slate-50 border-none hover:bg-slate-100 transition-colors">Пӯшидан</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* --- Add/Edit Dialog --- */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.2rem] border-none shadow-2xl">
          <div className="p-10 bg-blue-500/5 border-b border-blue-500/10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-[24px] bg-blue-600 text-white flex items-center justify-center shadow-2xl shadow-blue-500/20 transform rotate-3"><Plus className="h-8 w-8" /></div>
            <div>
              <DialogTitle className="text-lg font-black text-slate-900">{editing ? "Таҳрири Кафедра" : "Навсозии Кафедра"}</DialogTitle>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mt-2">Академия</p>
            </div>
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="p-8 space-y-5 bg-white">
              <FormField control={form.control} name="faculty_id" render={({ field }) => (
                  <FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Building2 className="h-3 w-3" /> Факултет</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs shadow-none"><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger></FormControl><SelectContent className="rounded-xl border-none p-2 shadow-2xl">{faculties.map(f => <SelectItem key={f.id} value={f.id} className="rounded-lg font-bold text-xs py-3">{f.name_tg}</SelectItem>)}</SelectContent></Select></FormItem>)}/>
              <div className="grid grid-cols-2 gap-4">
                 <FormField control={form.control} name="code" render={({field})=>(<FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Zap className="h-3 w-3" /> Рамз</FormLabel><FormControl><Input {...field} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"/></FormControl></FormItem>)}/>
                 <FormField control={form.control} name="name_tg" render={({field})=>(<FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Info className="h-3 w-3" /> Ном</FormLabel><FormControl><Input {...field} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"/></FormControl></FormItem>)}/>
              </div>
              <DialogFooter className="pt-6 gap-3">
                 <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">Бекор кардан</Button>
                 <Button type="submit" disabled={isSubmitting} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-blue-600 text-white flex-1">{isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира ва сабт"}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
