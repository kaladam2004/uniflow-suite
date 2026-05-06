import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { 
  BookOpen, Edit, Plus, Trash2, Search, Filter, 
  Layers, CreditCard, ChevronRight, Loader2, X, Info
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function HodSubjectsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editingSubject, setEditingSubject] = useState<any>(null);
  const [form, setForm] = useState({ 
    name_tg: "", 
    name_ru: "", 
    code: "", 
    credits: "4", 
    subject_type: "mandatory" 
  });
  const [saving, setSaving] = useState(false);

  // Get department info
  const hodRole = roles.find(r => r.role === 'head_of_department');
  const departmentId = hodRole?.department_id;

  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ["hod-subjects-page", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("*")
        .eq("department_id", departmentId!)
        .is("deleted_at", null)
        .order("name_tg");
      return data ?? [];
    },
  });

  const saveSubject = async () => {
    if (!form.name_tg) {
      toast.error("Номи фанро дохил кунед");
      return;
    }
    try {
      setSaving(true);
      const payload = {
        department_id: departmentId,
        name_tg: form.name_tg,
        name_ru: form.name_ru || null,
        code: form.code || null,
        credits: parseInt(form.credits) || 0,
        subject_type: form.subject_type,
      };

      if (editingSubject) {
        const { error } = await supabase.from("subjects").update(payload as any).eq("id", editingSubject.id);
        if (error) throw error;
        toast.success("Фан навсозӣ шуд");
      } else {
        const { error } = await supabase.from("subjects").insert([payload] as any);
        if (error) throw error;
        toast.success("Фан илова шуд");
      }
      
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["hod-subjects-page"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteSubject = async (id: string) => {
    if (!confirm("Оё шумо мутмаинед, ки ин фанро хориҷ кардан мехоҳед?")) return;
    try {
       const { error } = await supabase
         .from("subjects")
         .update({ deleted_at: new Date().toISOString() } as any)
         .eq("id", id);
       
       if (error) throw error;
       toast.success("Фан хориҷ карда шуд");
       qc.invalidateQueries({ queryKey: ["hod-subjects-page"] });
    } catch (e: any) {
       toast.error(e.message);
    }
  };

  const handleEdit = (s: any) => {
    setEditingSubject(s);
    setForm({
      name_tg: s.name_tg || "",
      name_ru: s.name_ru || "",
      code: s.code || "",
      credits: s.credits ? s.credits.toString() : "4",
      subject_type: s.subject_type || "mandatory",
    });
    setOpen(true);
  };

  const handleAdd = () => {
    setEditingSubject(null);
    setForm({ name_tg: "", name_ru: "", code: "", credits: "4", subject_type: "mandatory" });
    setOpen(true);
  };

  const filtered = subjects.filter((s: any) => 
    s.name_tg.toLowerCase().includes(search.toLowerCase()) || 
    (s.code ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <BookOpen className="h-3 w-3 mr-1" />
              Барномаи таълимӣ
            </div>
            <h1 className="premium-h1">Фанҳои кафедра</h1>
            <p className="premium-subtitle">Идоракунии каталог ва мундариҷаи фанҳои таълимии кафедра.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи фан..."
                className="h-10 pl-10 w-[240px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Button onClick={handleAdd} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
               <Plus className="h-4 w-4" />
               Фанни нав
            </Button>
          </div>
        </div>

        {/* ── Table/Grid ────────────────────────────────────── */}
        <div className="premium-card overflow-hidden">
           <div className="p-5 border-b bg-white/50 flex items-center justify-between">
              <h3 className="font-bold text-sm">Каталоги фанҳо ({filtered.length})</h3>
              <div className="flex items-center gap-2">
                 <SmartBadge variant="info" className="text-[9px]">Ҳамагӣ: {subjects.length}</SmartBadge>
              </div>
           </div>

           <div className="overflow-x-auto">
              <table className="smart-table w-full">
                 <thead>
                    <tr>
                       <th>Фан</th>
                       <th>Код</th>
                       <th className="text-center">Кредит</th>
                       <th>Намуд</th>
                       <th className="text-right">Амалҳо</th>
                    </tr>
                 </thead>
                 <tbody>
                    {isLoading ? (
                       Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i}>
                             <td colSpan={5}><Skeleton className="h-12 w-full" /></td>
                          </tr>
                       ))
                    ) : filtered.length === 0 ? (
                       <tr><td colSpan={5} className="py-20 text-center text-muted-foreground italic">Фанҳо ёфт нашуданд</td></tr>
                    ) : (
                       filtered.map((s: any) => (
                          <tr key={s.id} className="group transition-colors hover:bg-slate-50/50">
                             <td>
                                <div className="flex flex-col">
                                   <span className="font-bold text-sm group-hover:text-primary transition-colors">{s.name_tg}</span>
                                   <span className="text-[10px] text-muted-foreground italic">{s.name_ru || "—"}</span>
                                </div>
                             </td>
                             <td>
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-bold border border-slate-200 shadow-sm">
                                   {s.code || "—"}
                                </span>
                             </td>
                             <td className="text-center">
                                <div className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-600 font-black text-xs">
                                   {s.credits}
                                </div>
                             </td>
                             <td>
                                <SmartBadge variant={s.subject_type === "mandatory" ? "violet" : "info"} className="text-[9px]">
                                   {s.subject_type === "mandatory" ? "Ҳатмӣ" : "Интихобӣ"}
                                </SmartBadge>
                             </td>
                             <td className="text-right">
                                <div className="flex items-center justify-end gap-2">
                                   <Button variant="ghost" size="sm" onClick={() => handleEdit(s)} className="h-8 w-8 p-0 rounded-lg hover:bg-primary/10 hover:text-primary">
                                      <Edit className="h-4 w-4" />
                                   </Button>
                                   <Button variant="ghost" size="sm" onClick={() => deleteSubject(s.id)} className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600">
                                      <Trash2 className="h-4 w-4" />
                                   </Button>
                                   <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all cursor-pointer">
                                      <ChevronRight className="h-4 w-4" />
                                   </div>
                                </div>
                             </td>
                          </tr>
                       ))
                    )}
                 </tbody>
              </table>
           </div>
        </div>

      </div>

      {/* ── Dialog ────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                   {editingSubject ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                </div>
                <div>
                   <DialogTitle className="text-lg font-black tracking-tight">{editingSubject ? "Таҳрири фан" : "Фанни нав"}</DialogTitle>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Каталоги таълимӣ</p>
                </div>
             </div>
             <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
                <X className="h-4 w-4" />
             </Button>
          </div>
          
          <div className="p-8 space-y-6">
             <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Коди фан</Label>
                      <Input 
                         value={form.code} 
                         onChange={(e) => setForm({ ...form, code: e.target.value })} 
                         className="h-11 rounded-xl bg-white/80 border-slate-200 font-mono font-bold text-xs"
                         placeholder="CS101"
                      />
                   </div>
                   <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Миқдори кредит</Label>
                      <Input 
                         type="number"
                         value={form.credits} 
                         onChange={(e) => setForm({ ...form, credits: e.target.value })} 
                         className="h-11 rounded-xl bg-white/80 border-slate-200 font-black"
                      />
                   </div>
                </div>

                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Номи фан (Тоҷикӣ) *</Label>
                   <Input 
                      value={form.name_tg} 
                      onChange={(e) => setForm({ ...form, name_tg: e.target.value })} 
                      className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"
                   />
                </div>

                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Номи фан (Русӣ)</Label>
                   <Input 
                      value={form.name_ru} 
                      onChange={(e) => setForm({ ...form, name_ru: e.target.value })} 
                      className="h-12 rounded-xl bg-white/80 border-slate-200 font-medium"
                   />
                </div>

                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Намуди фан</Label>
                   <Select value={form.subject_type} onValueChange={(v) => setForm({ ...form, subject_type: v })}>
                    <SelectTrigger className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold">
                       <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl shadow-2xl">
                       <SelectItem value="mandatory" className="py-3">Ҳатмӣ (Mandatory)</SelectItem>
                       <SelectItem value="elective" className="py-3">Интихобӣ (Elective)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
             </div>

             <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 flex gap-3">
                <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                <p className="text-[10px] text-blue-700 leading-relaxed font-medium">
                   Диққат! Тағйир додани маълумоти фан метавонад ба ҷадвали ҷорӣ ва нақшаҳои таълимӣ таъсир расонад.
                </p>
             </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
               Бекор
            </Button>
            <Button onClick={saveSubject} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
               {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Сабт ва захира"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
