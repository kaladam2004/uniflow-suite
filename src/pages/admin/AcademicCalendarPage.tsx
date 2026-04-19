import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, Star } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { SEMESTER_TYPES, useEnumLabels } from "@/lib/enums";
import type { Database } from "@/integrations/supabase/types";

type SemesterType = Database["public"]["Enums"]["semester_type"];
interface AcademicYear { id: string; name: string; start_date: string; end_date: string; is_current: boolean; }
interface Semester {
  id: string; academic_year_id: string; type: SemesterType; start_date: string; end_date: string;
  r1_start: string | null; r1_end: string | null; r2_start: string | null; r2_end: string | null;
  exam_start: string | null; exam_end: string | null; is_current: boolean;
}

export default function AcademicCalendarPage() {
  const { t } = useTranslation();
  const labels = useEnumLabels();
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [sems, setSems] = useState<Semester[]>([]);
  const [loading, setLoading] = useState(true);
  const [yOpen, setYOpen] = useState(false);
  const [yEditing, setYEditing] = useState<AcademicYear | null>(null);
  const [yForm, setYForm] = useState({ name: "", start_date: "", end_date: "", is_current: false });
  const [sOpen, setSOpen] = useState(false);
  const [sEditing, setSEditing] = useState<Semester | null>(null);
  const [sForm, setSForm] = useState<{ academic_year_id: string; type: SemesterType; start_date: string; end_date: string; r1_start: string; r1_end: string; r2_start: string; r2_end: string; exam_start: string; exam_end: string; is_current: boolean }>({
    academic_year_id: "", type: "autumn", start_date: "", end_date: "", r1_start: "", r1_end: "", r2_start: "", r2_end: "", exam_start: "", exam_end: "", is_current: false,
  });

  const load = async () => {
    setLoading(true);
    const [y, s] = await Promise.all([
      supabase.from("academic_years").select("*").order("start_date", { ascending: false }),
      supabase.from("semesters").select("*").order("start_date", { ascending: false }),
    ]);
    if (y.error) toast.error(y.error.message);
    setYears((y.data ?? []) as AcademicYear[]); setSems((s.data ?? []) as Semester[]); setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const openYearCreate = () => { setYEditing(null); setYForm({ name: "", start_date: "", end_date: "", is_current: false }); setYOpen(true); };
  const openYearEdit = (y: AcademicYear) => { setYEditing(y); setYForm({ name: y.name, start_date: y.start_date, end_date: y.end_date, is_current: y.is_current }); setYOpen(true); };
  const saveYear = async () => {
    if (!yForm.name || !yForm.start_date || !yForm.end_date) { toast.error(t("common.required")); return; }
    if (yForm.is_current && !yEditing?.is_current) { await supabase.from("academic_years").update({ is_current: false }).eq("is_current", true); }
    const { error } = yEditing
      ? await supabase.from("academic_years").update(yForm).eq("id", yEditing.id)
      : await supabase.from("academic_years").insert(yForm);
    if (error) return toast.error(error.message);
    toast.success(t("common.success")); setYOpen(false); void load();
  };

  const openSemCreate = () => { setSEditing(null); setSForm({ academic_year_id: years[0]?.id ?? "", type: "autumn", start_date: "", end_date: "", r1_start: "", r1_end: "", r2_start: "", r2_end: "", exam_start: "", exam_end: "", is_current: false }); setSOpen(true); };
  const openSemEdit = (s: Semester) => { setSEditing(s); setSForm({ academic_year_id: s.academic_year_id, type: s.type, start_date: s.start_date, end_date: s.end_date, r1_start: s.r1_start ?? "", r1_end: s.r1_end ?? "", r2_start: s.r2_start ?? "", r2_end: s.r2_end ?? "", exam_start: s.exam_start ?? "", exam_end: s.exam_end ?? "", is_current: s.is_current }); setSOpen(true); };
  const saveSem = async () => {
    if (!sForm.academic_year_id || !sForm.start_date || !sForm.end_date) { toast.error(t("common.required")); return; }
    if (sForm.is_current && !sEditing?.is_current) { await supabase.from("semesters").update({ is_current: false }).eq("is_current", true); }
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
    toast.success(t("common.success")); setSOpen(false); void load();
  };

  const yearName = (id: string) => years.find((y) => y.id === id)?.name ?? "—";

  return (
    <div className="space-y-6 max-w-7xl">
      <PageHeader title={`${t("nav.academicYears")} / ${t("nav.semesters")}`} />

      <Card><CardContent className="pt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold">{t("nav.academicYears")}</h2>
          <Button size="sm" onClick={openYearCreate}><Plus className="h-4 w-4 mr-2" />{t("academic.addYear")}</Button>
        </div>
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead>{t("academic.yearName")}</TableHead>
              <TableHead>{t("academic.startDate")}</TableHead>
              <TableHead>{t("academic.endDate")}</TableHead>
              <TableHead>{t("academic.isCurrent")}</TableHead>
              <TableHead className="text-right">{t("common.actions")}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={5} className="text-center py-6 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                : years.length === 0 ? <TableRow><TableCell colSpan={5}><EmptyState /></TableCell></TableRow>
                  : years.map((y) => (
                    <TableRow key={y.id}>
                      <TableCell className="font-medium">{y.name}</TableCell>
                      <TableCell>{y.start_date}</TableCell>
                      <TableCell>{y.end_date}</TableCell>
                      <TableCell>{y.is_current && <Badge className="bg-primary text-primary-foreground"><Star className="h-3 w-3 mr-1" />{t("academic.isCurrent")}</Badge>}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => openYearEdit(y)}><Pencil className="h-4 w-4" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      </CardContent></Card>

      <Card><CardContent className="pt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold">{t("nav.semesters")}</h2>
          <Button size="sm" onClick={openSemCreate} disabled={years.length === 0}><Plus className="h-4 w-4 mr-2" />{t("academic.addSemester")}</Button>
        </div>
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader><TableRow>
              <TableHead>{t("academic.yearName")}</TableHead>
              <TableHead>{t("academic.type")}</TableHead>
              <TableHead>{t("common.from")} → {t("common.to")}</TableHead>
              <TableHead>{t("academic.r1Window")}</TableHead>
              <TableHead>{t("academic.r2Window")}</TableHead>
              <TableHead>{t("academic.examWindow")}</TableHead>
              <TableHead>{t("academic.isCurrent")}</TableHead>
              <TableHead className="text-right">{t("common.actions")}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={8} className="text-center py-6 text-sm text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                : sems.length === 0 ? <TableRow><TableCell colSpan={8}><EmptyState /></TableCell></TableRow>
                  : sems.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{yearName(s.academic_year_id)}</TableCell>
                      <TableCell><Badge variant="outline">{labels.semesterType(s.type)}</Badge></TableCell>
                      <TableCell className="text-xs">{s.start_date} → {s.end_date}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.r1_start ? `${s.r1_start}…${s.r1_end}` : "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.r2_start ? `${s.r2_start}…${s.r2_end}` : "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.exam_start ? `${s.exam_start}…${s.exam_end}` : "—"}</TableCell>
                      <TableCell>{s.is_current && <Badge className="bg-primary text-primary-foreground"><Star className="h-3 w-3 mr-1" />{t("academic.isCurrent")}</Badge>}</TableCell>
                      <TableCell className="text-right"><Button variant="ghost" size="icon" onClick={() => openSemEdit(s)}><Pencil className="h-4 w-4" /></Button></TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      </CardContent></Card>

      <Dialog open={yOpen} onOpenChange={setYOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{yEditing ? t("common.edit") : t("common.create")} — {t("academic.yearName")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>{t("common.name")} *</Label><Input placeholder="2025-2026" value={yForm.name} onChange={(e) => setYForm({ ...yForm, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{t("academic.startDate")} *</Label><Input type="date" value={yForm.start_date} onChange={(e) => setYForm({ ...yForm, start_date: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t("academic.endDate")} *</Label><Input type="date" value={yForm.end_date} onChange={(e) => setYForm({ ...yForm, end_date: e.target.value })} /></div>
            </div>
            <div className="flex items-center gap-2"><Switch checked={yForm.is_current} onCheckedChange={(c) => setYForm({ ...yForm, is_current: c })} /><Label>{t("academic.isCurrent")}</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setYOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={saveYear} className="bg-gradient-primary">{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={sOpen} onOpenChange={setSOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{sEditing ? t("common.edit") : t("common.create")} — {t("nav.semesters")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>{t("academic.yearName")} *</Label>
                <Select value={sForm.academic_year_id} onValueChange={(v) => setSForm({ ...sForm, academic_year_id: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{years.map((y) => <SelectItem key={y.id} value={y.id}>{y.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>{t("academic.type")} *</Label>
                <Select value={sForm.type} onValueChange={(v) => setSForm({ ...sForm, type: v as SemesterType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SEMESTER_TYPES.map((s) => <SelectItem key={s} value={s}>{labels.semesterType(s)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>{t("academic.startDate")} *</Label><Input type="date" value={sForm.start_date} onChange={(e) => setSForm({ ...sForm, start_date: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t("academic.endDate")} *</Label><Input type="date" value={sForm.end_date} onChange={(e) => setSForm({ ...sForm, end_date: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>R1 {t("common.from")}</Label><Input type="date" value={sForm.r1_start} onChange={(e) => setSForm({ ...sForm, r1_start: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>R1 {t("common.to")}</Label><Input type="date" value={sForm.r1_end} onChange={(e) => setSForm({ ...sForm, r1_end: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>R2 {t("common.from")}</Label><Input type="date" value={sForm.r2_start} onChange={(e) => setSForm({ ...sForm, r2_start: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>R2 {t("common.to")}</Label><Input type="date" value={sForm.r2_end} onChange={(e) => setSForm({ ...sForm, r2_end: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t("academic.examWindow")} {t("common.from")}</Label><Input type="date" value={sForm.exam_start} onChange={(e) => setSForm({ ...sForm, exam_start: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>{t("academic.examWindow")} {t("common.to")}</Label><Input type="date" value={sForm.exam_end} onChange={(e) => setSForm({ ...sForm, exam_end: e.target.value })} /></div>
            </div>
            <div className="flex items-center gap-2"><Switch checked={sForm.is_current} onCheckedChange={(c) => setSForm({ ...sForm, is_current: c })} /><Label>{t("academic.isCurrent")}</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={saveSem} className="bg-gradient-primary">{t("common.save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
