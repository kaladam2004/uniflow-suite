import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge, useConfirm } from "@/components/smart";
import {
  DoorOpen, Plus, Edit, Trash2, Search, Monitor, Laptop, 
  Users, Presentation, Snowflake, Cpu, Loader2, 
  ArrowUpRight, X, Building2, Layers, MapPin, 
  Activity, ShieldCheck, Zap, Info, Calendar, Clock,
  Microscope, Library, CheckCircle2, Filter
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ClassroomsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { confirm, dialog } = useConfirm();

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [form, setForm] = useState({ number: "", building: "", capacity: 30, type: "lecture" as any });
  const [saving, setSaving] = useState(false);

  const [filterBuilding, setFilterBuilding] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterCapacity, setFilterCapacity] = useState<string>("all");

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  const { data: classrooms = [], isLoading } = useQuery({
    queryKey: ["admin-classrooms-ultra-fix"],
    queryFn: async () => {
      const { data, error } = await supabase.from("classrooms").select("*").is("deleted_at", null).order("number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const selectedRoom = classrooms.find((r: any) => r.id === selectedRoomId);

  const uniqueBuildings = useMemo(() => {
    const b = new Set(classrooms.map((r: any) => r.building).filter(Boolean));
    return Array.from(b).sort();
  }, [classrooms]);

  const filteredItems = useMemo(() => {
    return classrooms.filter((r: any) => {
      const matchesSearch = (r.number ?? "").toLowerCase().includes(search.toLowerCase()) || 
                            (r.building ?? "").toLowerCase().includes(search.toLowerCase());
      const matchesBuilding = filterBuilding === "all" || r.building === filterBuilding;
      const matchesType = filterType === "all" || r.type === filterType;
      
      let matchesCapacity = true;
      if (filterCapacity === "small") matchesCapacity = r.capacity <= 20;
      else if (filterCapacity === "medium") matchesCapacity = r.capacity > 20 && r.capacity <= 50;
      else if (filterCapacity === "large") matchesCapacity = r.capacity > 50;

      return matchesSearch && matchesBuilding && matchesType && matchesCapacity;
    });
  }, [classrooms, search, filterBuilding, filterType, filterCapacity]);

  const saveRoom = async () => {
    if (!form.number.trim()) return toast.error("Рақами аудиторияро дохил кунед");
    if (!form.building.trim()) return toast.error("Биноро интихоб кунед");
    setSaving(true);
    try {
      if (editingItem) await supabase.from("classrooms").update(form).eq("id", editingItem.id);
      else await supabase.from("classrooms").insert([form]);
      setOpen(false); qc.invalidateQueries({ queryKey: ["admin-classrooms-ultra-fix"] });
      toast.success("Сабт шуд");
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const deleteRoom = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const ok = await confirm({ title: "Нест кардан", description: "Оё шумо боварӣ доред?" });
    if (!ok) return;
    await supabase.from("classrooms").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-classrooms-ultra-fix"] });
    toast.success("Нест карда шуд");
  };

  return (
    <div className="premium-page animate-in fade-in duration-500">
      {dialog}
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 shadow-sm border border-emerald-500/10"><DoorOpen className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Аудиторияҳо</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <MapPin className="h-3 w-3" /> Фондҳои таълимӣ • Smart Management
                </p>
             </div>
          </div>

          <div className="flex items-center gap-4 bg-white/40 backdrop-blur-xl p-2 rounded-3xl border border-white shadow-sm overflow-x-auto no-scrollbar max-w-full">
            <div className="relative group shrink-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Ҷустуҷӯ..."
                className="h-11 pl-10 w-[180px] rounded-2xl bg-white border-none shadow-none font-bold text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Select value={filterBuilding} onValueChange={setFilterBuilding}>
               <SelectTrigger className="h-11 w-[140px] rounded-2xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Бино" /></SelectTrigger>
               <SelectContent className="rounded-2xl border-none shadow-2xl p-1">
                  <SelectItem value="all" className="rounded-xl font-bold text-xs py-3">Ҳамаи биноҳо</SelectItem>
                  {uniqueBuildings.map(b => <SelectItem key={b} value={b} className="rounded-xl font-bold text-xs py-3">Бинои {b}</SelectItem>)}
               </SelectContent>
            </Select>

            <Select value={filterType} onValueChange={setFilterType}>
               <SelectTrigger className="h-11 w-[120px] rounded-2xl bg-white border-none text-xs font-bold shadow-none shrink-0"><SelectValue placeholder="Навъ" /></SelectTrigger>
               <SelectContent className="rounded-2xl border-none shadow-2xl p-1">
                  <SelectItem value="all" className="rounded-xl font-bold text-xs py-3">Ҳамаи навъҳо</SelectItem>
                  <SelectItem value="lecture" className="rounded-xl font-bold text-xs py-3">Лексия</SelectItem>
                  <SelectItem value="lab" className="rounded-xl font-bold text-xs py-3">Лаборатория</SelectItem>
               </SelectContent>
            </Select>

            <Button onClick={() => { setEditingItem(null); setForm({number:"", building:"", capacity:30, type:"lecture"}); setOpen(true); }} className="h-11 px-8 rounded-2xl premium-shadow gap-3 font-black text-[11px] uppercase tracking-widest bg-emerald-600 hover:bg-emerald-700 text-white border-none transition-all shrink-0 ml-2">
              <Plus className="h-5 w-5" /> Нав
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
           {[
             { label: "Ҷамъ", value: classrooms.length, icon: Library, tone: "emerald" },
             { label: "Филтршуда", value: filteredItems.length, icon: Filter, tone: "blue" },
             { label: "Ғунҷоиш", value: filteredItems.reduce((acc, r) => acc + (r.capacity || 0), 0), icon: Users, tone: "violet" },
             { label: "Фаъол", value: classrooms.filter(r=>r.is_active).length, icon: Activity, tone: "emerald" },
           ].map((s, i) => (
             <div key={i} className="p-6 rounded-[2.5rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 hover:border-emerald-500/10 transition-all cursor-default group">
                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform", 
                  s.tone === "emerald" ? "bg-emerald-500 shadow-emerald-500/20" : s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : "bg-violet-500 shadow-violet-500/20")}>
                   <s.icon className="h-6 w-6" />
                </div>
                <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p><p className="text-2xl font-black text-slate-800 leading-none mt-1.5">{s.value}</p></div>
             </div>
           ))}
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-52 rounded-[2.2rem]" />)}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-24 text-center space-y-5 bg-white/40 rounded-[3rem] border border-dashed border-slate-200">
             <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-300 mx-auto"><Search className="h-10 w-10" /></div>
             <p className="text-slate-400 font-bold italic text-sm">Аудиторияҳо мувофиқи филтр ёфт нашуданд.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pb-20">
            {filteredItems.map((r: any) => (
              <div 
                key={r.id} 
                onClick={() => setSelectedRoomId(r.id)}
                className="group relative h-56 rounded-[2.5rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-emerald-500/20 transition-all duration-500 cursor-pointer overflow-hidden hover:-translate-y-1"
              >
                <div className="absolute left-0 top-0 bottom-0 w-2 bg-emerald-500/10 group-hover:bg-emerald-500 transition-colors" />
                <div className="p-8 flex flex-col h-full relative z-10 pl-10">
                   <div className="flex items-start justify-between mb-5">
                      <div className="w-12 h-12 rounded-2xl bg-slate-50 text-emerald-600 flex items-center justify-center border border-slate-100 group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-sm">
                        {r.type === 'lab' ? <Cpu className="h-6 w-6" /> : <Presentation className="h-6 w-6" />}
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-emerald-500 transition-all"><ArrowUpRight className="h-4 w-4" /></div>
                   </div>
                   <div className="flex-1">
                      <h3 className="text-[15px] font-black text-slate-800 leading-snug group-hover:text-emerald-600 transition-colors line-clamp-1">Аудиторияи {r.number}</h3>
                      <div className="flex items-center gap-2 mt-3">
                         <Building2 className="h-3.5 w-3.5 text-slate-300" />
                         <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Бинои {r.building}</p>
                      </div>
                   </div>
                   <div className="flex items-center justify-between pt-5 border-t border-slate-50">
                      <div className="flex items-center gap-3">
                         <div className="flex items-center gap-1.5"><Users className="h-4 w-4 text-emerald-500" /><span className="text-[11px] font-black text-slate-600">{r.capacity}</span></div>
                      </div>
                      <SmartBadge variant={r.is_active ? "success" : "neutral"} className="text-[7px] px-2 py-0.5 uppercase tracking-widest font-black">{r.is_active ? "Active" : "Locked"}</SmartBadge>
                   </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Classroom Hub */}
      <Dialog open={!!selectedRoomId} onOpenChange={(o) => !o && setSelectedRoomId(null)}>
        <DialogContent className="max-w-[1100px] w-[95vw] h-[80vh] premium-glass border-white/40 p-0 overflow-hidden rounded-[3rem] shadow-2xl outline-none">
          {selectedRoom && (
            <div className="flex flex-col h-full bg-white/95">
              <div className="p-12 pb-8 border-b border-slate-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-8">
                    <div className="w-20 h-20 rounded-[2rem] bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-2xl shadow-emerald-500/20 shrink-0 transform -rotate-3 border-4 border-white">
                      <DoorOpen className="h-10 w-10" />
                    </div>
                    <div>
                      <div className="flex items-center gap-4 mb-2">
                         <h2 className="text-2xl font-black text-slate-900 tracking-tight">Аудиторияи {selectedRoom.number}</h2>
                         <SmartBadge variant="success" className="text-[9px] font-black px-3 py-1 uppercase tracking-widest">Authorized Space</SmartBadge>
                      </div>
                      <p className="text-sm font-medium text-slate-400 flex items-center gap-4">
                         <MapPin className="h-4 w-4 text-emerald-500" /> Бинои {selectedRoom.building} • <Users className="h-4 w-4 text-emerald-500" /> Ғунҷоиш: {selectedRoom.capacity} нафар
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                     <Button variant="ghost" size="icon" onClick={() => { setEditingItem(selectedRoom); setForm({number: selectedRoom.number, building: selectedRoom.building, capacity: selectedRoom.capacity, type: selectedRoom.type}); setOpen(true); }} className="h-12 w-12 rounded-2xl bg-slate-50 text-slate-400 hover:text-emerald-600 hover:bg-white hover:shadow-lg transition-all"><Edit className="h-5 w-5" /></Button>
                     <Button variant="ghost" size="icon" onClick={(e) => deleteRoom(e, selectedRoom.id)} className="h-12 w-12 rounded-2xl bg-slate-50 text-slate-400 hover:text-rose-600 hover:bg-white hover:shadow-lg transition-all"><Trash2 className="h-5 w-5" /></Button>
                  </div>
                </div>
              </div>
              
              <div className="flex-1 overflow-auto custom-scrollbar">
                <div className="p-12 space-y-12">
                   <div className="grid grid-cols-3 gap-10">
                      <div className="col-span-2 grid grid-cols-2 gap-6">
                         {[
                           { label: "Навъ", value: selectedRoom.type === 'laboratory' ? "Лаборатория" : "Лексия", icon: selectedRoom.type === 'laboratory' ? Microscope : Presentation, tone: "emerald" },
                           { label: "Бино", value: `Бинои ${selectedRoom.building}`, icon: Building2, tone: "blue" },
                           { label: "Ҳолат", value: selectedRoom.is_active ? "Фаъол" : "Ғайрифаъол", icon: Activity, tone: "violet" },
                           { label: "Ғунҷоиш", value: `${selectedRoom.capacity} нафар`, icon: Users, tone: "emerald" },
                         ].map((s, i) => (
                           <div key={i} className="p-8 rounded-[2.5rem] bg-white border border-slate-100 shadow-sm flex items-center gap-6 hover:shadow-md transition-shadow">
                              <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg", s.tone === "emerald" ? "bg-emerald-500 shadow-emerald-500/20" : s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : "bg-violet-500 shadow-violet-500/20")}>
                                 <s.icon className="h-7 w-7" />
                              </div>
                              <div><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p><p className="text-lg font-black text-slate-900 mt-1.5">{s.value}</p></div>
                           </div>
                         ))}
                      </div>
                      <div className="p-8 rounded-[3rem] bg-slate-50 border border-slate-100 space-y-8">
                         <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-3"><Info className="h-4 w-4" /> Тавсиф ва таҷҳизот</h4>
                         <div className="space-y-5">
                            {[
                                { n: "Projector", ok: true },
                                { n: "Air Conditioning", ok: true },
                                { n: "High-speed Wi-Fi", ok: true },
                                { n: "Sound System", ok: false }
                            ].map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs font-black text-slate-500 border-b border-white pb-4">
                                    <span>{item.n}</span>
                                    {item.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <X className="h-4 w-4 text-slate-200" />}
                                </div>
                            ))}
                         </div>
                      </div>
                   </div>
                </div>
              </div>

              <div className="p-10 border-t border-slate-50 bg-white/80 flex items-center justify-between shrink-0">
                 <div className="flex items-center gap-4 px-12">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600"><ShieldCheck className="h-5 w-5" /></div>
                    <span className="text-[11px] font-black text-slate-900 uppercase tracking-widest">Classroom Management Hub</span>
                 </div>
                 <Button variant="outline" onClick={() => setSelectedRoomId(null)} className="h-12 px-12 rounded-2xl font-black text-[10px] uppercase tracking-widest bg-slate-50 border-none hover:bg-slate-100 transition-all">Пӯшидан</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add/Edit Form Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg p-0 overflow-hidden rounded-[3rem] border-none shadow-2xl outline-none">
          <div className="p-12 bg-emerald-500/5 border-b border-emerald-500/10 flex flex-col items-center text-center gap-6">
            <div className="w-20 h-20 rounded-[2rem] bg-emerald-600 text-white flex items-center justify-center shadow-2xl shadow-emerald-500/30 transform rotate-3">
               <Plus className="h-10 w-10" />
            </div>
            <DialogTitle className="text-2xl font-black text-slate-900">{editingItem ? "Таҳрири Аудитория" : "Нави Аудитория"}</DialogTitle>
          </div>
          
          <div className="p-10 space-y-6 bg-white">
            <div className="space-y-3">
               <Label className="text-[10px] font-black uppercase text-slate-400 ml-2 flex items-center gap-2"><Zap className="h-3.5 w-3.5 text-emerald-500" /> Рақами хона</Label>
               <Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} className="h-14 rounded-2xl bg-slate-50 border-none font-black text-sm shadow-none px-6 focus:ring-2 ring-emerald-500/10" placeholder="Масалан: 305" />
            </div>

            <div className="grid grid-cols-2 gap-6">
               <div className="space-y-3">
                  <Label className="text-[10px] font-black uppercase text-slate-400 ml-2 flex items-center gap-2"><Building2 className="h-3.5 w-3.5 text-emerald-500" /> Бино</Label>
                  <Select value={form.building} onValueChange={(v) => setForm({...form, building: v})}>
                    <SelectTrigger className="h-14 rounded-2xl bg-slate-50 border-none font-black text-sm shadow-none px-6">
                      <SelectValue placeholder="Интихоб" />
                    </SelectTrigger>
                    <SelectContent className="rounded-2xl border-none shadow-2xl p-2">
                       {uniqueBuildings.map(b => <SelectItem key={b} value={b} className="rounded-xl font-bold py-3">Бинои {b}</SelectItem>)}
                       <SelectItem value="new" className="rounded-xl font-black py-3 text-emerald-600 border-t mt-2">+ Бинои нав</SelectItem>
                    </SelectContent>
                  </Select>
               </div>
               <div className="space-y-3">
                  <Label className="text-[10px] font-black uppercase text-slate-400 ml-2 flex items-center gap-2"><Users className="h-3.5 w-3.5 text-emerald-500" /> Ғунҷоиш</Label>
                  <Input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className="h-14 rounded-2xl bg-slate-50 border-none font-black text-sm shadow-none px-6" />
               </div>
            </div>

            <div className="space-y-3">
               <Label className="text-[10px] font-black uppercase text-slate-400 ml-2 flex items-center gap-2"><Info className="h-3.5 w-3.5 text-emerald-500" /> Навъи аудитория</Label>
               <Select value={form.type} onValueChange={(v) => setForm({...form, type: v})}>
                  <SelectTrigger className="h-14 rounded-2xl bg-slate-50 border-none font-black text-sm shadow-none px-6">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-none shadow-2xl p-2">
                     <SelectItem value="lecture" className="rounded-xl font-bold py-4">Лексия</SelectItem>
                     <SelectItem value="lab" className="rounded-xl font-bold py-4">Лаборатория</SelectItem>
                  </SelectContent>
               </Select>
            </div>
          </div>

          <DialogFooter className="p-10 bg-slate-50 border-t border-slate-100 gap-4">
            <Button variant="ghost" onClick={() => setOpen(false)} className="h-14 px-8 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-400 hover:bg-white transition-all">Бекор</Button>
            <Button onClick={saveRoom} disabled={saving} className="h-14 px-12 rounded-2xl premium-shadow font-black text-xs uppercase tracking-widest bg-emerald-600 text-white flex-1 hover:bg-emerald-700 transition-all">
               {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : "Захира ва сабт"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
