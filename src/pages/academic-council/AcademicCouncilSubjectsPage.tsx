import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import {
  BookOpen, Plus, Edit, Trash2, Search, Loader2, X, Info, Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { cn } from "@/lib/utils";

const EXAM_FORMS = [
  { value: "exam", label: "Имтиҳон (шифоҳӣ/хаттӣ)" },
  { value: "written", label: "Имтиҳони хаттӣ" },
  { value: "oral", label: "Имтиҳони шифоҳӣ" },
  { value: "test", label: "Тест" },
  { value: "credit", label: "Зачёт" },
  { value: "course_work", label: "Кори курсӣ" },
];

const SEMESTER_OPTS = [
  { value: "1", label: "Семестри 1 (Тирамоҳ)" },
  { value: "2", label: "Семестри 2 (Баҳор)" },
  { value: "both", label: "Ҳарду семестр" },
];

const EMPTY_FORM = {
  name_tg: "", name_ru: "", code: "", credits: "4",
  subject_type: "mandatory", department_id: "",
  lecture_hours: "30", practical_hours: "15", lab_hours: "0",
  exam_form: "exam", semester: "1", course: "1",
};

export default function AcademicCouncilSubjectsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<any | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const { data: departments = [] } = useQuery({
    queryKey: ["ac-all-departments"],
    queryFn: async () => {
      const { data } = await supabase
        .from("departments").select("id, name_tg, faculty:faculties(name_tg)")
        .is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ["ac-subjects-all"],
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("*, department:departments(name_tg, faculty:faculties(name_tg))")
        .is("deleted_at", null)
        .order("name_tg");
      return data ?? [];
    },
  });

  const filtered = (subjects as any[]).filter((s) => {
    const q = search.toLowerCase();
    const matchSearch = s.name_tg.toLowerCase().includes(q) || (s.code ?? "").toLowerCase().includes(q);
    const matchDept = deptFilter === "all" || s.department_id === deptFilter;
    return matchSearch && matchDept;
  });

  const handleAdd = () => {
    setEditingSubject(null);
    setForm({ ...EMPTY_FORM });
    setOpen(true);
  };

  const handleEdit = (s: any) => {
    setEditingSubject(s);
    setForm({
      name_tg: s.name_tg ?? "",
      name_ru: s.name_ru ?? "",
      code: s.code ?? "",
      credits: s.credits?.toString() ?? "4",
      subject_type: s.subject_type ?? "mandatory",
      department_id: s.department_id ?? "",
      lecture_hours: (s as any).lecture_hours?.toString() ?? "30",
      practical_hours: (s as any).practical_hours?.toString() ?? "15",
      lab_hours: (s as any).lab_hours?.toString() ?? "0",
      exam_form: (s as any).exam_form ?? "exam",
      semester: (s as any).semester?.toString() ?? "1",
      course: (s as any).course?.toString() ?? "1",
    });
    setOpen(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!(await confirmDialog(`"${name}" фанро хариҷ кардан мехоҳед?`))) return;
    try {
      const { error } = await supabase.from("subjects")
        .update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
      if (error) throw error;
      toast.success("Фан хариҷ карда шуд");
      qc.invalidateQueries({ queryKey: ["ac-subjects-all"] });
    } catch (e: any) { toast.error(e.message); }
  };

  const saveSubject = async () => {
    if (!form.name_tg.trim()) { toast.error("Номи фанро дохил кунед"); return; }
    setSaving(true);
    try {
      const payload: any = {
        name_tg: form.name_tg,
        name_ru: form.name_ru || null,
        code: form.code || null,
        credits: parseInt(form.credits) || 4,
        subject_type: form.subject_type,
        department_id: form.department_id || null,
        lecture_hours: parseInt(form.lecture_hours) || 0,
        practical_hours: parseInt(form.practical_hours) || 0,
        lab_hours: parseInt(form.lab_hours) || 0,
        exam_form: form.exam_form,
        semester: form.semester,
        course: parseInt(form.course) || 1,
      };
      if (editingSubject) {
        const { error } = await supabase.from("subjects").update(payload).eq("id", editingSubject.id);
        if (error) throw error;
        toast.success("Фан навсозӣ шуд");
      } else {
        const { error } = await supabase.from("subjects").insert([payload]);
        if (error) throw error;
        toast.success("Фани нав илова шуд");
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["ac-subjects-all"] });
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  };

  const totalHours = (s: any) => ((s as any).lecture_hours ?? 0) + ((s as any).practical_hours ?? 0) + ((s as any).lab_hours ?? 0);

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        <div className="premium-header">
          <div>
            <div className="premium-eyebrow"><BookOpen className="h-3 w-3 mr-1" />Каталоги таълим</div>
            <h1 className="premium-h1">Идоракунии фанҳо</h1>
            <p className="premium-subtitle">Фанҳои ҳамаи кафедраҳо, соатҳо, кредитҳо ва шакли имтиҳон.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Ҷустуҷӯи фан..."
                className="h-10 pl-10 w-[200px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="h-10 w-[180px] bg-white/60 border-none rounded-xl text-xs font-bold">
                <SelectValue placeholder="Ҳама кафедраҳо" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама кафедраҳо</SelectItem>
                {(departments as any[]).map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="h-6 w-px bg-slate-200" />
            <Button onClick={handleAdd} className="h-10 px-6 rounded-xl premium-shadow gap-2 font-bold text-xs">
              <Plus className="h-4 w-4" />
              Фанни нав
            </Button>
          </div>
        </div>

        <div className="premium-card overflow-hidden">
          <div className="p-5 border-b bg-white/50 flex items-center justify-between">
            <h3 className="font-bold text-sm">Каталоги фанҳо ({filtered.length})</h3>
            <SmartBadge variant="info" className="text-[9px]">Ҳамагӣ: {(subjects as any[]).length}</SmartBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th>Фан</th>
                  <th>Кафедра</th>
                  <th className="text-center">Кр.</th>
                  <th className="text-center">Лекс.</th>
                  <th className="text-center">Амал.</th>
                  <th className="text-center">Лаб.</th>
                  <th>Имтиҳон</th>
                  <th>Намуд</th>
                  <th className="text-right">Амалҳо</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}><td colSpan={9}><Skeleton className="h-12 w-full" /></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={9} className="py-20 text-center text-muted-foreground italic">Фанҳо ёфт нашуданд</td></tr>
                ) : (
                  filtered.map((s: any) => (
                    <tr key={s.id} className="group hover:bg-slate-50/50 transition-colors">
                      <td>
                        <div>
                          <p className="font-bold text-sm group-hover:text-primary transition-colors">{s.name_tg}</p>
                          <p className="text-[10px] text-muted-foreground italic">{s.name_ru ?? "—"}</p>
                          {s.code && (
                            <span className="font-mono text-[9px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded mt-0.5 inline-block">{s.code}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div>
                          <p className="text-xs font-medium">{s.department?.name_tg ?? "—"}</p>
                          <p className="text-[10px] text-muted-foreground">{s.department?.faculty?.name_tg ?? ""}</p>
                        </div>
                      </td>
                      <td className="text-center">
                        <div className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-600 font-black text-xs">{s.credits}</div>
                      </td>
                      <td className="text-center text-xs font-medium">{(s as any).lecture_hours ?? "—"}</td>
                      <td className="text-center text-xs font-medium">{(s as any).practical_hours ?? "—"}</td>
                      <td className="text-center text-xs font-medium">{(s as any).lab_hours ?? "—"}</td>
                      <td>
                        <SmartBadge variant="neutral" className="text-[9px]">
                          {EXAM_FORMS.find((f) => f.value === (s as any).exam_form)?.label ?? (s as any).exam_form ?? "—"}
                        </SmartBadge>
                      </td>
                      <td>
                        <SmartBadge variant={s.subject_type === "mandatory" ? "violet" : "info"} className="text-[9px]">
                          {s.subject_type === "mandatory" ? "Ҳатмӣ" : "Интихобӣ"}
                        </SmartBadge>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(s)}
                            className="h-8 w-8 p-0 rounded-lg hover:bg-primary/10 hover:text-primary">
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(s.id, s.name_tg)}
                            className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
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
        <DialogContent className="max-w-2xl premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                {editingSubject ? <Edit className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="text-lg font-black tracking-tight">
                  {editingSubject ? "Таҳрири фан" : "Фанни нав"}
                </DialogTitle>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Каталоги таълимӣ</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)} className="rounded-full h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Basic info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Номи фан (Тоҷикӣ) *</Label>
                <Input value={form.name_tg} onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                  className="h-12 rounded-xl bg-white/80 border-slate-200 font-bold" placeholder="Алгебраи хаттӣ" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Номи фан (Русӣ)</Label>
                <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200 font-medium" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Рамз (код)</Label>
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200 font-mono font-bold text-xs" placeholder="MATH101" />
              </div>
            </div>

            {/* Dept + type */}
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                  <Link2 className="h-3 w-3 inline mr-1" />Кафедра
                </Label>
                <Select value={form.department_id || "__none"} onValueChange={(v) => setForm({ ...form, department_id: v === "__none" ? "" : v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue placeholder="— интихоб накарда —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">— интихоб накарда —</SelectItem>
                    {(departments as any[]).map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Намуди фан</Label>
                <Select value={form.subject_type} onValueChange={(v) => setForm({ ...form, subject_type: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mandatory">Ҳатмӣ</SelectItem>
                    <SelectItem value="elective">Интихобӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Кредит</Label>
                <Input type="number" value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })}
                  className="h-11 rounded-xl bg-white/80 border-slate-200 font-black" min={1} max={20} />
              </div>
            </div>

            {/* Academic details */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Семестр</Label>
                <Select value={form.semester} onValueChange={(v) => setForm({ ...form, semester: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEMESTER_OPTS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Курс</Label>
                <Select value={form.course} onValueChange={(v) => setForm({ ...form, course: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map((c) => <SelectItem key={c} value={String(c)}>Курс {c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Шакли имтиҳон</Label>
                <Select value={form.exam_form} onValueChange={(v) => setForm({ ...form, exam_form: v })}>
                  <SelectTrigger className="h-11 rounded-xl bg-white/80 border-slate-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXAM_FORMS.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Hours */}
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-3">Соатҳои таълим</p>
              <div className="grid grid-cols-3 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                {[
                  { key: "lecture_hours", label: "Лексионӣ" },
                  { key: "practical_hours", label: "Амалӣ" },
                  { key: "lab_hours", label: "Лабораторӣ" },
                ].map((h) => (
                  <div key={h.key} className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{h.label}</Label>
                    <Input
                      type="number"
                      value={(form as any)[h.key]}
                      onChange={(e) => setForm({ ...form, [h.key]: e.target.value })}
                      className="h-11 rounded-xl bg-white border-slate-200 font-bold text-center"
                      min={0}
                    />
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground mt-2 text-right">
                Ҷамъи соатҳо: <span className="font-black text-primary">
                  {(parseInt(form.lecture_hours) || 0) + (parseInt(form.practical_hours) || 0) + (parseInt(form.lab_hours) || 0)}
                </span>
              </p>
            </div>

            <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 flex gap-3">
              <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
              <p className="text-[10px] text-blue-700 leading-relaxed font-medium">
                Тағйири маълумоти фан метавонад ба нақшаҳои таълимии ҷорӣ таъсир расонад. Аввал бо мудири кафедра маслиҳат кунед.
              </p>
            </div>
          </div>

          <DialogFooter className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 sm:justify-end">
            <Button variant="outline" onClick={() => setOpen(false)} className="h-11 px-6 rounded-xl font-black text-xs">Бекор</Button>
            <Button onClick={saveSubject} disabled={saving} className="h-11 px-8 rounded-xl premium-shadow font-black text-xs gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Сабт ва захира"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
