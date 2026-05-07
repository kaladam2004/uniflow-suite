import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import {
  Building2, Plus, Edit, Trash2, Search, Users, BookOpen,
  ChevronRight, Loader2, X, Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { cn } from "@/lib/utils";

export default function DeanDepartmentsPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1]; // 'dean' or 'vice-dean'
  
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingDep, setEditingDep] = useState<any | null>(null);
  const [form, setForm] = useState({ name_tg: "", name_ru: "", code: "", description: "" });
  const [saving, setSaving] = useState(false);
  
  const { data: departments = [], isLoading } = useQuery({
    queryKey: ["dean-departments", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("departments")
        .select("id, code, name_tg, name_ru, description")
        .eq("faculty_id", facultyId!)
        .is("deleted_at", null)
        .order("code");
      return data ?? [];
    },
  });

  const [selectedDepId, setSelectedDepId] = useState<string | null>(null);
  const selectedDep = departments.find((d: any) => d.id === selectedDepId);

  const { data: deptDetails } = useQuery({
    queryKey: ["dean-dept-details", selectedDepId],
    enabled: !!selectedDepId,
    queryFn: async () => {
      const [{ data: teachers }, { data: subjects }] = await Promise.all([
        supabase
          .from("user_roles")
          .select("user_id, profiles(first_name, last_name)")
          .eq("department_id", selectedDepId!)
          .eq("role", "teacher")
          .is("revoked_at", null),
        supabase
          .from("subjects")
          .select("id, name_tg, credits")
          .eq("department_id", selectedDepId!)
          .is("deleted_at", null)
      ]);

      return {
        teachers: (teachers ?? []).map((t: any) => ({
          id: t.user_id,
          full_name: `${t.profiles?.last_name || ""} ${t.profiles?.first_name || ""}`.trim()
        })),
        subjects: subjects ?? []
      };
    }
  });

  const deptIds = (departments as any[]).map((d) => d.id);

  const { data: teacherCounts = {} } = useQuery({
    queryKey: ["dean-dept-teacher-counts", deptIds],
    enabled: deptIds.length > 0,
    queryFn: async () => {
      const results: Record<string, number> = {};
      await Promise.all(
        deptIds.map(async (id) => {
          const { count } = await supabase
            .from("user_roles")
            .select("id", { count: "exact", head: true })
            .eq("role", "teacher")
            .eq("department_id", id)
            .is("revoked_at", null);
          results[id] = count ?? 0;
        })
      );
      return results;
    },
  });

  const { data: subjectCounts = {} } = useQuery({
    queryKey: ["dean-dept-subject-counts", deptIds],
    enabled: deptIds.length > 0,
    queryFn: async () => {
      const results: Record<string, number> = {};
      await Promise.all(
        deptIds.map(async (id) => {
          const { count } = await supabase
            .from("subjects")
            .select("id", { count: "exact", head: true })
            .eq("department_id", id)
            .is("deleted_at", null);
          results[id] = count ?? 0;
        })
      );
      return results;
    },
  });

  const filtered = (departments as any[]).filter((d) =>
    d.name_tg.toLowerCase().includes(search.toLowerCase()) ||
    (d.code ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const handleAdd = () => {
    setEditingDep(null);
    setForm({ name_tg: "", name_ru: "", code: "", description: "" });
    setOpen(true);
  };

  const handleEdit = (d: any) => {
    setEditingDep(d);
    setForm({
      name_tg: d.name_tg ?? "",
      name_ru: d.name_ru ?? "",
      code: d.code ?? "",
      description: d.description ?? "",
    });
    setOpen(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!(await confirmDialog(`"${name}" кафедрасини хариҷ кардан мехоҳед?`))) return;
    try {
      const { error } = await supabase
        .from("departments")
        .update({ deleted_at: new Date().toISOString() } as any)
        .eq("id", id);
      if (error) throw error;
      toast.success("Кафедра хариҷ карда шуд");
      qc.invalidateQueries({ queryKey: ["dean-departments"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const saveDep = async () => {
    if (!form.name_tg.trim()) {
      toast.error("Номи кафедраро дохил кунед");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        faculty_id: facultyId,
        name_tg: form.name_tg,
        name_ru: form.name_ru || null,
        code: form.code || null,
        description: form.description || null,
      };
      if (editingDep) {
        const { error } = await supabase.from("departments").update(payload).eq("id", editingDep.id);
        if (error) throw error;
        toast.success("Кафедра навсозӣ шуд");
      } else {
        const { error } = await supabase.from("departments").insert([payload]);
        if (error) throw error;
        toast.success("Кафедраи нав илова шуд");
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["dean-departments"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <Building2 className="h-3 w-3 mr-1" />
              Сохтори факултет
            </div>
            <h1 className="premium-h1">Кафедраҳои факултет</h1>
            <p className="premium-subtitle">Идоракунии кафедраҳо, омӯзгорон ва фанҳои таълимӣ.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Ҷустуҷӯи кафедра..."
                className="h-10 pl-10 w-[240px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Button onClick={handleAdd} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
              <Plus className="h-4 w-4" />
              Кафедраи нав
            </Button>
          </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { label: "Ҷамъи кафедраҳо", value: (departments as any[]).length, icon: Building2, color: "blue" },
            { label: "Ҷамъи омӯзгорон", value: Object.values(teacherCounts as Record<string, number>).reduce((a, b) => a + b, 0), icon: Users, color: "green" },
            { label: "Ҷамъи фанҳо", value: Object.values(subjectCounts as Record<string, number>).reduce((a, b) => a + b, 0), icon: BookOpen, color: "violet" },
          ].map((s) => (
            <div key={s.label} className={cn(
              "premium-card p-5 flex items-center gap-4",
            )}>
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg shrink-0",
                s.color === "blue" ? "bg-blue-500 shadow-blue-500/20" :
                s.color === "green" ? "bg-emerald-500 shadow-emerald-500/20" :
                "bg-violet-500 shadow-violet-500/20"
              )}>
                <s.icon className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
                <p className="text-2xl font-black">{isLoading ? "—" : s.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Departments Grid ────────────────────────────────── */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="premium-card py-20 text-center">
            <Building2 className="h-12 w-12 text-slate-200 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground italic">
              {search ? "Кафедра ёфт нашуд" : "Кафедраҳо нестанд"}
            </p>
            {!search && (
              <Button onClick={handleAdd} className="mt-4 gap-2" size="sm">
                <Plus className="h-4 w-4" />
                Кафедраи нав илова кунед
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((d: any) => (
              <div 
                key={d.id} 
                onClick={() => setSelectedDepId(d.id)}
                className="premium-card p-6 group hover:border-primary/20 hover:shadow-xl transition-all relative overflow-hidden cursor-pointer"
              >
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                  <Building2 className="h-20 w-20 text-primary" />
                </div>

                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center font-black text-sm shadow-lg shadow-primary/20">
                      {d.code?.slice(0, 2) ?? "КФ"}
                    </div>
                    <div>
                      <h3 className="font-black text-sm leading-tight group-hover:text-primary transition-colors">
                        {d.name_tg}
                      </h3>
                      {d.name_ru && (
                        <p className="text-[10px] text-muted-foreground italic">{d.name_ru}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost" size="sm"
                      onClick={() => handleEdit(d)}
                      className="h-8 w-8 p-0 rounded-lg hover:bg-primary/10 hover:text-primary"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost" size="sm"
                      onClick={() => handleDelete(d.id, d.name_tg)}
                      className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {d.description && (
                  <p className="text-[11px] text-muted-foreground leading-relaxed mb-4 line-clamp-2">
                    {d.description}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-4 border-t border-slate-50">
                  <div className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="text-[11px] font-black">{(teacherCounts as any)[d.id] ?? 0}</span>
                    <span className="text-[10px] text-muted-foreground">омӯзгор</span>
                  </div>
                  <div className="w-px h-3 bg-slate-200" />
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-violet-500" />
                    <span className="text-[11px] font-black">{(subjectCounts as any)[d.id] ?? 0}</span>
                    <span className="text-[10px] text-muted-foreground">фан</span>
                  </div>
                  <div className="ml-auto">
                    {d.code && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[9px] font-bold border border-slate-200">
                        {d.code}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* ── Dialog ────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                {editingDep ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="text-lg font-black tracking-tight">
                  {editingDep ? "Таҳрири кафедра" : "Кафедраи нав"}
                </DialogTitle>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Сохтори факултет</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="p-8 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Рамзи кафедра</Label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="КФ-01"
                  className="h-11 rounded-xl bg-white/80 border-slate-200 font-mono font-bold text-xs"
                />
              </div>
              <div className="flex items-end pb-0.5">
                <p className="text-[10px] text-muted-foreground leading-relaxed">Қисқаи кафедра барои рамзгузорӣ</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Номи кафедра (Тоҷикӣ) *</Label>
              <Input
                value={form.name_tg}
                onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold"
                placeholder="Кафедраи информатика"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Номи кафедра (Русӣ)</Label>
              <Input
                value={form.name_ru}
                onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                className="h-12 rounded-xl bg-white/80 border-slate-200 font-medium"
                placeholder="Кафедра информатики"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Тавсиф</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="rounded-xl bg-white/80 border-slate-200 resize-none text-sm"
                rows={3}
                placeholder="Тавсифи кӯтоҳи кафедра..."
              />
            </div>

            <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 flex gap-3">
              <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
              <p className="text-[10px] text-blue-700 leading-relaxed font-medium">
                Диқат! Тағйир додани маълумоти кафедра метавонад ба маълумоти омӯзгорон ва фанҳо таъсир расонад.
              </p>
            </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">
              Бекор
            </Button>
            <Button onClick={saveDep} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Сабт ва захира"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Details Dialog ─────────────────────────────────── */}
      <Dialog open={!!selectedDepId} onOpenChange={(o) => !o && setSelectedDepId(null)}>
        <DialogContent className="max-w-2xl premium-glass border-white/40 p-0 overflow-hidden">
           {selectedDep && (
             <>
               <div className="p-8 bg-gradient-to-br from-primary/10 to-violet-500/5 border-b border-white/40">
                  <div className="flex items-start justify-between">
                     <div className="flex items-center gap-5">
                        <div className="w-16 h-16 rounded-[22px] bg-primary text-white flex items-center justify-center shadow-2xl shadow-primary/20">
                           <Building2 className="h-8 w-8" />
                        </div>
                        <div>
                           <div className="flex items-center gap-3 mb-1">
                              <h2 className="text-2xl font-black tracking-tight">{selectedDep.name_tg}</h2>
                              <SmartBadge variant="neutral" className="text-[9px] px-2 py-0.5">{selectedDep.code}</SmartBadge>
                           </div>
                           <p className="text-sm text-muted-foreground font-medium leading-relaxed max-w-md">{selectedDep.description || "Тавсифи кафедра мавҷуд нест."}</p>
                        </div>
                     </div>
                     <Button variant="ghost" size="icon" onClick={() => setSelectedDepId(null)} className="rounded-full bg-white/20 backdrop-blur-md">
                        <X className="h-4 w-4" />
                     </Button>
                  </div>
               </div>

               <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                     <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                           <Users className="h-3 w-3" /> Омӯзгорон
                        </h4>
                        <span className="text-[10px] font-black bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                           {(teacherCounts as any)[selectedDep.id] ?? 0}
                        </span>
                     </div>
                     <div className="space-y-2 max-h-[240px] overflow-auto pr-2 custom-scrollbar">
                        {deptDetails?.teachers?.length ? deptDetails.teachers.map((t: any) => (
                           <div 
                             key={t.id} 
                             onClick={() => {
                               setSelectedDepId(null);
                               navigate(`/${base}/teachers/${t.id}`);
                             }}
                             className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 border border-slate-100/50 cursor-pointer hover:bg-primary/5 hover:border-primary/20 transition-all group/t"
                           >
                              <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-[10px] font-black text-primary border border-slate-100 group-hover/t:bg-primary group-hover/t:text-white transition-colors">
                                 {t.full_name?.slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                 <p className="text-xs font-bold truncate group-hover/t:text-primary transition-colors">{t.full_name}</p>
                                 <p className="text-[9px] text-muted-foreground uppercase font-black tracking-tighter">Омӯзгор</p>
                              </div>
                           </div>
                        )) : (
                           <p className="text-[10px] text-muted-foreground italic text-center py-4">Омӯзгор ёфт нашуд</p>
                        )}
                     </div>
                  </div>

                  <div className="space-y-4">
                     <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                           <BookOpen className="h-3 w-3" /> Фанҳои таълимӣ
                        </h4>
                        <span className="text-[10px] font-black bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full">
                           {(subjectCounts as any)[selectedDep.id] ?? 0}
                        </span>
                     </div>
                     <div className="space-y-2 max-h-[240px] overflow-auto pr-2 custom-scrollbar">
                        {deptDetails?.subjects?.length ? deptDetails.subjects.map((s: any) => (
                           <div key={s.id} className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 border border-slate-100/50">
                              <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-violet-600 border border-slate-100">
                                 <BookOpen className="h-3.5 w-3.5" />
                              </div>
                              <div className="min-w-0">
                                 <p className="text-xs font-bold truncate">{s.name_tg}</p>
                                 <p className="text-[9px] text-muted-foreground uppercase font-black tracking-tighter">{s.credits} КРЕДИТ</p>
                              </div>
                           </div>
                        )) : (
                           <p className="text-[10px] text-muted-foreground italic text-center py-4">Фанҳо мавҷуд нестанд</p>
                        )}
                     </div>
                  </div>
               </div>
               <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
                  <Button variant="outline" onClick={() => setSelectedDepId(null)} className="h-10 px-6 rounded-xl font-black text-xs uppercase tracking-widest">
                     Пӯшидан
                  </Button>
               </div>
             </>
           )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
