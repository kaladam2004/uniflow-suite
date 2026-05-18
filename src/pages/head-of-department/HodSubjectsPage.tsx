import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
import { SmartBadge } from "@/components/smart";
import { BookOpen, Edit, Plus, Trash2, Search, Loader2, X, Info, GraduationCap, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function HodSubjectsPage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const qc = useQueryClient();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editingSubject, setEditingSubject] = useState<any>(null);
  const [form, setForm] = useState({ name_tg: "", name_ru: "", code: "", credits: "4", subject_type: "mandatory" });
  const [saving, setSaving] = useState(false);

  const hodRole = roles.find(r => r.role === "head_of_department");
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

  // Get credits from curriculum_subjects (the real credit values per subject)
  const { data: currCredits = [] } = useQuery({
    queryKey: ["hod-subjects-curr-credits", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      // get subject ids first
      const { data: subs } = await supabase
        .from("subjects")
        .select("id")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      const ids = (subs ?? []).map((s) => s.id);
      if (!ids.length) return [];
      const { data } = await supabase
        .from("curriculum_subjects")
        .select("subject_id, credits")
        .in("subject_id", ids);
      return data ?? [];
    },
  });

  // Build a map: subject_id -> max credits found in curriculum
  const creditMap = new Map<string, number>();
  (currCredits as any[]).forEach((r) => {
    const existing = creditMap.get(r.subject_id) ?? 0;
    if (Number(r.credits) > existing) creditMap.set(r.subject_id, Number(r.credits));
  });

  const getCredits = (s: any) => creditMap.get(s.id) ?? Number(s.credits) ?? 0;

  const saveSubject = async () => {
    if (!form.name_tg) { toast.error(t('hodSubjectsPage.errNameRequired')); return; }
    try {
      setSaving(true);
      const creditsNum = parseInt(form.credits, 10);
      const payload = {
        department_id: departmentId,
        name_tg: form.name_tg,
        name_ru: form.name_ru || null,
        code: form.code || null,
        credits: isNaN(creditsNum) ? 0 : creditsNum,
        subject_type: form.subject_type,
      };
      if (editingSubject) {
        const { error } = await supabase.from("subjects").update(payload as any).eq("id", editingSubject.id);
        if (error) throw error;
        toast.success(t('hodSubjectsPage.toastUpdated'));
      } else {
        const { error } = await supabase.from("subjects").insert([payload] as any);
        if (error) throw error;
        toast.success(t('hodSubjectsPage.toastAdded'));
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
    if (!confirm(t('hodSubjectsPage.confirmDelete'))) return;
    try {
      const { error } = await supabase.from("subjects").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
      if (error) throw error;
      toast.success(t('hodSubjectsPage.toastDeleted'));
      qc.invalidateQueries({ queryKey: ["hod-subjects-page"] });
    } catch (e: any) { toast.error(e.message); }
  };

  const handleEdit = (s: any) => {
    setEditingSubject(s);
    setForm({ name_tg: s.name_tg || "", name_ru: s.name_ru || "", code: s.code || "", credits: s.credits?.toString() || "4", subject_type: s.subject_type || "mandatory" });
    setOpen(true);
  };

  const handleAdd = () => {
    setEditingSubject(null);
    setForm({ name_tg: "", name_ru: "", code: "", credits: "4", subject_type: "mandatory" });
    setOpen(true);
  };

  const filtered = subjects.filter((s: any) =>
    s.name_tg?.toLowerCase().includes(search.toLowerCase()) ||
    (s.code ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const mandatory = filtered.filter((s: any) => s.subject_type === "mandatory");
  const elective = filtered.filter((s: any) => s.subject_type !== "mandatory");
  const totalCredits = subjects.reduce((a: number, s: any) => a + getCredits(s), 0);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8 pb-20">

        {/* ── Header ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="premium-eyebrow">
              <BookOpen className="h-3 w-3 mr-1" />
              {t('hodSubjectsPage.eyebrow')}
            </div>
            <h1 className="premium-h1">{t('hodSubjectsPage.title')}</h1>
            <p className="premium-subtitle">{t('hodSubjectsPage.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/50 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" />
              <Input
                placeholder={t('hodSubjectsPage.searchPlaceholder')}
                className="h-10 pl-10 w-[200px] bg-white/80 border-none focus-visible:ring-1 focus-visible:ring-indigo-300 transition-all rounded-xl font-bold text-xs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <Button
              onClick={handleAdd}
              className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 gap-2 font-black text-[10px] uppercase tracking-wider"
            >
              <Plus className="h-4 w-4" />
              {t('hodSubjectsPage.addBtn')}
            </Button>
          </div>
        </div>

        {/* ── Summary Cards ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: t('hodSubjectsPage.statAll'), value: subjects.length, icon: Layers, color: "indigo" },
            { label: t('hodSubjectsPage.statCredits'), value: totalCredits, icon: GraduationCap, color: "violet" },
            { label: t('hodSubjectsPage.statTypes'), value: `${mandatory.length} / ${elective.length}`, icon: BookOpen, color: "emerald" },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08, duration: 0.5 }}
            >
              <PremiumCard className="p-5 border-none shadow-xl shadow-slate-200/30 bg-white/70 backdrop-blur-xl flex items-center gap-4">
                <div className={cn(
                  "w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xl shrink-0",
                  stat.color === "indigo" ? "bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-indigo-500/30" :
                  stat.color === "violet" ? "bg-gradient-to-br from-violet-500 to-violet-700 shadow-violet-500/30" :
                  "bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-500/30"
                )}>
                  <stat.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{stat.label}</p>
                  <p className="text-2xl font-black text-slate-900 mt-0.5 leading-none">{isLoading ? "—" : stat.value}</p>
                </div>
              </PremiumCard>
            </motion.div>
          ))}
        </div>

        {/* ── Subject Table ── */}
        <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/30 bg-white/70 backdrop-blur-xl">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/30">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 leading-none">{t('hodSubjectsPage.catalogTitle')}</h3>
                <p className="text-[10px] font-bold text-slate-400 mt-0.5 uppercase tracking-widest">{t('hodSubjectsPage.catalogCount', { n: filtered.length })}</p>
              </div>
            </div>
            <SmartBadge variant="indigo" className="px-3 py-1 font-black text-[9px] uppercase tracking-wider">Department Catalog</SmartBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/50">
                <tr>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodSubjectsPage.colSubject')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodSubjectsPage.colCode')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodSubjectsPage.colCredits')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodSubjectsPage.colType')}</th>
                  <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-right">{t('hodSubjectsPage.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-6 py-4"><Skeleton className="h-9 w-48 rounded-xl" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-6 w-16 rounded-lg" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-7 w-7 mx-auto rounded-lg" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-6 w-20 rounded-lg" /></td>
                      <td className="px-6 py-4"><Skeleton className="h-8 w-20 ml-auto rounded-lg" /></td>
                    </tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-4 opacity-40">
                        <BookOpen className="h-12 w-12 text-slate-300" />
                        <p className="text-slate-400 font-bold text-sm">{t('hodSubjectsPage.emptyState')}</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((s: any) => (
                    <tr key={s.id} className="group hover:bg-indigo-50/30 transition-all">
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 text-xs group-hover:text-indigo-600 transition-colors">{s.name_tg}</span>
                          {s.name_ru && <span className="text-[10px] text-slate-400 italic mt-0.5">{s.name_ru}</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] font-black border border-slate-200">
                          {s.code || "—"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 font-black text-xs border border-indigo-100">
                          {getCredits(s)}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <SmartBadge
                          variant={s.subject_type === "mandatory" ? "info" : "neutral"}
                          className="px-2 py-0.5 font-black text-[8px] uppercase tracking-wider"
                        >
                          {s.subject_type === "mandatory" ? t('hodSubjectsPage.typeMandatory') : t('hodSubjectsPage.typeElective')}
                        </SmartBadge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleEdit(s)}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-indigo-600 hover:text-white transition-all border border-slate-100 bg-slate-50"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => deleteSubject(s.id)}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-rose-500 hover:text-white transition-all border border-slate-100 bg-slate-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </PremiumCard>
      </div>

      {/* ── Dialog ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md bg-white/90 backdrop-blur-xl border-white/40 shadow-2xl overflow-hidden p-0 rounded-2xl">
          <div className="p-6 bg-indigo-600 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 text-white flex items-center justify-center">
                {editingSubject ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="text-base font-black text-white tracking-tight">
                  {editingSubject ? t('hodSubjectsPage.dialogEditTitle') : t('hodSubjectsPage.dialogAddTitle')}
                </DialogTitle>
                <p className="text-[10px] text-indigo-200 font-bold uppercase tracking-widest mt-0.5">{t('hodSubjectsPage.dialogSubtitle')}</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8 text-white hover:bg-white/10">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('hodSubjectsPage.labelCode')}</Label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="h-11 rounded-xl bg-slate-50 border-slate-200 font-mono font-bold text-xs"
                  placeholder="CS101"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('hodSubjectsPage.labelCredits')}</Label>
                <Input
                  type="number"
                  value={form.credits}
                  onChange={(e) => setForm({ ...form, credits: e.target.value })}
                  className="h-11 rounded-xl bg-slate-50 border-slate-200 font-black"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('hodSubjectsPage.labelNameTg')}</Label>
              <Input
                value={form.name_tg}
                onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                className="h-11 rounded-xl bg-slate-50 border-slate-200 font-bold"
                placeholder="Математикаи олӣ"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('hodSubjectsPage.labelNameRu')}</Label>
              <Input
                value={form.name_ru}
                onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                className="h-11 rounded-xl bg-slate-50 border-slate-200 font-medium"
                placeholder="Высшая математика"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t('hodSubjectsPage.labelType')}</Label>
              <Select value={form.subject_type} onValueChange={(v) => setForm({ ...form, subject_type: v })}>
                <SelectTrigger className="h-11 rounded-xl bg-slate-50 border-slate-200 font-bold text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl shadow-2xl">
                  <SelectItem value="mandatory">{t('hodSubjectsPage.optMandatory')}</SelectItem>
                  <SelectItem value="elective">{t('hodSubjectsPage.optElective')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-100 flex gap-2">
              <Info className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-indigo-700 leading-relaxed font-medium">
                {t('hodSubjectsPage.infoHint')}
              </p>
            </div>
          </div>

          <DialogFooter className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-10 px-5 rounded-xl font-black text-xs">
              {t('hodSubjectsPage.cancelBtn')}
            </Button>
            <Button
              onClick={saveSubject}
              disabled={saving}
              className="h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 font-black text-xs gap-2"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t('hodSubjectsPage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
