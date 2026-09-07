import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  ScrollText, CheckCircle, XCircle, Eye,
  Search, Clock, User, BookOpen, Loader2,
  X, FileText, Building2, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { syllabusCompleteness, SYLLABUS_COMPLETENESS_LABEL, SYLLABUS_COMPLETENESS_PAL } from "@/lib/syllabusCompleteness";

// ─── Types ──────────────────────────────────────────────────────────────────

type SyllabusStatus = "draft" | "submitted" | "approved" | "rejected" | "archived";

interface Syllabus {
  id: string;
  status: SyllabusStatus;
  description: string | null;
  review_notes: string | null;
  created_at: string;
  subject?: { name_tg: string; code: string; department?: { name_tg: string } | null } | null;
  teacher?: { first_name: string; last_name: string } | null;
  semester?: { type: string; academic_year?: { name: string } | null } | null;
}

// ─── Status labels & tones (real syllabus_status enum only) ───────────────────

const STATUS_LABELS: Record<SyllabusStatus, string> = {
  draft: "Лоиҳа",
  submitted: "Барои тасдиқ ирсол шуд",
  approved: "Тасдиқ шуд",
  rejected: "Рад шуд",
  archived: "Бойгонишуда",
};
const STATUS_TONE: Record<SyllabusStatus, { bg: string; color: string }> = {
  draft:     { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
  submitted: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  approved:  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  rejected:  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
  archived:  { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};

export default function AcademicCouncilSyllabiPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewing, setViewing] = useState<Syllabus | null>(null);
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  const { data: syllabi = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["ac-syllabi-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("syllabi")
        .select("*, subject:subjects(name_tg, code, department:departments(name_tg)), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), semester:semesters(type, academic_year:academic_years(name))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Syllabus[];
    },
  });

  const { data: topicCountById = {} } = useQuery({
    queryKey: ["ac-syllabi-topic-counts", syllabi.map((s) => s.id).join(",")],
    enabled: syllabi.length > 0,
    queryFn: async () => {
      const ids = syllabi.map((s) => s.id);
      const { data } = await supabase.from("syllabus_topics").select("syllabus_id").in("syllabus_id", ids);
      const counts: Record<string, number> = {};
      (data ?? []).forEach((t: any) => { counts[t.syllabus_id] = (counts[t.syllabus_id] ?? 0) + 1; });
      return counts;
    },
  });

  const filtered = syllabi.filter((s) => {
    const q = search.toLowerCase();
    const matchSearch = (s.subject?.name_tg ?? "").toLowerCase().includes(q) ||
      `${s.teacher?.last_name ?? ""} ${s.teacher?.first_name ?? ""}`.toLowerCase().includes(q);
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const stats = {
    pending: syllabi.filter((s) => s.status === "submitted").length,
    approved: syllabi.filter((s) => s.status === "approved").length,
    rejected: syllabi.filter((s) => s.status === "rejected").length,
    archived: syllabi.filter((s) => s.status === "archived").length,
  };

  const doAction = async (action: "approved" | "rejected") => {
    if (!viewing) return;
    setProcessing(true);
    try {
      const update: {
        status: "approved" | "rejected";
        reviewed_by?: string;
        reviewed_at: string;
        review_notes?: string;
        approved_by?: string;
        approved_at?: string;
      } = {
        status: action, reviewed_by: user?.id, reviewed_at: new Date().toISOString(),
      };
      if (notes) update.review_notes = notes;
      if (action === "approved") { update.approved_by = user?.id; update.approved_at = new Date().toISOString(); }
      const { error } = await supabase.from("syllabi").update(update).eq("id", viewing.id);
      if (error) throw error;
      toast.success(action === "approved" ? "Силлабус тасдиқ шуд" : "Силлабус рад шуд");
      setViewing(null);
      setNotes("");
      qc.invalidateQueries({ queryKey: ["ac-syllabi-all"] });
    } catch (e: any) { toast.error(e.message || "Хато"); }
    finally { setProcessing(false); }
  };

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              Силлабусҳои донишгоҳ
            </h1>
            {!isLoading && (
              <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                {syllabi.length} силлабус
              </span>
            )}
          </div>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Тасдиқ ва назорати силлабусҳои ҳамаи кафедраҳо аз тарафи Шӯрои олимон.
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={() => void refetch()} className="h-9 w-9 rounded-xl" disabled={isLoading || isRefetching}>
          <RefreshCw className={cn("h-4 w-4", isRefetching && "animate-spin")} />
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Clock,       label: "Интизори баррасӣ", value: stats.pending,  color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: CheckCircle, label: "Тасдиқ шуд",       value: stats.approved, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: XCircle,     label: "Рад шуд",          value: stats.rejected, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
          { icon: FileText,    label: "Бойгонишуда",      value: stats.archived, color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                {isLoading ? "—" : s.value}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ҷустуҷӯи фан ё омӯзгор..."
              value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }} />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")}
              className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
            {(Object.keys(STATUS_LABELS) as SyllabusStatus[]).map((k) => (
              <SelectItem key={k} value={k}>{STATUS_LABELS[k]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-3.5 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
          <ScrollText className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            Рӯйхати силлабусҳо ({filtered.length})
          </p>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Силлабус ёфт нашуд
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: "hsl(var(--muted)/0.4)" }}>
                  {["Фан ва омӯзгор", "Кафедра", "Семестр", "Мазмун", "Ҳолат", "Санаи ирсол", ""].map((h, i) => (
                    <th key={i} className={cn("text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4", i === 6 ? "text-right" : "text-left")}
                      style={{ color: "hsl(var(--muted-foreground))" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const tone = STATUS_TONE[s.status] ?? STATUS_TONE.draft;
                  const comp = syllabusCompleteness(s as unknown as Record<string, unknown>, topicCountById[s.id] ?? 0);
                  const cpal = SYLLABUS_COMPLETENESS_PAL[comp.status];
                  return (
                    <tr key={s.id} className="transition-colors hover:bg-[hsl(var(--accent)/0.3)]" style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: "hsl(var(--primary)/0.08)" }}>
                            <FileText className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                              {s.subject?.name_tg ?? "—"}
                            </p>
                            <p className="text-[10.5px] flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                              <User className="h-2.5 w-2.5" />
                              {s.teacher ? `${s.teacher.last_name} ${s.teacher.first_name}` : "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {s.subject?.department?.name_tg ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[12px] font-medium" style={{ color: "hsl(var(--foreground))" }}>
                          {s.semester?.type === "autumn" ? "Тирамоҳ" : s.semester?.type === "spring" ? "Баҳор" : "—"}
                        </p>
                        <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {s.semester?.academic_year?.name ?? ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center text-[10px] font-bold px-2 py-1 rounded-lg"
                          style={{ background: cpal.bg, color: cpal.color }}
                          title={comp.status === "complete" ? undefined : `Холист: ${comp.missingLabels.join(", ")}`}>
                          {SYLLABUS_COMPLETENESS_LABEL[comp.status]} · {comp.filled}/{comp.total}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center text-[10.5px] font-semibold px-2.5 py-1 rounded-lg"
                          style={{ background: tone.bg, color: tone.color }}>
                          {STATUS_LABELS[s.status] ?? s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[12px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {s.created_at ? format(new Date(s.created_at), "dd.MM.yyyy") : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => { setViewing(s); setNotes(s.review_notes ?? ""); }}
                          className="h-8 gap-1.5 text-[12px] rounded-lg"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Дидан
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Review Dialog ──────────────────────────────────── */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-2xl rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(var(--primary))" }}>
                <ScrollText className="h-5 w-5" style={{ color: "hsl(var(--primary-foreground))" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">Баррасии силлабус</DialogTitle>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Шӯрои олимон</p>
              </div>
            </div>
          </DialogHeader>

          {viewing && (
            <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
              {/* Subject info */}
              <div className="p-4 rounded-2xl space-y-3" style={{ background: "hsl(var(--muted)/0.4)" }}>
                <div className="flex items-center gap-3">
                  <BookOpen className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
                  <div>
                    <p className="font-bold text-[13.5px]" style={{ color: "hsl(var(--foreground))" }}>{viewing.subject?.name_tg ?? "—"}</p>
                    {viewing.subject?.code && (
                      <span className="font-mono text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{viewing.subject.code}</span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[12.5px]">
                  <div>
                    <span style={{ color: "hsl(var(--muted-foreground))" }}>Омӯзгор: </span>
                    <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {viewing.teacher ? `${viewing.teacher.last_name} ${viewing.teacher.first_name}` : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Building2 className="h-3 w-3" style={{ color: "hsl(var(--muted-foreground))" }} />
                    <span style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра: </span>
                    <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{viewing.subject?.department?.name_tg ?? "—"}</span>
                  </div>
                  <div>
                    <span style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат: </span>
                    <span className="inline-flex items-center text-[10.5px] font-semibold px-2 py-0.5 rounded-lg ml-1"
                      style={{ background: (STATUS_TONE[viewing.status] ?? STATUS_TONE.draft).bg, color: (STATUS_TONE[viewing.status] ?? STATUS_TONE.draft).color }}>
                      {STATUS_LABELS[viewing.status] ?? viewing.status}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: "hsl(var(--muted-foreground))" }}>Сана: </span>
                    <span className="font-semibold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
                      {viewing.created_at ? format(new Date(viewing.created_at), "dd.MM.yyyy") : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Syllabus content preview */}
              {viewing.description && (
                <div className="space-y-2">
                  <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсифи фан</Label>
                  <div className="p-4 rounded-xl text-[13px] leading-relaxed" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                    {viewing.description}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="space-y-2">
                <Label className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Эзоҳи Шӯрои олимон
                </Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-xl resize-none"
                  rows={3}
                  placeholder="Эзоҳ барои омӯзгор..."
                />
              </div>
            </div>
          )}

          <DialogFooter className="px-6 pb-6 gap-2 flex-row items-center justify-between sm:justify-between" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setViewing(null)} className="h-10 px-4 rounded-xl text-[13px]">
              Бекор
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => doAction("rejected")}
                disabled={processing}
                className="h-10 px-4 rounded-xl text-[13px] gap-2"
                style={{ borderColor: "hsl(346 78% 52% / 0.35)", color: "hsl(346 72% 42%)" }}
              >
                {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                Рад кун
              </Button>
              <Button
                onClick={() => doAction("approved")}
                disabled={processing}
                className="h-10 px-5 rounded-xl text-[13px] gap-2"
                style={{ background: "hsl(160 68% 30%)", color: "#fff" }}
              >
                {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                Тасдиқ кун
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
