import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge, useConfirm } from "@/components/smart";
import {
  Home, Plus, Edit, Trash2, Search, Users, BedDouble,
  ChevronRight, Loader2, Building2, MapPin, 
  ArrowUpRight, Download, Filter, Maximize2, MoreVertical,
  Activity, ShieldCheck, Zap, X, Globe, Star, Info,
  CheckCircle2, XCircle, UserCheck, LayoutGrid, ArrowLeft, Mail,
  FileText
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AdminDormitoryPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { confirm, dialog } = useConfirm();

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingDorm, setEditingDorm] = useState<any | null>(null);
  const [form, setForm] = useState({ name: "", address: "", total_rooms: 0, is_active: true });
  const [saving, setSaving] = useState(false);

  // Master-Detail State
  const [selectedDormId, setSelectedDormId] = useState<string | null>(null);

  // --- Data Fetching ---
  const { data: dormitories = [], isLoading } = useQuery({
    queryKey: ["admin-dormitories"],
    queryFn: async () => {
      const { data } = await supabase.from("dormitories").select("*").is("deleted_at", null).order("name");
      return data ?? [];
    },
  });

  const selectedDorm = dormitories.find((d: any) => d.id === selectedDormId);

  const { data: dormDetails, isLoading: detailsLoading } = useQuery({
    queryKey: ["admin-dorm-intel", selectedDormId],
    enabled: !!selectedDormId,
    queryFn: async () => {
      const [{ data: rooms }, { data: apps }, { data: allocations }] = await Promise.all([
        supabase.from("dorm_rooms").select("*").eq("dormitory_id", selectedDormId!).is("deleted_at", null).order("room_number"),
        supabase.from("dorm_applications").select("*, student:students(profile:profiles(*))").eq("status", "submitted").is("deleted_at", null),
        supabase.from("dorm_allocations").select("*, student:students(profile:profiles(*)), bed:dorm_beds(room:dorm_rooms(dormitory_id, room_number))").eq("is_active", true)
      ]);

      // Filter allocations for THIS dormitory
      const dormAllocations = (allocations ?? []).filter((a: any) => a.bed?.room?.dormitory_id === selectedDormId);

      return {
        rooms: rooms ?? [],
        applications: apps ?? [],
        residents: dormAllocations.map((a: any) => ({ ...a.student?.profile, id: a.student_id, room: a.bed?.room?.room_number }))
      };
    }
  });

  const dormIds = dormitories.map((d: any) => d.id);
  const { data: globalStats = {} } = useQuery({
    queryKey: ["admin-dorm-stats-v2", dormIds],
    enabled: dormIds.length > 0,
    queryFn: async () => {
      const results: Record<string, any> = {};
      
      // Get all active allocations to count locally (simpler and safer)
      const { data: allAllocations } = await supabase
        .from("dorm_allocations")
        .select("bed:dorm_beds(room:dorm_rooms(dormitory_id))")
        .eq("is_active", true);

      dormIds.forEach(id => {
        const residents = (allAllocations ?? []).filter((a: any) => a.bed?.room?.dormitory_id === id).length;
        results[id] = { residents };
      });

      return results;
    }
  });

  const filteredDormitories = dormitories.filter((d: any) => 
    d.name.toLowerCase().includes(search.toLowerCase()) || 
    (d.address ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const saveDorm = async () => {
    if (!form.name.trim()) return toast.error("Номи хобгоҳро дохил кунед");
    setSaving(true);
    try {
      const payload = { name: form.name, address: form.address || null, total_rooms: form.total_rooms || 0, is_active: form.is_active };
      if (editingDorm) await supabase.from("dormitories").update(payload).eq("id", editingDorm.id);
      else await supabase.from("dormitories").insert([payload]);
      setOpen(false); qc.invalidateQueries({ queryKey: ["admin-dormitories"] });
      toast.success("Захира шуд");
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const deleteDorm = async (id: string) => {
    if (!await confirm({ title: "Шумо мутмаин ҳастед?", description: "Хобгоҳ ва тамоми маълумоти он нест карда мешавад.", destructive: true })) return;
    try {
      await supabase.from("dormitories").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      qc.invalidateQueries({ queryKey: ["admin-dormitories"] });
      toast.success("Нест карда шуд");
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {dialog}
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-500/10"><Home className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Хобгоҳҳо</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <ShieldCheck className="h-3 w-3" /> Идоракунии манзил ва иқомат
                </p>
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
            <Button onClick={() => { setEditingDorm(null); setForm({name:"", address:"", total_rooms:0, is_active:true}); setOpen(true); }} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-black text-[10px] uppercase tracking-widest">
              <Plus className="h-4 w-4" /> Нав
            </Button>
          </div>
        </div>

        {/* Global Stats Grid */}
        <div className="grid grid-cols-4 gap-4">
           {[
             { label: "Хобгоҳҳо", value: dormitories.length, icon: Home, tone: "blue" },
             { label: "Ҳуҷраҳо", value: dormitories.reduce((a,b)=>a+(b.total_rooms||0),0), icon: LayoutGrid, tone: "amber" },
             { label: "Иқоматкунандагон", value: Object.values(globalStats).reduce((a:any,b:any)=>a+b.residents,0), icon: Users, tone: "violet" },
             { label: "Дархостҳои нав", value: dormDetails?.applications.length || 0, icon: Activity, tone: "rose" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 hover:border-primary/10 transition-all cursor-default group">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform", 
                  s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : 
                  s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" : 
                  s.tone === "violet" ? "bg-violet-500 shadow-violet-500/20" : "bg-rose-500 shadow-rose-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div>
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                   <p className="text-xl font-black text-slate-800 leading-none mt-1">{s.value}</p>
                </div>
             </div>
           ))}
        </div>

        {/* Dormitories Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-[2rem]" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredDormitories.map((d: any) => (
              <div 
                key={d.id} 
                onClick={() => setSelectedDormId(d.id)}
                className="group relative h-52 rounded-[2.2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-indigo-500/20 transition-all duration-500 cursor-pointer overflow-hidden"
              >
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500/10 group-hover:bg-indigo-500 transition-colors" />
                
                <div className="p-8 flex flex-col h-full relative z-10 pl-10">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 text-indigo-600 flex items-center justify-center border border-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-500 shadow-sm">
                      <Home className="h-5 w-5" />
                    </div>
                    <div className={cn("w-2 h-2 rounded-full", d.is_active ? "bg-emerald-500" : "bg-slate-300")} />
                  </div>

                  <div className="flex-1">
                    <h3 className="text-[13px] font-black text-slate-800 leading-snug group-hover:text-indigo-600 transition-colors line-clamp-2">{d.name}</h3>
                    <p className="text-[9px] font-bold text-slate-400 mt-2 flex items-center gap-1.5 uppercase tracking-tighter">
                       <MapPin className="h-3 w-3" /> {d.address || "Суроға таъин нашудааст"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                     <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5">
                           <LayoutGrid className="h-3.5 w-3.5 text-blue-500" />
                           <span className="text-[10px] font-black text-slate-600">{d.total_rooms || 0} ҳуҷра</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                           <Users className="h-3.5 w-3.5 text-violet-500" />
                           <span className="text-[10px] font-black text-slate-600">{globalStats[d.id]?.residents || 0} нафар</span>
                        </div>
                     </div>
                     <div className="w-7 h-7 rounded-lg bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-indigo-600 group-hover:bg-indigo-50/50 transition-all">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                     </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dormitory Hub Dialog */}
      <Dialog open={!!selectedDormId} onOpenChange={(o) => !o && setSelectedDormId(null)}>
        <DialogContent className="max-w-[1200px] w-[95vw] h-[85vh] premium-glass border-white/40 p-0 overflow-hidden rounded-[2.5rem] shadow-2xl outline-none">
          {selectedDorm && (
            <div className="flex flex-col h-full bg-white/95">
              
              <div className="p-10 pb-6 border-b border-slate-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-xl shadow-indigo-500/20 shrink-0 transform -rotate-3 border-4 border-white">
                      <Home className="h-8 w-8" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1.5">
                         <h2 className="text-xl font-black text-slate-900 tracking-tight">{selectedDorm.name}</h2>
                         <SmartBadge variant="indigo" className="text-[8px] font-black px-2 py-0.5 uppercase tracking-widest">Active Building</SmartBadge>
                      </div>
                      <p className="text-xs font-medium text-slate-400 flex items-center gap-2"><MapPin className="h-3 w-3" /> {selectedDorm.address}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                     <Button variant="outline" onClick={() => { setEditingDorm(selectedDorm); setForm({name: selectedDorm.name, address: selectedDorm.address || "", total_rooms: selectedDorm.total_rooms || 0, is_active: selectedDorm.is_active}); setOpen(true); }} className="h-10 px-5 rounded-xl border-slate-100 hover:bg-slate-50 font-black text-[9px] uppercase tracking-widest gap-2">
                        <Edit className="h-4 w-4" /> Таҳрир
                     </Button>
                     <Button variant="ghost" onClick={() => deleteDorm(selectedDorm.id)} className="h-10 w-10 rounded-xl text-rose-500 hover:bg-rose-50 hover:text-rose-600">
                        <Trash2 className="h-4 w-4" />
                     </Button>
                  </div>
                </div>

                <Tabs defaultValue="residents" className="mt-8">
                  <TabsList className="h-11 bg-slate-50/50 p-1 rounded-xl border border-slate-100 gap-1">
                    {[
                      { id: "residents", label: "Иқоматкунандагон", icon: Users },
                      { id: "rooms", label: "Ҳуҷраҳо", icon: LayoutGrid },
                      { id: "apps", label: "Дархостҳо", icon: FileText },
                      { id: "settings", label: "Танзимот", icon: Zap },
                    ].map(t => (
                      <TabsTrigger key={t.id} value={t.id} className="h-9 px-6 rounded-lg data-[state=active]:bg-white data-[state=active]:text-indigo-600 data-[state=active]:shadow-sm font-black text-[8px] uppercase tracking-widest gap-2 transition-all">
                        {/* @ts-ignore */}
                        <t.icon className="h-3 w-3" /> {t.label}
                      </TabsTrigger>
                    ))}
                  </TabsList>

                  <div className="mt-8 h-[48vh] overflow-auto custom-scrollbar pr-2 pb-10">
                    
                    {/* Residents */}
                    <TabsContent value="residents" className="m-0 animate-in fade-in slide-in-from-right-2">
                       {detailsLoading ? <Skeleton className="h-40 w-full" /> : (
                         <div className="grid grid-cols-2 gap-4">
                           {dormDetails?.residents.map((r: any) => (
                             <div key={r.id} onClick={() => navigate(`/super-admin/students/${r.id}`)} className="p-4 rounded-[1.5rem] bg-white border border-slate-100 flex items-center gap-5 hover:border-indigo-500/30 hover:shadow-lg transition-all cursor-pointer group/r">
                                <Avatar className="h-12 w-12 rounded-xl border border-white shadow-sm"><AvatarFallback className="bg-indigo-50 text-indigo-600 font-black text-xs">{initials(r.last_name, r.first_name)}</AvatarFallback></Avatar>
                                <div className="min-w-0 flex-1">
                                   <h4 className="text-[11px] font-black text-slate-900 truncate">{r.last_name} {r.first_name}</h4>
                                   <p className="text-[9px] font-bold text-slate-400 mt-1 flex items-center gap-2 uppercase tracking-tighter">Ҳуҷраи {r.room}</p>
                                </div>
                                <ArrowUpRight className="h-3.5 w-3.5 text-slate-200 group-hover/r:text-indigo-600" />
                             </div>
                           ))}
                           {dormDetails?.residents.length === 0 && (
                             <div className="col-span-2 py-20 text-center bg-slate-50/50 rounded-[2rem] border border-dashed border-slate-200">
                                <Users className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                                <p className="text-slate-400 font-bold italic">Дар ин хобгоҳ касе иқомат намекунад.</p>
                             </div>
                           )}
                         </div>
                       )}
                    </TabsContent>

                    {/* Rooms */}
                    <TabsContent value="rooms" className="m-0 animate-in fade-in slide-in-from-right-2">
                       <div className="grid grid-cols-4 gap-4">
                          {dormDetails?.rooms.map((rm: any) => (
                            <div key={rm.id} className="p-5 rounded-[1.8rem] bg-white border border-slate-100 hover:border-amber-500/30 transition-all cursor-default group/rm">
                               <div className="flex items-center justify-between mb-4">
                                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-sm group-hover/rm:bg-amber-500 group-hover/rm:text-white transition-all shadow-sm">
                                    {rm.room_number}
                                  </div>
                                  <SmartBadge variant="neutral" className="text-[7px] font-black">{rm.floor}-қават</SmartBadge>
                               </div>
                               <div className="pt-3 border-t border-slate-50 flex items-center justify-between">
                                  <div className="flex items-center gap-1.5"><BedDouble className="h-3 w-3 text-slate-300" /><span className="text-[9px] font-black text-slate-400">Ҷойҳо: {rm.capacity || 0}</span></div>
                                  <div className={cn("w-1.5 h-1.5 rounded-full", rm.is_available ? "bg-emerald-500" : "bg-rose-500")} />
                               </div>
                            </div>
                          ))}
                       </div>
                    </TabsContent>

                    {/* Applications */}
                    <TabsContent value="apps" className="m-0 animate-in fade-in slide-in-from-right-2">
                       <div className="space-y-3">
                          {dormDetails?.applications.map((ap: any) => (
                            <div key={ap.id} className="p-4 rounded-[1.5rem] bg-white border border-slate-100 flex items-center justify-between hover:border-indigo-500/20 transition-all group/ap">
                               <div className="flex items-center gap-4">
                                  <Avatar className="h-10 w-10 rounded-xl shadow-sm border border-white group-hover/ap:rotate-6 transition-transform"><AvatarFallback className="bg-indigo-50 text-indigo-600 font-black text-[10px]">{initials(ap.student?.profile?.last_name, ap.student?.profile?.first_name)}</AvatarFallback></Avatar>
                                  <div>
                                     <p className="text-[11px] font-black text-slate-800 leading-tight">{ap.student?.profile?.last_name} {ap.student?.profile?.first_name}</p>
                                     <p className="text-[8px] font-black text-slate-400 uppercase mt-0.5 tracking-widest">{new Date(ap.created_at).toLocaleDateString()}</p>
                                  </div>
                               </div>
                               <div className="flex items-center gap-2">
                                  <Button variant="ghost" className="h-9 px-4 rounded-xl text-[9px] font-black uppercase text-indigo-600 hover:bg-indigo-50">Дидан</Button>
                                  <Button className="h-9 px-4 rounded-xl text-[9px] font-black uppercase bg-emerald-500 text-white hover:bg-emerald-600">Тасдиқ</Button>
                               </div>
                            </div>
                          ))}
                          {dormDetails?.applications.length === 0 && (
                             <div className="py-20 text-center bg-slate-50/50 rounded-[2rem] border border-dashed border-slate-200">
                                <FileText className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                                <p className="text-slate-400 font-bold italic">Дархости нав нест.</p>
                             </div>
                          )}
                       </div>
                    </TabsContent>

                  </div>
                </Tabs>
              </div>

              {/* Footer */}
              <div className="p-8 border-t border-slate-50 bg-white/80 flex items-center justify-between shrink-0">
                 <div className="flex items-center gap-6">
                    <div className="flex flex-col">
                       <span className="text-[8px] font-black uppercase tracking-widest text-slate-400">Infrastructure Manager</span>
                       <span className="text-[9px] font-black text-slate-900 mt-1 flex items-center gap-2">
                          <ShieldCheck className="h-3 w-3 text-emerald-500" /> Dormitory System v3.0
                       </span>
                    </div>
                 </div>
                 <Button variant="outline" onClick={() => setSelectedDormId(null)} className="h-10 px-10 rounded-xl font-black text-[9px] uppercase tracking-widest bg-slate-50 border-none hover:bg-slate-100 transition-colors">
                    Пӯшидан
                 </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-[2.2rem] border-none shadow-2xl">
          <div className="p-10 bg-indigo-500/5 border-b border-indigo-500/10 flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-[24px] bg-indigo-500 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/20 transform rotate-3"><Plus className="h-8 w-8" /></div>
            <div>
              <DialogTitle className="text-lg font-black text-slate-900">{editingDorm ? "Таҳрири Хобгоҳ" : "Навсозии Хобгоҳ"}</DialogTitle>
              <div className="flex items-center justify-center gap-2 mt-2">
                 <div className="h-px w-6 bg-slate-200" />
                 <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Манзил</span>
                 <div className="h-px w-6 bg-slate-200" />
              </div>
            </div>
          </div>
          <div className="p-8 space-y-5 bg-white">
            <div className="space-y-2.5">
               <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><Home className="h-3 w-3" /> Номи хобгоҳ *</Label>
               <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" placeholder="Масалан: Хобгоҳи №1" />
            </div>
            <div className="space-y-2.5">
               <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><MapPin className="h-3 w-3" /> Суроға</Label>
               <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" placeholder="Кӯчаи..." />
            </div>
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-2.5">
                  <Label className="text-[9px] font-black uppercase text-slate-400 ml-1.5 flex items-center gap-2"><LayoutGrid className="h-3 w-3" /> Ҳуҷраҳо</Label>
                  <Input type="number" value={form.total_rooms} onChange={(e) => setForm({ ...form, total_rooms: Number(e.target.value) })} className="h-12 rounded-xl bg-slate-50 border-none font-black text-xs" />
               </div>
               <div className="space-y-2.5 flex flex-col justify-end">
                  <Button variant={form.is_active ? "default" : "outline"} onClick={() => setForm({ ...form, is_active: !form.is_active })} className={cn("h-12 rounded-xl font-black text-[10px] uppercase tracking-widest", form.is_active ? "bg-emerald-500 hover:bg-emerald-600 text-white" : "bg-slate-50 text-slate-400 border-none")}>
                     {form.is_active ? "Фаъол" : "Ғайрифаъол"}
                  </Button>
               </div>
            </div>
          </div>
          <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 gap-3">
            <Button variant="ghost" onClick={() => setOpen(false)} className="h-12 px-7 rounded-xl font-black text-[9px] uppercase tracking-widest text-slate-400">Бекор кардан</Button>
            <Button onClick={saveDorm} disabled={saving} className="h-12 px-10 rounded-xl premium-shadow font-black text-[9px] uppercase tracking-widest bg-indigo-600 text-white flex-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Захира ва сабт"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
