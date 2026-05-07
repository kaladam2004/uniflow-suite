import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import {
  ScrollText, CheckCircle, XCircle, RotateCcw, Eye,
  Search, Filter, Clock, User, BookOpen, Loader2,
  X, ChevronRight, FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  draft: "Лоиҳа",
  submitted: "Барои тасдиқ ирсол шуд",
  hod_approved: "Мудир тасдиқ кард",
  hod_rejected: "Мудир рад кард",
  approved: "Тасдиқ шуд",
  rejected: "Рад шуд",
  revision: "Ба ислоҳ баргашт",
};
const STATUS_VARIANT: Record<string, "success" | "rose" | "warn" | "info" | "neutral"> = {
  draft: "neutral", submitted: "info", hod_approved: "info",
  hod_rejected: "rose", approved: "success", rejected: "rose", revision: "warn",
};

export default function AcademicCouncilSyllabiPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewing, setViewing] = useState<any | null>(null);
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  const { data: syllabi = [], isLoading } = useQuery({
    queryKey: ["ac-syllabi-all"],
    queryFn: async () => {
      const { data } = await supabase
        .from("syllabi")
        .select("*, subject:subjects(name_tg, code), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), semester:semesters(type, academic_year:academic_years(name)), department:departments(name_tg)")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const filtered = (syllabi as any[]).filter((s) => {
    const q = search.toLowerCase();
    const matchSearch = (s.subject?.name_tg ?? "").toLowerCase().includes(q) ||
      `${s.teacher?.last_name ?? ""} ${s.teacher?.first_name ?? ""}`.toLowerCase().includes(q);
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const stats = {
    pending: (syllabi as any[]).filter((s) => s.status === "hod_approved").length,
    approved: (syllabi as any[]).filter((s) => s.status === "approved").length,
    rejected: (syllabi as any[]).filter((s) => s.status === "rejected").length,
    revision: (syllabi as any[]).filter((s) => s.status === "revision").length,
  };

  const doAction = async (action: "approved" | "rejected" | "revision") => {
    if (!viewing) return;
    setProcessing(true);
    try {
      const update: any = { status: action, reviewed_by: user?.id, reviewed_at: new Date().toISOString() };
      if (notes) update.review_notes = notes;
      if (action === "approved") { update.approved_by = user?.id; update.approved_at = new Date().toISOString(); }
      const { error } = await supabase.from("syllabi").update(update).eq("id", viewing.id);
      if (error) throw error;
      toast.success(action === "approved" ? "Силлабус тасдиқ шуд" : action === "rejected" ? "Силлабус рад шуд" : "Ба ислоҳ баргашт");
      setViewing(null);
      setNotes("");
      qc.invalidateQueries({ queryKey: ["ac-syllabi-all"] });
    } catch (e: any) { toast.error(e.message); }
    finally { setProcessing(false); }
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        <div className="premium-header">
          <div>
            <div className="premium-eyebrow"><ScrollText className="h-3 w-3 mr-1" />Тасдиқи силлабус</div>
            <h1 className="premium-h1">Силлабусҳои донишгоҳ</h1>
            <p className="premium-subtitle">Тасдиқ ва назорати силлабусҳои ҳамаи кафедраҳо аз тарафи Шӯрои олимон.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Ҷустуҷӯи силлабус..." className="h-10 pl-10 w-[220px] bg-white/60 border-none"
                value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-10 w-[180px] bg-white/60 border-none rounded-xl text-xs font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
                {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Интизори тасдиқ", value: stats.pending, color: "text-blue-600" },
            { label: "Тасдиқ шуд", value: stats.approved, color: "text-emerald-600" },
            { label: "Рад шуд", value: stats.rejected, color: "text-rose-600" },
            { label: "Ба ислоҳ баргашт", value: stats.revision, color: "text-amber-600" },
          ].map((s) => (
            <div key={s.label} className="premium-card p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">{s.label}</p>
              <p className={cn("text-3xl font-black mt-1", s.color)}>{isLoading ? "—" : s.value}</p>
            </div>
          ))}
        </div>

        {/* Table */}
        <div className="premium-card overflow-hidden">
          <div className="p-5 border-b bg-white/50">
            <h3 className="font-bold text-sm">Рӯйхати силлабусҳо ({filtered.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th>Фан ва омӯзгор</th>
                  <th>Кафедра</th>
                  <th>Семестр</th>
                  <th>Ҳолат</th>
                  <th>Санаи ирсол</th>
                  <th className="text-right">Амалҳо</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}><td colSpan={6}><Skeleton className="h-12 w-full" /></td></tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={6} className="py-20 text-center text-muted-foreground italic">Силлабус ёфт нашуд</td></tr>
                ) : (
                  filtered.map((s: any) => (
                    <tr key={s.id} className="group hover:bg-slate-50/50 transition-colors">
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary/5 flex items-center justify-center shrink-0">
                            <FileText className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-bold text-sm group-hover:text-primary transition-colors">
                              {s.subject?.name_tg ?? "—"}
                            </p>
                            <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <User className="h-2.5 w-2.5" />
                              {s.teacher ? `${s.teacher.last_name} ${s.teacher.first_name}` : "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="text-xs text-muted-foreground">{s.department?.name_tg ?? "—"}</td>
                      <td>
                        <SmartBadge variant={s.semester?.type === "autumn" ? "info" : "warn"} className="text-[9px]">
                          {s.semester?.type === "autumn" ? "Тирамоҳ" : s.semester?.type === "spring" ? "Баҳор" : "—"}
                        </SmartBadge>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{s.semester?.academic_year?.name ?? ""}</p>
                      </td>
                      <td>
                        <SmartBadge variant={STATUS_VARIANT[s.status] ?? "neutral"} className="text-[9px]">
                          {STATUS_LABELS[s.status] ?? s.status}
                        </SmartBadge>
                      </td>
                      <td className="text-xs text-muted-foreground tabular-nums">
                        {s.created_at ? format(new Date(s.created_at), "dd.MM.yyyy") : "—"}
                      </td>
                      <td className="text-right">
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => { setViewing(s); setNotes(s.review_notes ?? ""); }}
                          className="h-8 gap-1.5 text-xs rounded-lg hover:bg-primary/10 hover:text-primary"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Бинед
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* ── Review Dialog ──────────────────────────────────── */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-2xl premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20">
                <ScrollText className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-black tracking-tight">Баррасии силлабус</DialogTitle>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">Шӯрои олимон</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setViewing(null)} className="rounded-full h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>

          {viewing && (
            <div className="p-6 space-y-5 max-h-[60vh] overflow-y-auto">
              {/* Subject info */}
              <div className="p-4 bg-slate-50 rounded-2xl space-y-3">
                <div className="flex items-center gap-3">
                  <BookOpen className="h-4 w-4 text-primary" />
                  <div>
                    <p className="font-black text-sm">{viewing.subject?.name_tg ?? "—"}</p>
                    {viewing.subject?.code && (
                      <span className="font-mono text-[10px] text-slate-500">{viewing.subject.code}</span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Омӯзгор: </span>
                    <span className="font-bold">
                      {viewing.teacher ? `${viewing.teacher.last_name} ${viewing.teacher.first_name}` : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Кафедра: </span>
                    <span className="font-bold">{viewing.department?.name_tg ?? "—"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Ҳолат: </span>
                    <SmartBadge variant={STATUS_VARIANT[viewing.status] ?? "neutral"} className="text-[9px] ml-1">
                      {STATUS_LABELS[viewing.status] ?? viewing.status}
                    </SmartBadge>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Сана: </span>
                    <span className="font-bold tabular-nums">
                      {viewing.created_at ? format(new Date(viewing.created_at), "dd.MM.yyyy") : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Syllabus content preview */}
              {viewing.description && (
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Тавсифи фан</Label>
                  <div className="p-4 bg-white rounded-xl border border-slate-100 text-sm leading-relaxed text-slate-700">
                    {viewing.description}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">
                  Эзоҳи Шӯрои олимон
                </Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-xl bg-white border-slate-200 resize-none"
                  rows={3}
                  placeholder="Эзоҳ барои омӯзгор..."
                />
              </div>
            </div>
          )}

          <div className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-3 justify-between">
            <Button variant="outline" onClick={() => setViewing(null)} className="h-11 px-5 rounded-xl font-black text-xs">
              Бекор
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => doAction("revision")}
                disabled={processing}
                className="h-11 px-5 rounded-xl font-black text-xs border-amber-200 text-amber-700 hover:bg-amber-50 gap-2"
              >
                <RotateCcw className="h-4 w-4" />
                Ба ислоҳ
              </Button>
              <Button
                variant="outline"
                onClick={() => doAction("rejected")}
                disabled={processing}
                className="h-11 px-5 rounded-xl font-black text-xs border-rose-200 text-rose-700 hover:bg-rose-50 gap-2"
              >
                {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                Рад кун
              </Button>
              <Button
                onClick={() => doAction("approved")}
                disabled={processing}
                className="h-11 px-6 rounded-xl premium-shadow font-black text-xs gap-2 bg-emerald-600 hover:bg-emerald-700"
              >
                {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                Тасдиқ кун
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
