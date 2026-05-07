import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge } from "@/components/smart";
import {
  CalendarDays, CheckCircle2, XCircle, AlertTriangle, Eye,
  Search, Sparkles, Loader2, X, Filter, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
const DAY_NAMES: Record<string, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};
const KIND_LABEL: Record<string, string> = {
  lecture: "Маъруза", seminar: "Семинар", lab: "Лаборатория", consultation: "Консул.",
};

export default function AcademicCouncilSchedulePage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [facFilter, setFacFilter] = useState("all");
  const [viewing, setViewing] = useState<any | null>(null);
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });
  const semesterId = (semesters[0] as any)?.id;

  const { data: faculties = [] } = useQuery({
    queryKey: ["ac-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg");
      return data ?? [];
    },
  });

  // Load schedule approvals if they exist, else load lesson stats per faculty
  const { data: scheduleApprovals = [], isLoading: appLoading, refetch } = useQuery({
    queryKey: ["ac-schedule-approvals"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("schedule_approvals")
        .select("*, faculty:faculties(name_tg), submitted_by:profiles!schedule_approvals_submitted_by_fkey(first_name, last_name)")
        .order("created_at", { ascending: false });
      if (error) {
        // table may not exist yet — return empty
        return [];
      }
      return data ?? [];
    },
  });

  // Also load a summary of lessons per faculty for overview
  const { data: groups = [] } = useQuery({
    queryKey: ["ac-all-groups"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, faculty_id, course").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: lessons = [], isLoading: lessonsLoading } = useQuery({
    queryKey: ["ac-schedule-lessons", semesterId],
    enabled: !!semesterId,
    queryFn: async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select("id, weekday, lesson_kind, group_id, teacher_id, subject_id")
        .eq("semester_id", semesterId);
      return data ?? [];
    },
  });

  const facultyLessonCounts = useMemo(() => {
    const groupToFaculty = new Map((groups as any[]).map((g) => [g.id, g.faculty_id]));
    const counts: Record<string, number> = {};
    for (const l of lessons as any[]) {
      const fid = groupToFaculty.get(l.group_id);
      if (fid) counts[fid] = (counts[fid] ?? 0) + 1;
    }
    return counts;
  }, [lessons, groups]);

  const filteredFaculties = (faculties as any[]).filter((f) =>
    f.name_tg.toLowerCase().includes(search.toLowerCase()) &&
    (facFilter === "all" || f.id === facFilter)
  );

  const doAction = async (action: "approved" | "rejected") => {
    if (!viewing) return;
    setProcessing(true);
    try {
      const { error } = await (supabase as any).from("schedule_approvals")
        .update({ status: action, review_notes: notes || null })
        .eq("id", viewing.id);
      if (error) throw error;
      toast.success(action === "approved" ? "Ҷадвал тасдиқ шуд" : "Ҷадвал рад шуд");
      setViewing(null);
      setNotes("");
      refetch();
    } catch (e: any) { toast.error(e.message); }
    finally { setProcessing(false); }
  };

  const isLoading = lessonsLoading;

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">

        <div className="premium-header">
          <div>
            <div className="premium-eyebrow"><CalendarDays className="h-3 w-3 mr-1" />Назорати ҷадвал</div>
            <h1 className="premium-h1">Ҷадвали дарсӣ — Шӯрои олимон</h1>
            <p className="premium-subtitle">Тасдиқ ва назорати ҷадвалҳои дарсии тамоми факултетҳо.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Ҷустуҷӯи факултет..." className="h-10 pl-10 w-[200px] bg-white/60 border-none"
                value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="h-10 gap-2 text-xs font-bold rounded-xl">
              <RefreshCw className="h-3.5 w-3.5" />
              Янгилаш
            </Button>
          </div>
        </div>

        {/* Pending approvals section */}
        {scheduleApprovals.length > 0 && (
          <div className="space-y-4">
            <h3 className="font-black text-sm uppercase tracking-widest text-amber-700 flex items-center gap-2 px-2">
              <AlertTriangle className="h-4 w-4" />
              Интизори тасдиқ ({(scheduleApprovals as any[]).filter((a) => a.status === "pending").length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(scheduleApprovals as any[]).filter((a) => a.status === "pending").map((a) => (
                <div key={a.id} className="premium-card p-5 border-amber-100 group hover:border-amber-200 transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="font-black text-sm">{a.faculty?.name_tg ?? "—"}</h4>
                      <p className="text-[10px] text-muted-foreground">
                        {a.submitted_by ? `${a.submitted_by.last_name} ${a.submitted_by.first_name}` : "—"} ·{" "}
                        {a.created_at ? format(new Date(a.created_at), "dd.MM.yyyy") : "—"}
                      </p>
                    </div>
                    <SmartBadge variant="warn" className="text-[9px]">Интизор</SmartBadge>
                  </div>
                  <div className="flex items-center gap-2 mt-4">
                    <Button
                      size="sm"
                      onClick={() => { setViewing(a); setNotes(""); }}
                      className="flex-1 h-9 text-xs font-bold rounded-xl gap-1"
                      variant="outline"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Бинед
                    </Button>
                    <Button
                      size="sm"
                      onClick={async () => {
                        setViewing(a);
                        setNotes("");
                      }}
                      className="h-9 w-9 p-0 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Faculty overview table */}
        <div className="premium-card overflow-hidden">
          <div className="p-5 border-b bg-white/50 flex items-center justify-between">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              Ҷадвали факултетҳо ({filteredFaculties.length})
            </h3>
            <SmartBadge variant="info" className="text-[9px]">Семестри ҷорӣ</SmartBadge>
          </div>

          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th>Факултет</th>
                  <th className="text-center">Ҷамъи дарс</th>
                  <th className="text-center">Гурӯҳҳо</th>
                  <th>Ҳолат</th>
                  <th className="text-right">Амал</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}><td colSpan={5}><Skeleton className="h-10 w-full" /></td></tr>
                  ))
                ) : filteredFaculties.length === 0 ? (
                  <tr><td colSpan={5} className="py-20 text-center text-muted-foreground italic">Факултет ёфт нашуд</td></tr>
                ) : (
                  filteredFaculties.map((f: any) => {
                    const lessonCount = facultyLessonCounts[f.id] ?? 0;
                    const groupCount = (groups as any[]).filter((g) => g.faculty_id === f.id).length;
                    const approval = (scheduleApprovals as any[]).find((a) => a.faculty_id === f.id);
                    return (
                      <tr key={f.id} className="group hover:bg-slate-50/50 transition-colors">
                        <td>
                          <p className="font-bold text-sm group-hover:text-primary transition-colors">{f.name_tg}</p>
                        </td>
                        <td className="text-center">
                          <span className="font-black text-primary">{lessonCount}</span>
                        </td>
                        <td className="text-center">
                          <span className="font-medium text-sm">{groupCount}</span>
                        </td>
                        <td>
                          {lessonCount > 0 ? (
                            <SmartBadge variant={approval?.status === "approved" ? "success" : "info"} className="text-[9px]">
                              {approval?.status === "approved" ? "Тасдиқ шуд" : "Тарҳрезишуда"}
                            </SmartBadge>
                          ) : (
                            <SmartBadge variant="neutral" className="text-[9px]">Бор нашуда</SmartBadge>
                          )}
                        </td>
                        <td className="text-right">
                          {lessonCount > 0 && (
                            <Button
                              variant="ghost" size="sm"
                              className="h-8 gap-1.5 text-xs rounded-lg hover:bg-primary/10 hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => toast.info(`${f.name_tg}: ${lessonCount} дарс ${groupCount} гурӯҳ дар ҷадвал`)}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Тафсилот
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* ── Review Dialog ──────────────────────────────────── */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-lg premium-glass border-white/40 overflow-hidden p-0">
          <div className="p-6 bg-primary/5 border-b border-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-black tracking-tight">Баррасии ҷадвал</DialogTitle>
                <p className="text-[10px] text-muted-foreground font-bold uppercase mt-0.5">{viewing?.faculty?.name_tg}</p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setViewing(null)} className="rounded-full h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>

          {viewing && (
            <div className="p-6 space-y-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Эзоҳи Шӯрои олимон</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-xl bg-white border-slate-200 resize-none"
                  rows={3}
                  placeholder="Эзоҳ барои ҷадвал..."
                />
              </div>
            </div>
          )}

          <div className="p-6 bg-slate-50/50 border-t border-slate-100 flex items-center gap-2 justify-end">
            <Button variant="outline" onClick={() => setViewing(null)} className="h-11 px-5 rounded-xl font-black text-xs">Бекор</Button>
            <Button
              variant="outline"
              onClick={() => doAction("rejected")}
              disabled={processing}
              className="h-11 px-5 rounded-xl font-black text-xs border-rose-200 text-rose-700 hover:bg-rose-50 gap-2"
            >
              <XCircle className="h-4 w-4" />
              Рад кун
            </Button>
            <Button
              onClick={() => doAction("approved")}
              disabled={processing}
              className="h-11 px-6 rounded-xl premium-shadow font-black text-xs gap-2 bg-emerald-600 hover:bg-emerald-700"
            >
              {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Тасдиқ кун
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
