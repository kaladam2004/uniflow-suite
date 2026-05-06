import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { 
  Users, Edit, Trash2, UserPlus, Search, Filter, Mail, Phone, 
  Briefcase, GraduationCap, Clock, ChevronRight, Loader2, X 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function HodTeachersPage() {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const [form, setForm] = useState({ position: "", academic_degree: "", experience_years: "" });
  const [saving, setSaving] = useState(false);

  // Get department info
  const hodRole = roles.find(r => r.role === 'head_of_department');
  const departmentId = hodRole?.department_id;
  const facultyId = hodRole?.faculty_id;

  const { data: teachers = [], isLoading } = useQuery({
    queryKey: ["hod-teachers-full", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("*, profile:profiles(user_id, first_name, last_name, email, phone, avatar_url)")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const saveTeacher = async () => {
    if (!editingTeacher) return;
    try {
      setSaving(true);
      const { error } = await supabase.from("teacher_profiles").update({
        position: form.position,
        academic_degree: form.academic_degree,
        experience_years: parseInt(form.experience_years, 10) || 0,
      } as any).eq("id", editingTeacher.id);
      
      if (error) throw error;
      
      toast.success("Маълумот навсозӣ шуд");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["hod-teachers-full"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteTeacher = async (id: string) => {
    if (!confirm("Оё шумо мутмаинед, ки ин омӯзгорро аз кафедра хориҷ кардан мехоҳед?")) return;
    try {
       const { error } = await supabase
         .from("teacher_profiles")
         .update({ deleted_at: new Date().toISOString() } as any)
         .eq("id", id);
       
       if (error) throw error;
       toast.success("Омӯзгор хориҷ карда шуд");
       qc.invalidateQueries({ queryKey: ["hod-teachers-full"] });
    } catch (e: any) {
       toast.error(e.message);
    }
  };

  const handleEdit = (t: any) => {
    setEditingTeacher(t);
    setForm({
      position: t.position || "",
      academic_degree: t.academic_degree || "",
      experience_years: t.experience_years ? t.experience_years.toString() : "",
    });
    setOpen(true);
  };

  const filtered = teachers.filter((t: any) => {
     const name = `${t.profile?.last_name} ${t.profile?.first_name}`.toLowerCase();
     return name.includes(search.toLowerCase()) || (t.position ?? "").toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Users className="h-3 w-3 mr-1" />
              Ҳайати таълимӣ
            </div>
            <h1 className="premium-h1">Омӯзгорони кафедра</h1>
            <p className="premium-subtitle">Идоракунии ҳайати профессорону омӯзгорони кафедра ва таҷрибаи онҳо.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ҷустуҷӯи омӯзгор..."
                className="h-10 pl-10 w-[240px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Button className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
               <UserPlus className="h-4 w-4" />
               Иловаи омӯзгор
            </Button>
          </div>
        </div>

        {/* ── Grid ───────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
           {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                 <div key={i} className="premium-card p-6 space-y-4">
                    <div className="flex items-center gap-4">
                       <Skeleton className="h-12 w-12 rounded-2xl" />
                       <div className="space-y-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-20" />
                       </div>
                    </div>
                    <Skeleton className="h-20 w-full rounded-xl" />
                 </div>
              ))
           ) : filtered.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-slate-50/50 rounded-3xl border border-dashed border-slate-200">
                 <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <Users className="h-8 w-8 text-slate-300" />
                 </div>
                 <h3 className="font-bold text-slate-700">Омӯзгорон нестанд</h3>
                 <p className="text-xs text-muted-foreground mt-1">Ягон омӯзгор ба ин кафедра вобаста нашудааст.</p>
              </div>
           ) : (
              filtered.map((t: any) => (
                 <div key={t.id} className="premium-card p-6 group hover:border-primary/30 transition-all hover:shadow-xl hover:-translate-y-1 relative overflow-hidden flex flex-col h-full">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
                       <GraduationCap className="h-16 w-16 text-primary" />
                    </div>

                    <div className="flex items-start gap-4 mb-5">
                       <Avatar className="h-14 w-14 rounded-2xl ring-2 ring-white shadow-md">
                          {t.profile?.avatar_url && <img src={t.profile.avatar_url} className="object-cover" />}
                          <AvatarFallback className="bg-primary/5 text-primary text-sm font-black">
                             {initials(t.profile?.last_name, t.profile?.first_name)}
                          </AvatarFallback>
                       </Avatar>
                       <div className="min-w-0">
                          <h4 className="font-bold text-sm leading-tight group-hover:text-primary transition-colors truncate">
                             {t.profile?.last_name} {t.profile?.first_name}
                          </h4>
                          <div className="mt-1.5">
                             <SmartBadge variant="info" className="text-[9px] px-2 py-0.5">
                                {t.position || "Омӯзгор"}
                             </SmartBadge>
                          </div>
                       </div>
                    </div>

                    <div className="space-y-3 flex-1">
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{t.profile?.email ?? "Email мавҷуд нест"}</span>
                       </div>
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{t.profile?.phone ?? "Телефон мавҷуд нест"}</span>
                       </div>
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <GraduationCap className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{t.academic_degree ?? "Дараҷа мавҷуд нест"}</span>
                       </div>
                       <div className="flex items-center gap-3 text-xs text-slate-600 font-medium">
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>Таҷриба: <span className="font-black text-slate-800">{t.experience_years ?? 0} сол</span></span>
                       </div>
                    </div>

                    <div className="mt-6 pt-5 border-t border-slate-50 flex items-center justify-between">
                       <div className="flex items-center gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(t)} className="h-8 w-8 p-0 rounded-lg hover:bg-primary/10 hover:text-primary">
                             <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteTeacher(t.id)} className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600">
                             <Trash2 className="h-4 w-4" />
                          </Button>
                       </div>
                       <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all cursor-pointer">
                          <ChevronRight className="h-4 w-4" />
                       </div>
                    </div>
                 </div>
              ))
           )}
        </div>

      </div>

      {/* ── Edit Modal ─────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                   <Edit className="h-5 w-5" />
                </div>
                <div>
                   <DialogTitle className="text-lg font-black tracking-tight">Таҳрири маълумот</DialogTitle>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Омӯзгори кафедра</p>
                </div>
             </div>
             <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
                <X className="h-4 w-4" />
             </Button>
          </div>
          
          <div className="p-8 space-y-6">
             <div className="space-y-4">
                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1">Вазифа (масалан: Дотсент)</Label>
                   <Input 
                      value={form.position} 
                      onChange={(e) => setForm({ ...form, position: e.target.value })} 
                      className="h-12 rounded-xl bg-white/80 border-slate-200 focus:ring-primary/20 focus:border-primary/30 transition-all font-medium"
                   />
                </div>

                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1">Дараҷаи илмӣ</Label>
                   <Input 
                      value={form.academic_degree} 
                      onChange={(e) => setForm({ ...form, academic_degree: e.target.value })} 
                      className="h-12 rounded-xl bg-white/80 border-slate-200 focus:ring-primary/20 focus:border-primary/30 transition-all font-medium"
                   />
                </div>

                <div className="space-y-2">
                   <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1">Таҷриба (сол)</Label>
                   <Input 
                      type="number" 
                      value={form.experience_years} 
                      onChange={(e) => setForm({ ...form, experience_years: e.target.value })} 
                      className="h-12 rounded-xl bg-white/80 border-slate-200 focus:ring-primary/20 focus:border-primary/30 transition-all font-medium"
                   />
                </div>
             </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
               Бекор
            </Button>
            <Button onClick={saveTeacher} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
               {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Сабт ва навсозӣ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
