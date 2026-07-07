import { useEffect, useState } from "react";
import { Plus, Pencil, Star, CalendarDays, BookOpen, Clock3, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SEMESTER_TYPES, useEnumLabels } from "@/lib/enums";
import type { Database } from "@/integrations/supabase/types";

type SemesterType = Database["public"]["Enums"]["semester_type"];
interface AcademicYear { id: string; name: string; start_date: string; end_date: string; is_current: boolean; }
interface Semester {
  id: string; academic_year_id: string; type: SemesterType; start_date: string; end_date: string;
  r1_start: string | null; r1_end: string | null; r2_start: string | null; r2_end: string | null;
  exam_start: string | null; exam_end: string | null; is_current: boolean;
}

const SEM_LABEL: Record<string, string> = { autumn: "Тирамоҳӣ", spring: "Баҳорӣ", summer: "Тобистона" };
const SEM_COL: Record<string, string> = {
  autumn: "hsl(38 92% 32%)",
  spring: "hsl(142 71% 34%)",
  summer: "hsl(217 80% 48%)",
};
const SEM_BG: Record<string, string> = {
  autumn: "hsl(38 92% 44% / 0.1)",
  spring: "hsl(142 71% 45% / 0.1)",
  summer: "hsl(217 91% 60% / 0.1)",
};

function fmt(d?: string | null) { return d ? new Date(d).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—"; }

export default function AcademicCalendarPage() {
  const labels = useEnumLabels();
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [sems, setSems] = useState<Semester[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"years" | "sems">("years");

  const [yOpen, setYOpen] = useState(false);
  const [yEditing, setYEditing] = useState<AcademicYear | null>(null);
  const [yForm, setYForm] = useState({ name: "", start_date: "", end_date: "", is_current: false });

  const [sOpen, setSOpen] = useState(false);
  const [sEditing, setSEditing] = useState<Semester | null>(null);
  const [sForm, setSForm] = useState<{
    academic_year_id: string; type: SemesterType; start_date: string; end_date: string;
    r1_start: string; r1_end: string; r2_start: string; r2_end: string;
    exam_start: string; exam_end: string; is_current: boolean;
  }>({ academic_year_id: "", type: "autumn", start_date: "", end_date: "", r1_start: "", r1_end: "", r2_start: "", r2_end: "", exam_start: "", exam_end: "", is_current: false });

  const load = async () => {
    setLoading(true);
    const [y, s] = await Promise.all([
      supabase.from("academic_years").select("*").order("start_date", { ascending: false }),
      supabase.from("semesters").select("*").order("start_date", { ascending: false }),
    ]);
    if (y.error) toast.error(y.error.message);
    setYears((y.data ?? []) as AcademicYear[]);
    setSems((s.data ?? []) as Semester[]);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const openYearCreate = () => { setYEditing(null); setYForm({ name: "", start_date: "", end_date: "", is_current: false }); setYOpen(true); };
  const openYearEdit = (y: AcademicYear) => { setYEditing(y); setYForm({ name: y.name, start_date: y.start_date, end_date: y.end_date, is_current: y.is_current }); setYOpen(true); };
  const saveYear = async () => {
    if (!yForm.name || !yForm.start_date || !yForm.end_date) { toast.error("Майдонҳои ҳатмиро пур кунед"); return; }
    if (yForm.is_current && !yEditing?.is_current) await supabase.from("academic_years").update({ is_current: false }).eq("is_current", true);
    const { error } = yEditing
      ? await supabase.from("academic_years").update(yForm).eq("id", yEditing.id)
      : await supabase.from("academic_years").insert(yForm);
    if (error) return toast.error(error.message);
    toast.success("Сабт шуд"); setYOpen(false); void load();
  };

  const openSemCreate = () => { setSEditing(null); setSForm({ academic_year_id: years[0]?.id ?? "", type: "autumn", start_date: "", end_date: "", r1_start: "", r1_end: "", r2_start: "", r2_end: "", exam_start: "", exam_end: "", is_current: false }); setSOpen(true); };
  const openSemEdit = (s: Semester) => { setSEditing(s); setSForm({ academic_year_id: s.academic_year_id, type: s.type, start_date: s.start_date, end_date: s.end_date, r1_start: s.r1_start ?? "", r1_end: s.r1_end ?? "", r2_start: s.r2_start ?? "", r2_end: s.r2_end ?? "", exam_start: s.exam_start ?? "", exam_end: s.exam_end ?? "", is_current: s.is_current }); setSOpen(true); };
  const saveSem = async () => {
    if (!sForm.academic_year_id || !sForm.start_date || !sForm.end_date) { toast.error("Майдонҳои ҳатмиро пур кунед"); return; }
    if (sForm.is_current && !sEditing?.is_current) await supabase.from("semesters").update({ is_current: false }).eq("is_current", true);
    const payload = {
      ...sForm,
      r1_start: sForm.r1_start || null, r1_end: sForm.r1_end || null,
      r2_start: sForm.r2_start || null, r2_end: sForm.r2_end || null,
      exam_start: sForm.exam_start || null, exam_end: sForm.exam_end || null,
    };
    const { error } = sEditing
      ? await supabase.from("semesters").update(payload).eq("id", sEditing.id)
      : await supabase.from("semesters").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Сабт шуд"); setSOpen(false); void load();
  };

  const yearName = (id: string) => years.find((y) => y.id === id)?.name ?? "—";
  const currentYear = years.find(y => y.is_current);
  const currentSem = sems.find(s => s.is_current);

  const KPI = [
    { icon: CalendarDays, label: "Солҳои таҳсилӣ",  val: years.length,                              col: "hsl(217 80% 48%)",  bg: "hsl(217 91% 60% / 0.1)" },
    { icon: BookOpen,     label: "Семестрҳо",         val: sems.length,                               col: "hsl(262 83% 46%)",  bg: "hsl(262 83% 58% / 0.1)" },
    { icon: Star,         label: "Соли ҷорӣ",         val: currentYear?.name ?? "—",                  col: "hsl(142 71% 34%)",  bg: "hsl(142 71% 45% / 0.1)" },
    { icon: Clock3,       label: "Семестри ҷорӣ",     val: currentSem ? SEM_LABEL[currentSem.type] ?? currentSem.type : "—", col: "hsl(38 92% 32%)", bg: "hsl(38 92% 44% / 0.1)" },
  ];

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7" style={{ minHeight: "calc(100vh - 56px)", background: "hsl(var(--background))" }}>
      <div className="p-4 md:p-7 space-y-5">

        {/* Сарлавҳа */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
              style={{ color: "hsl(var(--muted-foreground))" }}>Маъмурият</p>
            <h1 className="text-[22px] font-bold tracking-tight"
              style={{ color: "hsl(var(--foreground))" }}>Тақвими таҳсилӣ</h1>
          </div>
          <Button size="sm" className="rounded-xl gap-1.5 text-[12.5px] h-9"
            onClick={tab === "years" ? openYearCreate : openSemCreate}
            disabled={tab === "sems" && years.length === 0}>
            <Plus className="h-3.5 w-3.5" />
            {tab === "years" ? "Соли нав" : "Семестри нав"}
          </Button>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {KPI.map((k, i) => (
            <div key={i} className="px-4 py-3 rounded-2xl flex items-center gap-3"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: k.bg }}>
                <k.icon className="h-4 w-4" style={{ color: k.col }} />
              </div>
              <div>
                <p className="text-[15px] font-bold leading-tight" style={{ color: k.col }}>{k.val}</p>
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{k.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Табҳо */}
        <div className="flex items-center gap-1 p-1 rounded-2xl w-fit"
          style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
          {([["years", "Солҳои таҳсилӣ"], ["sems", "Семестрҳо"]] as const).map(([v, l]) => (
            <button key={v} onClick={() => setTab(v)}
              className="px-4 py-1.5 rounded-xl text-[12.5px] font-semibold transition-all"
              style={tab === v
                ? { background: "hsl(var(--background))", color: "hsl(var(--foreground))", boxShadow: "0 1px 3px rgba(0,0,0,0.12)" }
                : { background: "transparent", color: "hsl(var(--muted-foreground))" }}>
              {l}
            </button>
          ))}
        </div>

        {/* Солҳои таҳсилӣ */}
        {tab === "years" && (
          <div className="rounded-2xl overflow-hidden"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
            {loading ? (
              <div className="p-8 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргирӣ...</div>
            ) : years.length === 0 ? (
              <div className="p-12 text-center">
                <CalendarDays className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.3)" }} />
                <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Соли таҳсилӣ илова нашудааст</p>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr style={{ background: "hsl(var(--muted)/0.4)", borderBottom: "1px solid hsl(var(--border))" }}>
                    {["Ном", "Аз санаи", "То санаи", "Вазъ", ""].map((h, i) => (
                      <th key={i} className={`py-3 text-left text-[11px] font-semibold ${i === 0 ? "pl-5" : "px-3"}`}
                        style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {years.map((y, i) => (
                    <tr key={y.id} className="group transition-colors hover:bg-[hsl(var(--accent)/0.5)]"
                      style={{ borderBottom: i < years.length - 1 ? "1px solid hsl(var(--border))" : undefined }}>
                      <td className="pl-5 py-3.5">
                        <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{y.name}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{fmt(y.start_date)}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{fmt(y.end_date)}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        {y.is_current ? (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                            style={{ background: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)", border: "1px solid hsl(142 71% 45% / 0.25)" }}>
                            <CheckCircle2 className="h-3 w-3" />Ҷорӣ
                          </span>
                        ) : (
                          <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground)/0.5)" }}>—</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <button onClick={() => openYearEdit(y)}
                          className="h-7 w-7 rounded-lg flex items-center justify-center ml-auto transition-colors hover:bg-[hsl(var(--accent))]">
                          <Pencil className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Семестрҳо */}
        {tab === "sems" && (
          <div className="rounded-2xl overflow-hidden"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
            {loading ? (
              <div className="p-8 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргирӣ...</div>
            ) : sems.length === 0 ? (
              <div className="p-12 text-center">
                <BookOpen className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.3)" }} />
                <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Семестр илова нашудааст</p>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr style={{ background: "hsl(var(--muted)/0.4)", borderBottom: "1px solid hsl(var(--border))" }}>
                    {["Соли таҳсилӣ", "Намуд", "Давра", "R1", "R2", "Имтиҳон", "Вазъ", ""].map((h, i) => (
                      <th key={i} className={`py-3 text-left text-[11px] font-semibold ${i === 0 ? "pl-5" : "px-3"}`}
                        style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sems.map((s, i) => {
                    const col = SEM_COL[s.type] ?? "hsl(var(--muted-foreground))";
                    const bg  = SEM_BG[s.type]  ?? "hsl(var(--muted)/0.2)";
                    return (
                      <tr key={s.id} className="group transition-colors hover:bg-[hsl(var(--accent)/0.5)]"
                        style={{ borderBottom: i < sems.length - 1 ? "1px solid hsl(var(--border))" : undefined }}>
                        <td className="pl-5 py-3">
                          <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{yearName(s.academic_year_id)}</p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                            style={{ background: bg, color: col, border: `1px solid ${col}30` }}>
                            {labels.semesterType(s.type)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {fmt(s.start_date)} → {fmt(s.end_date)}
                        </td>
                        <td className="px-3 py-3 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {s.r1_start ? `${fmt(s.r1_start)}…${fmt(s.r1_end)}` : "—"}
                        </td>
                        <td className="px-3 py-3 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {s.r2_start ? `${fmt(s.r2_start)}…${fmt(s.r2_end)}` : "—"}
                        </td>
                        <td className="px-3 py-3 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {s.exam_start ? `${fmt(s.exam_start)}…${fmt(s.exam_end)}` : "—"}
                        </td>
                        <td className="px-3 py-3">
                          {s.is_current ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                              style={{ background: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)", border: "1px solid hsl(142 71% 45% / 0.25)" }}>
                              <CheckCircle2 className="h-3 w-3" />Ҷорӣ
                            </span>
                          ) : (
                            <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground)/0.5)" }}>—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button onClick={() => openSemEdit(s)}
                            className="h-7 w-7 rounded-lg flex items-center justify-center ml-auto transition-colors hover:bg-[hsl(var(--accent))]">
                            <Pencil className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Dialog: Соли таҳсилӣ */}
        <Dialog open={yOpen} onOpenChange={setYOpen}>
          <DialogContent className="max-w-md [&>button]:hidden">
            <DialogHeader style={{ backgroundColor: "hsl(222 47% 11%)", margin: "-24px -24px 24px", padding: "20px 24px", borderRadius: "12px 12px 0 0" }}>
              <DialogTitle style={{ color: "#fff" }}>{yEditing ? "Вироиши соли таҳсилӣ" : "Соли таҳсилии нав"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label style={{ color: "hsl(var(--foreground))" }}>Ном *</Label>
                <Input placeholder="2025-2026" value={yForm.name} onChange={e => setYForm({ ...yForm, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--foreground))" }}>Аз санаи *</Label>
                  <Input type="date" value={yForm.start_date} onChange={e => setYForm({ ...yForm, start_date: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--foreground))" }}>То санаи *</Label>
                  <Input type="date" value={yForm.end_date} onChange={e => setYForm({ ...yForm, end_date: e.target.value })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={yForm.is_current} onCheckedChange={c => setYForm({ ...yForm, is_current: c })} />
                <Label style={{ color: "hsl(var(--foreground))" }}>Соли ҷорӣ</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setYOpen(false)}>Бекор</Button>
              <Button onClick={saveYear}>Сабт кун</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog: Семестр */}
        <Dialog open={sOpen} onOpenChange={setSOpen}>
          <DialogContent className="max-w-xl [&>button]:hidden">
            <DialogHeader style={{ backgroundColor: "hsl(222 47% 11%)", margin: "-24px -24px 24px", padding: "20px 24px", borderRadius: "12px 12px 0 0" }}>
              <DialogTitle style={{ color: "#fff" }}>{sEditing ? "Вироиши семестр" : "Семестри нав"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--foreground))" }}>Соли таҳсилӣ *</Label>
                  <Select value={sForm.academic_year_id} onValueChange={v => setSForm({ ...sForm, academic_year_id: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{years.map(y => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--foreground))" }}>Намуд *</Label>
                  <Select value={sForm.type} onValueChange={v => setSForm({ ...sForm, type: v as SemesterType })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{SEMESTER_TYPES.map(s => <SelectItem key={s} value={s}>{labels.semesterType(s)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--foreground))" }}>Аз санаи *</Label>
                  <Input type="date" value={sForm.start_date} onChange={e => setSForm({ ...sForm, start_date: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--foreground))" }}>То санаи *</Label>
                  <Input type="date" value={sForm.end_date} onChange={e => setSForm({ ...sForm, end_date: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--muted-foreground))" }}>R1 аз</Label>
                  <Input type="date" value={sForm.r1_start} onChange={e => setSForm({ ...sForm, r1_start: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--muted-foreground))" }}>R1 то</Label>
                  <Input type="date" value={sForm.r1_end} onChange={e => setSForm({ ...sForm, r1_end: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--muted-foreground))" }}>R2 аз</Label>
                  <Input type="date" value={sForm.r2_start} onChange={e => setSForm({ ...sForm, r2_start: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--muted-foreground))" }}>R2 то</Label>
                  <Input type="date" value={sForm.r2_end} onChange={e => setSForm({ ...sForm, r2_end: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳон аз</Label>
                  <Input type="date" value={sForm.exam_start} onChange={e => setSForm({ ...sForm, exam_start: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label style={{ color: "hsl(var(--muted-foreground))" }}>Имтиҳон то</Label>
                  <Input type="date" value={sForm.exam_end} onChange={e => setSForm({ ...sForm, exam_end: e.target.value })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={sForm.is_current} onCheckedChange={c => setSForm({ ...sForm, is_current: c })} />
                <Label style={{ color: "hsl(var(--foreground))" }}>Семестри ҷорӣ</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSOpen(false)}>Бекор</Button>
              <Button onClick={saveSem}>Сабт кун</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      </div>
    </div>
  );
}
