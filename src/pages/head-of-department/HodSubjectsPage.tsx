import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
import { BookOpen, Edit, Plus, Trash2, Search, Loader2, X, Info, GraduationCap, Layers, Users2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

export default function HodSubjectsPage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const qc = useQueryClient();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<any | null>(null);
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

  // Which group(s)/teacher(s) teach each subject — one subject can be taught
  // across several groups/courses at once, so this is a subject_id -> rows map.
  const { data: subjectLoads = [] } = useQuery({
    queryKey: ["hod-subjects-loads", departmentId],
    enabled: !!departmentId && !!selected,
    queryFn: async () => {
      const { data: subs } = await supabase.from("subjects").select("id").eq("department_id", departmentId!).is("deleted_at", null);
      const ids = (subs ?? []).map((s) => s.id);
      if (!ids.length) return [];
      // teacher_loads.teacher_id has no declared FK to profiles, so it can't
      // be embedded — resolved as a two-step join instead.
      const { data } = await supabase
        .from("teacher_loads")
        .select("id, subject_id, teacher_id, hours_per_week, group:groups(id, name, course), semester:semesters(type, academic_year:academic_years(name))")
        .in("subject_id", ids)
        .is("deleted_at", null);
      const rows = data ?? [];
      const teacherIds = [...new Set(rows.map((r: any) => r.teacher_id).filter(Boolean))];
      const teacherMap = new Map<string, string>();
      if (teacherIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds);
        (profs ?? []).forEach((p: any) => teacherMap.set(p.user_id, `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—"));
      }
      return rows.map((r: any) => ({ ...r, teacherName: teacherMap.get(r.teacher_id) ?? "—" }));
    },
  });

  const loadsForSelected = selected ? (subjectLoads as any[]).filter((l) => l.subject_id === selected.id) : [];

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
    <div className="space-y-5 w-full">

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('hodSubjectsPage.title')}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.subtitle')}</p>
        </div>
        <Button size="sm" onClick={handleAdd} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Plus className="h-3.5 w-3.5" />{t('hodSubjectsPage.addBtn')}
        </Button>
      </div>

      {/* ── Summary Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Layers, label: t('hodSubjectsPage.statAll'), value: subjects.length, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: GraduationCap, label: t('hodSubjectsPage.statCredits'), value: totalCredits, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: BookOpen, label: t('hodSubjectsPage.typeMandatory'), value: mandatory.length, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: BookOpen, label: t('hodSubjectsPage.typeElective'), value: elective.length, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Search ── */}
      <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input
            type="text"
            placeholder={t('hodSubjectsPage.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
            style={{ color: "hsl(var(--foreground))" }}
          />
        </div>
      </div>

      {/* ── Subject List ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-4 py-3.5 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('hodSubjectsPage.catalogTitle')}</h3>
          </div>
          <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.catalogCount', { n: filtered.length })}</span>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <BookOpen className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('hodSubjectsPage.emptyState')}</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((s: any) => (
              <div
                key={s.id}
                onClick={() => setSelected(s)}
                className="flex items-center gap-3.5 px-4 py-3.5 transition-colors cursor-pointer"
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.name_tg}</p>
                  {s.name_ru && <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.name_ru}</p>}
                </div>
                <span className="text-[10.5px] font-mono font-semibold px-2 py-1 rounded-lg flex-shrink-0 hidden sm:inline-block" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                  {s.code || "—"}
                </span>
                <div className="h-8 w-8 flex items-center justify-center rounded-lg font-bold text-[12px] flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                  {getCredits(s)}
                </div>
                <span
                  className="text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg flex-shrink-0 hidden sm:inline-block"
                  style={s.subject_type === "mandatory"
                    ? { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }
                    : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                >
                  {s.subject_type === "mandatory" ? t('hodSubjectsPage.typeMandatory') : t('hodSubjectsPage.typeElective')}
                </span>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleEdit(s); }} className="h-8 w-8 rounded-lg">
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); deleteSubject(s.id); }} className="h-8 w-8 rounded-lg hover:text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Dialog ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                  {editingSubject ? <Edit className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} /> : <Plus className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />}
                </div>
                <div>
                  <DialogTitle className="text-[15px] font-bold">
                    {editingSubject ? t('hodSubjectsPage.dialogEditTitle') : t('hodSubjectsPage.dialogAddTitle')}
                  </DialogTitle>
                  <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.dialogSubtitle')}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="h-8 w-8 rounded-full">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.labelCode')}</Label>
                <Input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="h-10 rounded-xl text-[13px] font-mono"
                  placeholder="CS101"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.labelCredits')}</Label>
                <Input
                  type="number"
                  value={form.credits}
                  onChange={(e) => setForm({ ...form, credits: e.target.value })}
                  className="h-10 rounded-xl text-[13px]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.labelNameTg')}</Label>
              <Input
                value={form.name_tg}
                onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                className="h-10 rounded-xl text-[13px]"
                placeholder="Математикаи олӣ"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.labelNameRu')}</Label>
              <Input
                value={form.name_ru}
                onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                className="h-10 rounded-xl text-[13px]"
                placeholder="Высшая математика"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSubjectsPage.labelType')}</Label>
              <Select value={form.subject_type} onValueChange={(v) => setForm({ ...form, subject_type: v })}>
                <SelectTrigger className="h-10 rounded-xl text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mandatory">{t('hodSubjectsPage.optMandatory')}</SelectItem>
                  <SelectItem value="elective">{t('hodSubjectsPage.optElective')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2 p-3 rounded-xl" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 91% 60% / 0.2)" }}>
              <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(217 80% 48%)" }} />
              <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(217 80% 48%)" }}>
                {t('hodSubjectsPage.infoHint')}
              </p>
            </div>
          </div>

          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">
              {t('hodSubjectsPage.cancelBtn')}
            </Button>
            <Button
              onClick={saveSubject}
              disabled={saving}
              className="flex-1 rounded-xl text-[13px] gap-2"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t('hodSubjectsPage.saveBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Subject detail Sheet: which groups/teachers teach it ── */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="w-full sm:max-w-[40vw] p-0 flex flex-col gap-0">
          {selected && (
            <>
              <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                    <BookOpen className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
                  </div>
                  <div className="min-w-0 text-left">
                    <SheetTitle className="text-[16px] font-bold text-left">{selected.name_tg}</SheetTitle>
                    <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {selected.code ? `${selected.code} · ` : ""}{getCredits(selected)} кредит
                    </p>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Гурӯҳ ва муаллимони мутааллиқ ({loadsForSelected.length})
                  </h4>
                  {loadsForSelected.length === 0 ? (
                    <div className="py-12 flex flex-col items-center gap-2.5">
                      <Users2 className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
                      <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ба ягон гурӯҳ вобаста карда нашудааст</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {loadsForSelected.map((l: any) => (
                        <div key={l.id} className="p-3.5 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)" }}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                              <Users2 className="h-3.5 w-3.5" style={{ color: "hsl(258 76% 50%)" }} />
                              {l.group?.name ?? "—"}
                              {l.group?.course && <span className="text-[10.5px] font-normal" style={{ color: "hsl(var(--muted-foreground))" }}>· курси {l.group.course}</span>}
                            </span>
                            <span className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{l.hours_per_week} с/ҳ</span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1.5 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                            <User className="h-3.5 w-3.5" />{l.teacherName}
                          </div>
                          {l.semester && (
                            <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                              {l.semester.type === "autumn" ? "Тирамоҳ" : l.semester.type === "spring" ? "Баҳор" : l.semester.type} · {l.semester.academic_year?.name}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-shrink-0 flex items-center gap-2 px-6 py-4" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <Button variant="outline" className="flex-1 rounded-xl text-[13px] gap-1.5" onClick={() => { const s = selected; setSelected(null); handleEdit(s); }}>
                  <Edit className="h-3.5 w-3.5" />{t('hodSubjectsPage.dialogEditTitle')}
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
