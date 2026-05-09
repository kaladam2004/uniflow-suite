import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { 
  Plus, Pencil, Trash2, Search, Users, Loader2, 
  Building2, GraduationCap, Layers, ExternalLink, 
  ArrowUpRight, Filter, Activity, User, ArrowLeft, X,
  CheckCircle2, XCircle, ShieldCheck, Zap, Info, UserCheck, Mail,
  Calendar, Star, Hash, BookOpen, Layout
} from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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

const groupSchema = z.object({
  faculty_id: z.string().min(1, "Факултет"),
  code: z.string().min(1, "Код").max(20),
  name: z.string().min(2, "Ном"),
  course: z.number().min(1).max(6),
  enrollment_year: z.number().min(2000).max(2030),
  is_active: z.boolean().default(true),
});

type GroupFormValues = z.infer<typeof groupSchema>;

export default function GroupsPage() {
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
  
  // Advanced Filters
  const [filterFaculty, setFilterFaculty] = useState<string>("all");
  const [filterCourse, setFilterCourse] = useState<string>("all");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const form = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: { faculty_id: "", code: "", name: "", course: 1, enrollment_year: 2024, is_active: true },
  });

  const load = async () => {
    setLoading(true);
    try {
      const [{ data: grps }, { data: facs }] = await Promise.all([
        supabase.from("groups").select("*, faculties(id, name_tg, code)").is("deleted_at", null).order("course"),
        supabase.from("faculties").select("*").is("deleted_at", null).order("name_tg")
      ]);
      setItems(grps ?? []);
      setFaculties(facs ?? []);
      if (targetId) setSelectedGroupId(targetId);
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми боргузорӣ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const { data: groupIntel, isLoading: intelLoading } = useQuery({
    queryKey: ["group-intel-fix-v2", selectedGroupId],
    enabled: !!selectedGroupId,
    queryFn: async () => {
      const [{ data: students }, { data: curator }] = await Promise.all([
        (supabase as any).from("students").select("user_id, profile:profiles!students_profile_fkey(*)").eq("group_id", selectedGroupId!).is("deleted_at", null),
        (supabase as any).from("user_roles").select("user_id, profiles(*)").eq("group_id", selectedGroupId!).eq("role", "curator").is("revoked_at", null).maybeSingle()
      ]);
      return { students: (students ?? []).map((s: any) => ({ ...(s.profile ?? {}), id: s.user_id })), curator: curator ? { ...(curator.profiles ?? {}), id: curator.user_id } : null };
    }
  });

  const onSubmit = async (values: GroupFormValues) => {
    setIsSubmitting(true);
    try {
      if (editing) await supabase.from("groups").update(values as any).eq("id", editing.id);
      else await supabase.from("groups").insert([values] as any);
      setOpen(false); void load(); toast.success("Сабт шуд");
    } catch (e: any) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const filteredGroups = useMemo(() => {
    return items.filter((g) => {
      const matchesSearch = [g.code, g.name].some((x) => x.toLowerCase().includes(search.toLowerCase()));
      const matchesFaculty = filterFaculty === "all" || g.faculty_id === filterFaculty;
      const matchesCourse = filterCourse === "all" || g.course === Number(filterCourse);
      return matchesSearch && matchesFaculty && matchesCourse;
    });
  }, [items, search, filterFaculty, filterCourse]);

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-600 shadow-sm border border-amber-500/10"><Layers className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Гурӯҳҳо</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <Users className="h-3 w-3" /> Филтр ва идоракунии гурӯҳҳо
                </p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm overflow-x-auto no-scrollbar max-w-full">
             {/* Search */}
             <div className="relative group shrink-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input placeholder="Ҷустуҷӯ..." className="h-10 pl-10 w-[180px] rounded-xl bg-white border-none text-xs font-bold shadow-none" value={search} onChange={(e) => setSearch(e.target.value)} />
             </div>

             {/* Faculty Filter */}
             <Select value={filterFaculty} onValueChange={setFilterFaculty}>
                <SelectTrigger className="h-10 w-[160px] rounded-xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Факултет" /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                   <SelectItem value="all" className="rounded-lg font-bold text-xs py-2.5">Ҳамаи факултетҳо</SelectItem>
                   {faculties.map(f => <SelectItem key={f.id} value={f.id} className="rounded-lg font-bold text-xs py-2.5">{f.name_tg}</SelectItem>)}
                </SelectContent>
             </Select>

             {/* Course Filter */}
             <Select value={filterCourse} onValueChange={setFilterCourse}>
                <SelectTrigger className="h-10 w-[120px] rounded-xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Курс" /></SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl p-1">
                   <SelectItem value="all" className="rounded-lg font-bold text-xs py-2.5">Ҳамаи курсҳо</SelectItem>
                   {[1,2,3,4,5,6].map(c => <SelectItem key={c} value={c.toString()} className="rounded-lg font-bold text-xs py-2.5">Курси {c}</SelectItem>)}
                </SelectContent>
             </Select>

             <Button onClick={() => { setEditing(null); form.reset({faculty_id:"", code:"", name:"", course:1, enrollment_year:2024, is_active:true}); setOpen(true); }} className="h-10 px-6 rounded-xl premium-shadow font-black text-[10px] uppercase tracking-widest gap-2 shrink-0">
                <Plus className="h-4 w-4" /> Нав
             </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
           {[
             { label: "Ҷамъ", value: items.length, icon: Layout, tone: "blue" },
             { label: "Филтршуда", value: filteredGroups.length, icon: Filter, tone: "amber" },
             { label: "Фаъол", value: items.filter(g=>g.is_active).length, icon: CheckCircle2, tone: "violet" },
             { label: "Бойгонӣ", value: items.filter(g=>!g.is_active).length, icon: XCircle, tone: "rose" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 hover:border-primary/10 transition-all cursor-default group">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform", s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" : s.tone === "violet" ? "bg-violet-500 shadow-violet-500/20" : "bg-rose-500 shadow-rose-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div><p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p><p className="text-xl font-black text-slate-800 leading-none mt-1">{s.value}</p></div>
             </div>
           ))}
        </div>

        {/* Mosaic Iconic Grid */}
        {loading ? (
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-[2rem]" />)}
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="py-20 text-center space-y-4 bg-white/40 rounded-[3rem] border border-dashed border-slate-200 animate-in fade-in zoom-in-95">
             <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><Search className="h-8 w-8" /></div>
             <p className="text-slate-400 font-bold italic">Гурӯҳҳо ёфт нашуданд.</p>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-6">
            {filteredGroups.map((g) => (
              <div key={g.id} onClick={() => setSelectedGroupId(g.id)} className="group relative h-52 rounded-[2.2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-amber-500/20 transition-all duration-500 cursor-pointer overflow-hidden">
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-500/10 group-hover:bg-amber-500 transition-colors" />
                
                <div className="p-8 flex flex-col h-full relative z-10 pl-10">
                   <div className="flex items-start justify-between mb-4">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center font-black text-sm shadow-xl shadow-amber-500/10 group-hover:rotate-6 transition-transform">
                        {g.course}
                      </div>
                      <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-amber-500 transition-all">
                        <ArrowUpRight className="h-4 w-4" />
                      </div>
                   </div>
                   <div className="flex-1">
                      <h3 className="text-[13px] font-black text-slate-800 leading-tight group-hover:text-amber-600 transition-colors line-clamp-2">{g.name}</h3>
                      <div className="flex items-center gap-2 mt-3">
                         <Layers className="h-3 w-3 text-amber-500" />
                         <p className="text-[8px] font-black text-amber-600 uppercase tracking-widest">Курси {g.course} • {g.faculties?.code}</p>
                      </div>
                   </div>
                   <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                      <div className="flex items-center gap-1.5"><Hash className="h-3 w-3 text-slate-300" /><span className="text-[9px] font-black text-slate-400">{g.code}</span></div>
                      <div className={cn("w-2 h-2 rounded-full", g.is_active ? "bg-emerald-500" : "bg-slate-300")} />
                   </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- Group Hub --- */}
      <Dialog open={!!selectedGroupId} onOpenChange={(o) => !o && setSelectedGroupId(null)}>
        <DialogContent className="max-w-[1100px] w-[95vw] h-[80vh] premium-glass border-white/40 p-0 overflow-hidden rounded-[2.5rem] shadow-2xl outline-none">
          {items.find(g => g.id === selectedGroupId) && (() => {
            const g = items.find(x => x.id === selectedGroupId);
            return (
              <div className="flex flex-col bg-white/95">
                <div className="p-10 border-b border-slate-50">
                   <div className="flex items-start justify-between">
                      <div className="flex items-center gap-6">
                         <div className="w-16 h-16 rounded-[1.8rem] bg-amber-500 text-white flex items-center justify-center shadow-2xl shadow-amber-500/20 shrink-0 transform -rotate-3 border-4 border-white"><Layers className="h-8 w-8" /></div>
                         <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                               <h2 className="text-xl font-black text-slate-900 tracking-tight">{g.name}</h2>
                               <SmartBadge variant="neutral" className="text-[8px] px-2 py-0.5 uppercase tracking-widest"><Hash className="h-2 w-2 mr-1" /> {g.code}</SmartBadge>
                            </div>
                            <p className="text-xs font-medium text-slate-400 max-w-2xl flex items-center gap-2">
                               <Building2 className="h-3 w-3" /> {g.faculties?.name_tg} • Курси {g.course}
                            </p>
                         </div>
                      </div>
                   </div>
                </div>
                <div className="p-10 h-[45vh] overflow-auto custom-scrollbar pr-2 pb-10">
                   <div className="grid grid-cols-3 gap-10">
                      <div className="col-span-2 space-y-6">
                         <h4 className="text-[9px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2 animate-in fade-in"><GraduationCap className="h-3 w-3" /> Донишҷӯёни гурӯҳ ({groupIntel?.students.length || 0})</h4>
                         <div className="grid grid-cols-2 gap-3">
                            {intelLoading ? <Skeleton className="h-16 rounded-xl w-full" /> : 
                             groupIntel?.students.length ? groupIntel.students.map((s: any) => (
                               <div key={s.id} onClick={() => navigate(`${basePath === '/rector' ? '/rector/students' : '/super-admin/students'}/${s.id}`)} className="p-3.5 rounded-2xl bg-white border border-slate-100 flex items-center gap-4 cursor-pointer hover:border-amber-500/20 hover:shadow-lg transition-all group/s">
                                  <Avatar className="h-10 w-10 rounded-xl shadow-sm border border-white group-hover/s:rotate-6 transition-transform">
                                     <AvatarFallback className="bg-amber-50 text-amber-600 font-black text-[10px]">{initials(s.last_name, s.first_name)}</AvatarFallback>
                                  </Avatar>
                                  <div className="min-w-0 flex-1">
                                     <p className="text-[11px] font-black text-slate-800 truncate leading-tight">{s.last_name} {s.first_name}</p>
                                     <p className="text-[8px] font-black text-slate-400 uppercase mt-0.5 flex items-center gap-1"><User className="h-2 w-2" /> Донишҷӯ</p>
                                  </div>
                                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-200 group-hover/s:text-amber-500" />
                               </div>
                             )) : <div className="col-span-2 py-10 text-center text-slate-300 italic font-bold">Донишҷӯён ёфт нашуданд.</div>}
                         </div>
                      </div>
                      <div className="space-y-6 animate-in fade-in slide-in-from-right-2">
                         <div className="p-7 rounded-[2rem] bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-xl shadow-amber-500/20 relative overflow-hidden group/c">
                            <ShieldCheck className="absolute top-0 right-0 h-24 w-24 opacity-10 -mr-6 -mt-6 group-hover/c:scale-110 transition-transform duration-700" />
                            <h4 className="text-[8px] font-black uppercase tracking-widest opacity-60 mb-5 flex items-center gap-2"><UserCheck className="h-3 w-3" /> Куратори гурӯҳ</h4>
                            {groupIntel?.curator ? (
                               <div className="relative z-10 flex items-center gap-4">
                                  <Avatar className="h-11 w-11 rounded-xl border border-white/20"><AvatarFallback className="bg-white/10 text-[10px] font-black">{initials(groupIntel.curator.last_name, groupIntel.curator.first_name)}</AvatarFallback></Avatar>
                                  <div className="min-w-0 flex-1"><p className="font-black text-sm truncate leading-tight">{groupIntel.curator.last_name} {groupIntel.curator.first_name}</p><p className="text-[8px] opacity-60 truncate mt-0.5 flex items-center gap-2"><Mail className="h-2 w-2" /> {groupIntel.curator.email}</p></div>
                               </div>
                            ) : <div className="text-center py-2"><p className="text-[10px] font-bold opacity-60 italic mb-3">Таъин нашудааст</p><Button onClick={() => navigate(`${basePath}/users?role=curator`)} className="w-full h-8 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[9px] font-black uppercase">Таъин кардан</Button></div>}
                         </div>
                         <div className="p-7 rounded-[2rem] bg-slate-50 border border-slate-100 space-y-4">
                            <div className="flex items-center justify-between"><span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><Activity className="h-3 w-3" /> Ҳолат</span><SmartBadge variant={g.is_active ? "success" : "neutral"} className="text-[8px]">{g.is_active ? "Фаъол" : "Бойгонӣ"}</SmartBadge></div>
                            <div className="flex items-center justify-between"><span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><Calendar className="h-3 w-3" /> Қабул</span><span className="text-[11px] font-black text-slate-700">{g.enrollment_year}</span></div>
                            <div className="flex items-center justify-between"><span className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><BookOpen className="h-3 w-3" /> Фанҳо</span><span className="text-[11px] font-black text-slate-700">12</span></div>
                         </div>
                      </div>
                   </div>
                </div>
                <div className="p-8 border-t border-slate-50 bg-white/80 flex items-center justify-between mt-auto">
                   <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600"><ShieldCheck className="h-4 w-4" /></div>
                      <span className="text-[10px] font-black text-slate-900">Authorized Access</span>
                   </div>
                   <Button variant="outline" onClick={() => setSelectedGroupId(null)} className="h-10 px-10 rounded-xl font-black text-[9px] uppercase tracking-widest bg-slate-50 border-none hover:bg-slate-100">Пӯшидан</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* --- Add/Edit Dialog --- */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.2rem] border-none shadow-2xl">
          <div className="p-10 bg-amber-500/5 border-b border-amber-500/10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-[24px] bg-amber-500 text-white flex items-center justify-center shadow-2xl shadow-amber-500/20 transform rotate-3"><Plus className="h-8 w-8" /></div>
            <DialogTitle className="text-lg font-black text-slate-900">{editing ? "Таҳрири Гурӯҳ" : "Нави Гурӯҳ"}</DialogTitle>
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="p-8 space-y-5 bg-white">
              <FormField control={form.control} name="faculty_id" render={({ field }) => (
                  <FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Building2 className="h-3 w-3" /> Факултет</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs shadow-none"><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger></FormControl><SelectContent className="rounded-xl border-none p-2 shadow-2xl">{faculties.map(f => <SelectItem key={f.id} value={f.id} className="rounded-lg font-bold text-xs py-3">{f.name_tg}</SelectItem>)}</SelectContent></Select></FormItem>)}/>
              <div className="grid grid-cols-2 gap-4">
                 <FormField control={form.control} name="code" render={({field})=>(<FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Zap className="h-3 w-3" /> Рамз</FormLabel><FormControl><Input {...field} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"/></FormControl></FormItem>)}/>
                 <FormField control={form.control} name="name" render={({field})=>(<FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Info className="h-3 w-3" /> Ном</FormLabel><FormControl><Input {...field} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"/></FormControl></FormItem>)}/>
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <FormField control={form.control} name="course" render={({field})=>(<FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Activity className="h-3 w-3" /> Курс</FormLabel><FormControl><Input type="number" {...field} onChange={e=>field.onChange(Number(e.target.value))} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"/></FormControl></FormItem>)}/>
                 <FormField control={form.control} name="enrollment_year" render={({field})=>(<FormItem><FormLabel className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Calendar className="h-3 w-3" /> Соли қабул</FormLabel><FormControl><Input type="number" {...field} onChange={e=>field.onChange(Number(e.target.value))} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs"/></FormControl></FormItem>)}/>
              </div>
              <DialogFooter className="pt-6 gap-3">
                 <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">Бекор</Button>
                 <Button type="submit" disabled={isSubmitting} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-amber-500 text-white flex-1">{isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира"}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
