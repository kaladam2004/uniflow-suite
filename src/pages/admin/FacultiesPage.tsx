import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge, useConfirm } from "@/components/smart";
import {
  Building2, Plus, Edit, Trash2, Search, Users, BookOpen,
  ChevronRight, Loader2, GraduationCap, Users2, Layers,
  ExternalLink, UserCheck, LayoutGrid, ArrowLeft, MoreHorizontal,
  Mail, Phone, Calendar, User, MapPin, Briefcase, 
  ArrowUpRight, Download, Filter, Maximize2, MoreVertical,
  Activity, ShieldCheck, Zap, X, Globe, Star, Info
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn, initials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function FacultiesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { confirm, dialog } = useConfirm();

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingFac, setEditingFac] = useState<any | null>(null);
  const [form, setForm] = useState({ name_tg: "", name_ru: "", code: "", description: "" });
  const [saving, setSaving] = useState(false);

  // Master-Detail State
  const [selectedFacId, setSelectedFacId] = useState<string | null>(null);

  // --- Data Fetching ---
  const { data: faculties = [], isLoading } = useQuery({
    queryKey: ["admin-faculties-iconic"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("*").is("deleted_at", null).order("code");
      return data ?? [];
    },
  });

  const selectedFac = faculties.find((f: any) => f.id === selectedFacId);

  const { data: facDetails, isLoading: detailsLoading } = useQuery({
    queryKey: ["admin-fac-intel-iconic", selectedFacId],
    enabled: !!selectedFacId,
    queryFn: async () => {
      const [{ data: depts }, { data: groups }] = await Promise.all([
        supabase.from("departments").select("*, faculties(name_tg)").eq("faculty_id", selectedFacId!).is("deleted_at", null),
        supabase.from("groups").select("*, faculties(name_tg)").eq("faculty_id", selectedFacId!).is("deleted_at", null)
      ]);
      const deptIds = depts?.map(d => d.id) || [];
      const groupIds = groups?.map(g => g.id) || [];

      const [{ data: teachers }, { data: students }] = await Promise.all([
        supabase.from("user_roles").select("user_id, role, department_id, profiles(*)").or(`faculty_id.eq.${selectedFacId}${deptIds.length ? `,department_id.in.(${deptIds.join(',')})` : ''}`).eq("role", "teacher").is("revoked_at", null),
        supabase.from("user_roles").select("user_id, role, group_id, profiles(*)").in("group_id", groupIds.length ? groupIds : ['00000000-0000-0000-0000-000000000000']).eq("role", "student").is("revoked_at", null)
      ]);

      return {
        depts: depts ?? [],
        groups: groups ?? [],
        teachers: (teachers ?? []).map((t: any) => ({ ...t.profiles, id: t.user_id, role: t.role })),
        students: (students ?? []).map((s: any) => ({ ...s.profiles, id: s.user_id, role: s.role }))
      };
    }
  });

  const facIds = faculties.map((f: any) => f.id);
  const { data: globalStats = {} } = useQuery({
    queryKey: ["admin-fac-stats-iconic", facIds],
    enabled: facIds.length > 0,
    queryFn: async () => {
      const results: Record<string, any> = {};
      await Promise.all(facIds.map(async (id: string) => {
        const [{ count: d }, { count: g }] = await Promise.all([
          supabase.from("departments").select("id", { count: "exact", head: true }).eq("faculty_id", id).is("deleted_at", null),
          supabase.from("groups").select("id", { count: "exact", head: true }).eq("faculty_id", id).is("deleted_at", null)
        ]);
        results[id] = { depts: d ?? 0, groups: g ?? 0 };
      }));
      return results;
    }
  });

  const filteredFaculties = faculties.filter((f: any) => f.name_tg.toLowerCase().includes(search.toLowerCase()) || (f.code ?? "").toLowerCase().includes(search.toLowerCase()));

  const saveFac = async () => {
    if (!form.name_tg.trim()) return toast.error("Номи факултетро дохил кунед");
    setSaving(true);
    try {
      const payload = { name_tg: form.name_tg, name_ru: form.name_ru || null, code: form.code || null, description: form.description || null };
      if (editingFac) await supabase.from("faculties").update(payload).eq("id", editingFac.id);
      else await supabase.from("faculties").insert([payload]);
      setOpen(false); qc.invalidateQueries({ queryKey: ["admin-faculties-iconic"] });
      toast.success("Захира шуд");
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {dialog}
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">

        {/* ── Sleek Header ─────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-sm"><Building2 className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Факултетҳо</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5">Умури академӣ ва идоракунӣ</p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm">
            <div className="relative group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Ҷустуҷӯ..."
                className="h-10 pl-10 w-[240px] rounded-xl bg-white border-none shadow-none font-bold text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button onClick={() => { setEditingFac(null); setOpen(true); }} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest">
              <Plus className="h-4 w-4" /> Нав
            </Button>
          </div>
        </div>

        {/* ── Iconic Grid ─────────────────────────────────────────── */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-[2rem]" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredFaculties.map((f: any) => (
              <div 
                key={f.id} 
                onClick={() => setSelectedFacId(f.id)}
                className="group relative h-52 rounded-[2.2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-primary/20 transition-all duration-500 cursor-pointer overflow-hidden"
              >
                {/* Visual Side Accent */}
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary/20 group-hover:bg-primary transition-colors" />
                
                <div className="p-7 flex flex-col h-full relative z-10 pl-10">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 text-primary flex items-center justify-center border border-slate-100 group-hover:bg-primary group-hover:text-white transition-all duration-500 shadow-sm">
                      <Globe className="h-5 w-5" />
                    </div>
                    <SmartBadge variant="neutral" className="text-[7px] font-black tracking-widest">{f.code}</SmartBadge>
                  </div>

                  <div className="flex-1">
                    <h3 className="text-[13px] font-black text-slate-800 leading-snug group-hover:text-primary transition-colors line-clamp-2">{f.name_tg}</h3>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                     <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5 group/s">
                           <BookOpen className="h-3.5 w-3.5 text-blue-500" />
                           <span className="text-[10px] font-black text-slate-600">{globalStats[f.id]?.depts || 0}</span>
                        </div>
                        <div className="flex items-center gap-1.5 group/s">
                           <Layers className="h-3.5 w-3.5 text-amber-500" />
                           <span className="text-[10px] font-black text-slate-600">{globalStats[f.id]?.groups || 0}</span>
                        </div>
                     </div>
                     <div className="w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-primary group-hover:bg-primary/5 transition-all">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                     </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── ICONIC FACULTY HUB (Compact & Visual) ───────────────── */}
      <Dialog open={!!selectedFacId} onOpenChange={(o) => !o && setSelectedFacId(null)}>
        <DialogContent className="max-w-[1200px] w-[95vw] h-[85vh] premium-glass border-white/40 p-0 overflow-hidden rounded-[2.5rem] shadow-2xl outline-none">
          {selectedFac && (
            <div className="flex flex-col h-full bg-white/95">
              
              {/* Profile Header */}
              <div className="p-10 pb-6 border-b border-slate-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-violet-600 text-white flex items-center justify-center shadow-xl shadow-primary/20 shrink-0 transform -rotate-3 border-4 border-white">
                      <Building2 className="h-8 w-8" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1.5">
                         <h2 className="text-xl font-black text-slate-900 tracking-tight">{selectedFac.name_tg}</h2>
                         <SmartBadge variant="indigo" className="text-[8px] font-black px-2 py-0.5">{selectedFac.code}</SmartBadge>
                      </div>
                      <p className="text-xs font-medium text-slate-400 max-w-2xl line-clamp-2">{selectedFac.description || "Маълумоти иловагии факултет мавҷуд нест."}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                     <Button onClick={() => navigate(`/super-admin/users?role=dean&faculty=${selectedFac.code}`)} className="h-10 px-5 rounded-xl premium-shadow gap-2 font-black text-[9px] uppercase tracking-widest bg-primary text-white">
                        <ShieldCheck className="h-4 w-4" /> Таъини Декан
                     </Button>
                  </div>
                </div>

                <Tabs defaultValue="overview" className="mt-8">
                  <TabsList className="h-11 bg-slate-50/50 p-1 rounded-xl border border-slate-100 gap-1">
                    {[
                      { id: "overview", label: "Омор", icon: Activity },
                      { id: "depts", label: "Кафедраҳо", icon: BookOpen },
                      { id: "groups", label: "Гурӯҳҳо", icon: Layers },
                      { id: "staff", label: "Омӯзгорон", icon: Users2 },
                      { id: "students", label: "Донишҷӯён", icon: GraduationCap },
                    ].map(t => (
                      <TabsTrigger key={t.id} value={t.id} className="h-9 px-6 rounded-lg data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm font-black text-[8px] uppercase tracking-widest gap-2 transition-all">
                        <t.icon className="h-3 w-3" /> {t.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  <div className="mt-8 h-[48vh] overflow-auto custom-scrollbar pr-2 pb-10">
                    
                    {/* Overview */}
                    <TabsContent value="overview" className="m-0 space-y-6 animate-in fade-in slide-in-from-bottom-2">
                       <div className="grid grid-cols-4 gap-4">
                          {[
                            { label: "Кафедраҳо", value: facDetails?.depts.length, icon: BookOpen, tone: "blue", desc: "Шӯъбаҳои академӣ" },
                            { label: "Гурӯҳҳо", value: facDetails?.groups.length, icon: Layers, tone: "amber", desc: "Гурӯҳҳои таълимӣ" },
                            { label: "Омӯзгорон", value: facDetails?.teachers.length, icon: Users2, tone: "violet", desc: "Ҳайати илмӣ" },
                            { label: "Донишҷӯён", value: facDetails?.students.length, icon: GraduationCap, tone: "emerald", desc: "Контингент" },
                          ].map((s, i) => (
                            <div key={i} className="p-6 rounded-[2rem] bg-white border border-slate-100 shadow-sm flex items-center gap-5 hover:border-primary/20 transition-all cursor-default">
                               <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg", 
                                 s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : 
                                 s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" : 
                                 s.tone === "violet" ? "bg-violet-500 shadow-violet-500/20" : "bg-emerald-500 shadow-emerald-500/20")}>
                                  <s.icon className="h-6 w-6" />
                               </div>
                               <div>
                                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                                  <p className="text-2xl font-black text-slate-900 leading-none mt-1">{detailsLoading ? "..." : s.value}</p>
                                  <p className="text-[8px] font-bold text-slate-400 mt-1.5 uppercase">{s.desc}</p>
                               </div>
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Departments */}
                    <TabsContent value="depts" className="m-0 animate-in fade-in slide-in-from-right-2">
                       <div className="grid grid-cols-3 gap-4">
                          {facDetails?.depts.map(d => (
                            <div key={d.id} onClick={() => navigate(`/super-admin/departments?id=${d.id}`)} className="p-5 rounded-[1.8rem] bg-white border border-slate-100 hover:border-blue-500/30 hover:shadow-xl transition-all cursor-pointer group/d flex items-center gap-4 relative">
                               <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-black text-[10px] group-hover/d:bg-blue-600 group-hover/d:text-white transition-all">
                                  <BookOpen className="h-5 w-5" />
                               </div>
                               <div className="min-w-0 flex-1">
                                  <h4 className="text-[11px] font-black text-slate-800 truncate leading-tight">{d.name_tg}</h4>
                                  <p className="text-[8px] font-black text-slate-400 uppercase mt-1">{d.code}</p>
                               </div>
                               <ArrowUpRight className="h-3.5 w-3.5 text-slate-200 group-hover/d:text-blue-500" />
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Groups */}
                    <TabsContent value="groups" className="m-0 animate-in fade-in slide-in-from-right-2">
                       <div className="grid grid-cols-4 gap-4">
                          {facDetails?.groups.map(g => (
                            <div key={g.id} onClick={() => navigate(`/super-admin/groups?id=${g.id}`)} className="p-5 rounded-[1.8rem] bg-white border border-slate-100 hover:border-amber-500/30 transition-all cursor-pointer group/g">
                               <div className="flex items-center gap-4 mb-4">
                                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-sm group-hover/g:bg-amber-500 group-hover/g:text-white transition-all shadow-sm">
                                    {g.course}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                     <h4 className="text-[11px] font-black text-slate-900 truncate">{g.name}</h4>
                                     <p className="text-[8px] font-black text-slate-400 uppercase">Курси {g.course}</p>
                                  </div>
                               </div>
                               <div className="flex items-center justify-between border-t border-slate-50 pt-3">
                                  <div className="flex items-center gap-1.5"><Layers className="h-3 w-3 text-slate-300" /><span className="text-[8px] font-black text-slate-400">{g.code}</span></div>
                                  <ArrowUpRight className="h-3 w-3 text-slate-200 group-hover/g:text-amber-500" />
                               </div>
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Teachers */}
                    <TabsContent value="staff" className="m-0 animate-in fade-in slide-in-from-right-2">
                       <div className="grid grid-cols-2 gap-4">
                          {facDetails?.teachers.map(t => (
                            <div key={t.id} onClick={() => navigate(`/super-admin/users?id=${t.id}`)} className="p-4 rounded-[1.5rem] bg-white border border-slate-100 flex items-center gap-5 hover:border-violet-500/30 hover:shadow-lg transition-all cursor-pointer group/t">
                               <div className="relative">
                                  <Avatar className="h-12 w-12 rounded-xl border border-white shadow-sm"><AvatarFallback className="bg-violet-50 text-violet-600 font-black text-xs">{initials(t.last_name, t.first_name)}</AvatarFallback></Avatar>
                                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-violet-600 text-white flex items-center justify-center border-2 border-white"><Users2 className="h-2.5 w-2.5" /></div>
                               </div>
                               <div className="min-w-0 flex-1">
                                  <h4 className="text-[11px] font-black text-slate-900 truncate">{t.last_name} {t.first_name}</h4>
                                  <p className="text-[9px] font-bold text-slate-400 mt-1 flex items-center gap-2"><Mail className="h-3 w-3" /> {t.email}</p>
                               </div>
                               <ArrowUpRight className="h-3.5 w-3.5 text-slate-200 group-hover/t:text-violet-600" />
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Students */}
                    <TabsContent value="students" className="m-0 animate-in fade-in slide-in-from-right-2">
                       <div className="grid grid-cols-4 gap-3">
                          {facDetails?.students.map(s => (
                            <div key={s.id} onClick={() => navigate(`/super-admin/users?id=${s.id}`)} className="p-3.5 rounded-[1.2rem] bg-white border border-slate-50 flex items-center gap-3.5 cursor-pointer hover:border-emerald-500/30 transition-all group/s">
                               <Avatar className="h-9 w-9 rounded-lg shadow-sm border border-white"><AvatarFallback className="text-[9px] font-black bg-emerald-50 text-emerald-600">{initials(s.last_name, s.first_name)}</AvatarFallback></Avatar>
                               <div className="min-w-0 flex-1">
                                  <p className="text-[10px] font-black text-slate-800 truncate">{s.last_name} {s.first_name}</p>
                                  <div className="flex items-center gap-1.5 mt-0.5"><GraduationCap className="h-2.5 w-2.5 text-slate-300" /><span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">Донишҷӯ</span></div>
                               </div>
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                  </div>
                </Tabs>
              </div>

              {/* Footer */}
              <div className="p-8 border-t border-slate-50 bg-white/80 flex items-center justify-between shrink-0">
                 <div className="flex items-center gap-6">
                    <div className="flex flex-col">
                       <span className="text-[8px] font-black uppercase tracking-widest text-slate-400">Security Access</span>
                       <span className="text-[9px] font-black text-slate-900 mt-1 flex items-center gap-2">
                          <ShieldCheck className="h-3 w-3 text-emerald-500" /> Authorized Admin Mode
                       </span>
                    </div>
                 </div>
                 <Button variant="outline" onClick={() => setSelectedFacId(null)} className="h-10 px-10 rounded-xl font-black text-[9px] uppercase tracking-widest bg-slate-50 border-none hover:bg-slate-100 transition-colors">
                    Пӯшидан
                 </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* --- Add/Edit Dialog (Compact & Visual) --- */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.2rem] border-none shadow-2xl">
          <div className="p-10 bg-primary/5 border-b border-primary/10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-[24px] bg-primary text-white flex items-center justify-center shadow-2xl shadow-primary/20 transform rotate-3"><Plus className="h-8 w-8" /></div>
            <div>
              <DialogTitle className="text-lg font-black text-slate-900">{editingFac ? "Таҳрири Факултет" : "Навсозии Сохтор"}</DialogTitle>
              <div className="flex items-center justify-center gap-2 mt-2">
                 <div className="h-px w-6 bg-slate-200" />
                 <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Академия</span>
                 <div className="h-px w-6 bg-slate-200" />
              </div>
            </div>
          </div>
          <div className="p-8 space-y-5 bg-white">
            <div className="space-y-2.5">
               <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Zap className="h-3 w-3" /> Рамзи факултет</Label>
               <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs focus:ring-2 focus:ring-primary/20 transition-all" placeholder="FIT" />
            </div>
            <div className="space-y-2.5">
               <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Info className="h-3 w-3" /> Номи факултет *</Label>
               <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" placeholder="Факултети..." />
            </div>
            <div className="space-y-2.5">
               <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Star className="h-3 w-3" /> Тавсиф (Ихтиёрӣ)</Label>
               <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl bg-slate-50 border-none font-medium text-[11px] h-20 resize-none" placeholder="Маълумоти кӯтоҳ..." />
            </div>
          </div>
          <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3">
            <Button variant="ghost" onClick={() => setOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">Бекор кардан</Button>
            <Button onClick={saveFac} disabled={saving} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-primary text-white flex-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира ва сабт"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
