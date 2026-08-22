import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  TrendingUp, Plus, Play, Square, AlertCircle, Pencil, Trash2, Loader2,
  ArrowLeft, Users, BookOpen, CheckCircle2, AlertTriangle, Clock, Search, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";
import { useTranslation } from "react-i18next";
import { logAudit } from "@/lib/auditLog";
import { useRatingPeriodsData, fmtDate, daysBetween, type Period } from "./ratingPeriods/useRatingPeriodsData";

const PRIMARY = "hsl(243 75% 59%)";
const STATUS_TONE: Record<string, { bg: string; color: string }> = {
  draft:    { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)"  },
  active:   { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" },
  closed:   { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  archived: { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};

/**
 * RatingPeriodsPage — CRUD-и воқеии давраҳои рейтинг барои Декан/Муовини
 * декан/Super Admin (rp_modify RLS). Ректор ба ин саҳифа ДИГАР ҳидоят
 * намешавад — ӯ барои кушодан/бастани давра масъул нест, балки барои
 * назорати умумидонишгоҳӣ Executive Rating Monitoring Center дорад
 * (src/pages/rector/ratingMonitoring/RectorRatingMonitoringPage.tsx),
 * ки ҳамин useRatingPeriodsData()-ро бе ягон нусхабардорӣ reuse мекунад.
 */
export default function RatingPeriodsPage() {
  const { t } = useTranslation();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canManage = hasAnyRole(["super_admin", "dean", "vice_dean"]);

  const { periods, semesters, statsByPeriod, isOverdue, isLoading } = useRatingPeriodsData();

  const [createDialog, setCreateDialog] = useState(false);
  const [form, setForm] = useState({ semester_id: "", kind: "R1", start_date: "", end_date: "" });
  const [editTarget, setEditTarget] = useState<Period | null>(null);
  const [editForm, setEditForm] = useState({ start_date: "", end_date: "" });
  const [selectedPeriod, setSelectedPeriod] = useState<Period | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const STATUS_LABELS: Record<string, string> = {
    draft: t('ratingPeriods.statusDraft'),
    active: t('ratingPeriods.statusActive'),
    closed: t('ratingPeriods.statusClosed'),
    archived: t('ratingPeriods.statusArchived'),
  };

  const kpi = useMemo(() => {
    const active = periods.filter(p => p.status === "active");
    const overdue = periods.filter(p => isOverdue(p));
    return { total: periods.length, active: active.length, overdue: overdue.length };
  }, [periods, isOverdue]);

  const filtered = useMemo(() => {
    let r = periods;
    if (statusFilter !== "all") r = r.filter(p => p.status === statusFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      r = r.filter(p => `${p.semester?.academic_year?.name ?? ""} ${p.semester?.type ?? ""} ${p.kind}`.toLowerCase().includes(q));
    }
    return r;
  }, [periods, statusFilter, search]);

  const createPeriod = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("rating_periods").insert({ semester_id: form.semester_id, kind: form.kind as "R1"|"R2", start_date: form.start_date, end_date: form.end_date }).select("id").single();
      if (error) throw error;
      await logAudit({ action: "rating_period.created", resource_type: "rating_periods", resource_id: data?.id, details: form, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rating-periods"] });
      setCreateDialog(false);
      toast.success(t('ratingPeriods.created'));
      setForm({ semester_id: "", kind: "R1", start_date: "", end_date: "" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updatePeriod = useMutation({
    mutationFn: async () => {
      if (!editForm.start_date || !editForm.end_date || !editTarget) throw new Error(t('ratingPeriods.fillDates'));
      const { error } = await supabase.from("rating_periods").update({
        start_date: editForm.start_date,
        end_date: editForm.end_date,
      }).eq("id", editTarget.id);
      if (error) throw error;
      await logAudit({ action: "rating_period.updated", resource_type: "rating_periods", resource_id: editTarget.id, details: editForm, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rating-periods"] });
      setEditTarget(null);
      toast.success(t('ratingPeriods.updated'));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deletePeriod = async (id: string) => {
    if (!await confirmDialog(t('ratingPeriods.confirmDelete'))) return;
    const { error } = await supabase.from("rating_periods").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      await logAudit({ action: "rating_period.deleted", resource_type: "rating_periods", resource_id: id, user_id: user?.id });
      qc.invalidateQueries({ queryKey: ["rating-periods"] }); toast.success(t('ratingPeriods.deleted')); if (selectedPeriod?.id === id) setSelectedPeriod(null);
    }
  };

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const update: Record<string, unknown> = { status };
      if (status === "active") { update.activated_by = user!.id; update.activated_at = new Date().toISOString(); }
      if (status === "closed") { update.closed_by = user!.id; update.closed_at = new Date().toISOString(); }
      const { error } = await supabase.from("rating_periods").update(update as never).eq("id", id);
      if (error) throw error;
      await logAudit({ action: "rating_period.status_updated", resource_type: "rating_periods", resource_id: id, details: { status }, user_id: user?.id });
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["rating-periods"] });
      toast.success(t('ratingPeriods.statusUpdated'));
      if (selectedPeriod?.id === vars.id) setSelectedPeriod(p => p ? { ...p, status: vars.status } : p);
    },
    onError: () => toast.error(t('common.error')),
  });

  /* ══════════════════════════════ ТАФСИЛОТИ ДАВРА ══════════════════════════════ */
  if (selectedPeriod) {
    const p = periods.find(x => x.id === selectedPeriod.id) ?? selectedPeriod;
    const stat = statsByPeriod.get(p.id);
    const tone = STATUS_TONE[p.status] ?? STATUS_TONE.draft;
    const overdue = isOverdue(p);
    const daysLeft = p.end_date ? daysBetween(new Date(), new Date(p.end_date)) : null;

    return (
      <div className="p-6 space-y-5 max-w-6xl mx-auto animate-in fade-in duration-500">
        <button onClick={() => setSelectedPeriod(null)} className="flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors hover:bg-[hsl(var(--accent))] px-3 py-1.5 rounded-xl -ml-3" style={{ color: "hsl(var(--muted-foreground))" }}>
          <ArrowLeft className="h-4 w-4" />{t('ratingPeriods.title')}
        </button>

        <div className="p-5 rounded-2xl flex items-start justify-between gap-4 flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", boxShadow: `0 2px 20px ${tone.bg}` }}>
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: tone.bg, color: tone.color }}>
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                  {p.semester?.academic_year?.name} — {p.semester?.type} · {p.kind}
                </h1>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg" style={{ background: tone.bg, color: tone.color }}>{STATUS_LABELS[p.status]}</span>
                {overdue && (
                  <span className="flex items-center gap-1 text-[10.5px] font-bold px-2.5 py-0.5 rounded-lg" style={{ background: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 45%)" }}>
                    <AlertTriangle className="h-3 w-3" />Мӯҳлат гузашт
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 mt-1.5 flex-wrap text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{fmtDate(p.start_date)} — {fmtDate(p.end_date)}</span>
                {daysLeft !== null && p.status === "active" && (
                  <span style={{ color: overdue ? "hsl(0 84% 45%)" : "hsl(var(--muted-foreground))" }}>
                    {overdue ? `${Math.abs(daysLeft)} рӯз гузашт` : `${daysLeft} рӯз боқӣ`}
                  </span>
                )}
                {p.activator && <span>Фаъол карда шуд: {p.activator.last_name} {p.activator.first_name}</span>}
                {p.closer && <span>Пӯшида шуд: {p.closer.last_name} {p.closer.first_name}</span>}
              </div>
            </div>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              {p.status === "draft" && (
                <>
                  <Button size="sm" onClick={() => updateStatus.mutate({ id: p.id, status: "active" })} className="h-9 rounded-xl text-[12.5px] gap-1.5 font-semibold" style={{ background: "hsl(160 84% 39%)", color: "#fff" }}>
                    <Play className="h-4 w-4" />{t('ratingPeriods.activate')}
                  </Button>
                  <Button size="sm" variant="outline" className="h-9 rounded-xl" onClick={() => { setEditTarget(p); setEditForm({ start_date: p.start_date ?? "", end_date: p.end_date ?? "" }); }}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" className="h-9 rounded-xl text-red-500 hover:text-red-700 hover:border-red-300" onClick={() => deletePeriod(p.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
              {p.status === "active" && (
                <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: p.id, status: "closed" })} className="h-9 rounded-xl text-[12.5px] gap-1.5 font-semibold">
                  <Square className="h-4 w-4" />{t('ratingPeriods.close')}
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { icon: BookOpen, label: "Фан × гурӯҳ", value: stat?.classCount ?? 0, color: PRIMARY, bg: PRIMARY + "18" },
            { icon: Users, label: "Донишҷӯён (интизорӣ)", value: stat?.totalExpected ?? 0, color: "hsl(217 91% 60%)", bg: "hsl(217 91% 60% / 0.12)" },
            { icon: CheckCircle2, label: "Сабти воқеӣ", value: stat?.totalFilled ?? 0, color: "hsl(160 84% 39%)", bg: "hsl(160 84% 39% / 0.12)" },
            { icon: TrendingUp, label: "Сатҳи пуршавӣ", value: `${(stat?.fillRate ?? 0).toFixed(0)}%`, color: (stat?.fillRate ?? 0) >= 75 ? "hsl(160 84% 39%)" : (stat?.fillRate ?? 0) >= 40 ? "hsl(38 92% 44%)" : "hsl(0 84% 50%)", bg: "hsl(160 84% 39% / 0.1)" },
            { icon: AlertCircle, label: "Нопурра / Холӣ", value: `${stat?.incompleteCount ?? 0} / ${stat?.emptyCount ?? 0}`, color: "hsl(0 84% 50%)", bg: "hsl(0 84% 52% / 0.1)" },
          ].map((k, i) => (
            <div key={i} className="flex items-center gap-2.5 rounded-xl px-3 py-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: k.bg }}>
                <k.icon className="h-4 w-4" style={{ color: k.color }} />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-black leading-none" style={{ color: k.color }}>{k.value}</p>
                <p className="text-[9.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{k.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-3.5 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
            <BookOpen className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Фарогирии фанҳо ва гурӯҳҳо</p>
          </div>
          {!stat || stat.classes.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Барои ин семестр дар teacher_loads ягон фан/гурӯҳ сабт нашудааст</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ background: "hsl(var(--muted)/0.4)" }}>
                    {["Фан", "Гурӯҳ", "Омӯзгор", "Интизорӣ", "Сабтшуда", "Сатҳи пуршавӣ"].map((h, i) => (
                      <th key={i} className={`text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4 ${i >= 3 ? "text-center" : "text-left"}`} style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stat.classes.map(c => {
                    const cTone = c.expected === 0 ? STATUS_TONE.archived : c.pct >= 100 ? STATUS_TONE.active : c.pct > 0 ? STATUS_TONE.draft : { bg: "hsl(0 84% 52% / 0.1)", color: "hsl(0 84% 45%)" };
                    return (
                      <tr key={c.key} className="transition-colors hover:bg-[hsl(var(--accent)/0.3)]" style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}>
                        <td className="px-4 py-2.5">
                          <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{c.subjectName}</p>
                          <p className="text-[9.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{c.subjectCode}</p>
                        </td>
                        <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>{c.groupName}</td>
                        <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{c.teacherName}</td>
                        <td className="px-4 py-2.5 text-[12px] text-center font-semibold" style={{ color: "hsl(var(--foreground))" }}>{c.expected}</td>
                        <td className="px-4 py-2.5 text-[12px] text-center font-semibold" style={{ color: "hsl(var(--foreground))" }}>{c.filled}</td>
                        <td className="px-4 py-2.5 text-center">
                          <span className="inline-block text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: cTone.bg, color: cTone.color }}>
                            {c.expected === 0 ? "—" : `${c.pct}%`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ══════════════════════════════ РӮЙХАТИ ДАВРАҲО ══════════════════════════════ */
  return (
    <div className="p-6 space-y-5 max-w-6xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Академӣ</p>
          <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <TrendingUp className="h-5 w-5" style={{ color: PRIMARY }} />{t('ratingPeriods.title')}
          </h1>
        </div>
        {canManage && <Button className="shadow-sm h-9 rounded-xl" onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />{t('ratingPeriods.create')}</Button>}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {[
          { label: "Ҷамъи давраҳо", value: kpi.total, color: PRIMARY, bg: PRIMARY + "18" },
          { label: "Фаъол", value: kpi.active, color: "hsl(160 84% 39%)", bg: "hsl(160 84% 39% / 0.12)" },
          { label: "Мӯҳлаташон гузашта", value: kpi.overdue, color: kpi.overdue > 0 ? "hsl(0 84% 50%)" : "hsl(var(--muted-foreground))", bg: kpi.overdue > 0 ? "hsl(0 84% 52% / 0.12)" : "hsl(var(--muted))" },
        ].map((s, i) => (
          <div key={i} className="px-4 py-3 rounded-2xl flex items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[18px] font-bold leading-none" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[11.5px] font-medium" style={{ color: "hsl(var(--foreground))" }}>{s.label}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input placeholder="Ҷустуҷӯи семестр..." className="pl-9 h-9 w-56 rounded-xl text-[13px]" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 rounded-xl text-[12.5px] w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
            {Object.keys(STATUS_TONE).map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="text-[11px] font-semibold ml-auto" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} давра</span>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
        {isLoading ? (
          <div className="py-16 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />{t('common.loading')}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{t('ratingPeriods.noPeriods')}</div>
        ) : filtered.map((p, idx: number) => {
          const stat = statsByPeriod.get(p.id);
          const tone = STATUS_TONE[p.status] ?? STATUS_TONE.draft;
          const overdue = isOverdue(p);
          return (
            <div key={p.id} onClick={() => setSelectedPeriod(p)}
              className="flex items-center gap-4 px-5 py-3.5 cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
              style={{ borderTop: idx > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
              <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: tone.bg, color: tone.color }}>
                <TrendingUp className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    {p.semester?.academic_year?.name} — {p.semester?.type} · {p.kind}
                  </p>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md" style={{ background: tone.bg, color: tone.color }}>{STATUS_LABELS[p.status]}</span>
                  {overdue && (
                    <span className="flex items-center gap-1 text-[9.5px] font-bold px-2 py-0.5 rounded-md" style={{ background: "hsl(0 84% 52% / 0.12)", color: "hsl(0 84% 45%)" }}>
                      <AlertTriangle className="h-2.5 w-2.5" />Мӯҳлат гузашт
                    </span>
                  )}
                </div>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {fmtDate(p.start_date)} — {fmtDate(p.end_date)} · {stat?.classCount ?? 0} фан×гурӯҳ · {p.activator ? `Фаъолсоз: ${p.activator.last_name} ${p.activator.first_name}` : "Ҳанӯз фаъол нашуда"}
                </p>
              </div>
              <div className="flex-shrink-0 w-32 text-right">
                <p className="text-[13px] font-black" style={{ color: (stat?.fillRate ?? 0) >= 75 ? "hsl(160 84% 39%)" : (stat?.fillRate ?? 0) >= 40 ? "hsl(38 92% 40%)" : "hsl(0 84% 50%)" }}>
                  {(stat?.fillRate ?? 0).toFixed(0)}%
                </p>
                <p className="text-[9.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{stat?.totalFilled ?? 0} / {stat?.totalExpected ?? 0} сабт</p>
              </div>
              <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
          );
        })}
      </div>

      <Dialog open={!!editTarget} onOpenChange={o => { if (!o) setEditTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('ratingPeriods.editTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>{t('ratingPeriods.startDate')} *</Label><Input type="date" value={editForm.start_date} onChange={e => setEditForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label>{t('ratingPeriods.endDate')} *</Label><Input type="date" value={editForm.end_date} onChange={e => setEditForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>{t('common.cancel')}</Button>
            <Button disabled={updatePeriod.isPending} onClick={() => updatePeriod.mutate()}>
              {updatePeriod.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{t('common.saving')}</> : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('ratingPeriods.createTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t('ratingPeriods.semesterCol')} *</Label>
              <Select value={form.semester_id} onValueChange={v => setForm(p => ({ ...p, semester_id: v }))}>
                <SelectTrigger><SelectValue placeholder={t('ratingPeriods.semesterPlaceholder')} /></SelectTrigger>
                <SelectContent>
                  {semesters.map(s => <SelectItem key={s.id} value={s.id}>{s.academic_year?.name} — {s.type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('ratingPeriods.kindLabel')} *</Label>
              <Select value={form.kind} onValueChange={v => setForm(p => ({ ...p, kind: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="R1">{t('ratingPeriods.r1')}</SelectItem>
                  <SelectItem value="R2">{t('ratingPeriods.r2')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>{t('ratingPeriods.startDate')} *</Label><Input type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))} /></div>
              <div><Label>{t('ratingPeriods.endDate')} *</Label><Input type="date" value={form.end_date} onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>{t('common.cancel')}</Button>
            <Button onClick={() => { if (!form.semester_id || !form.start_date || !form.end_date) return; createPeriod.mutate(); }}>{t('ratingPeriods.create_action')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
