import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/utils";
import {
  FileCheck, Clock, CheckCircle, ListOrdered, Search,
  ChevronLeft, ChevronRight, BedDouble, Phone, Users,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  PriorityToolbar, ScoreCell, ScoreDetailDialog, useDormScores, type AppScore,
} from "@/components/dormitory/DormPriority";

function ParentInfoRow({ studentId }: { studentId: string }) {
  const { data: parents, isLoading } = useQuery({
    queryKey: ["student-parents", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("parent_students")
        .select(`
          is_primary,
          parent:parent_profiles(
            relation, phone_alt,
            profile:profiles!parent_profiles_user_id_fkey(first_name, last_name, phone)
          )
        `)
        .eq("student_id", studentId);
      if (error) return [];
      return data as any[];
    },
    enabled: !!studentId,
  });

  if (isLoading) return <div className="text-[11px] text-muted-foreground animate-pulse mt-2">Боргузории маълумоти волидайн...</div>;
  if (!parents || parents.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5 mt-3 pt-3 border-t border-dashed">
      <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Волидайн / Сарпараст</p>
      {parents.map((p, i) => {
        const profile = p.parent?.profile;
        const name = profile ? `${profile.last_name || ""} ${profile.first_name || ""}`.trim() : "Номаълум";
        return (
          <div key={i} className="flex justify-between items-center bg-muted/30 p-2 rounded-lg border">
            <div>
              <span className="text-[12px] font-semibold text-foreground">
                {name} <span className="text-[10.5px] font-normal text-muted-foreground">({p.parent?.relation || "Сарпараст"})</span>
              </span>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground">
              {profile?.phone || p.parent?.phone_alt || "Телефон нест"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

type AppStatus = "submitted" | "under_review" | "approved" | "rejected" | "waitlisted" | "allocated";

const STATUS_STYLE: Record<AppStatus, { label: string; bg: string; color: string }> = {
  submitted:    { label: "Пешниҳодшуда", bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  under_review: { label: "Дар баррасӣ",  bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)" },
  approved:     { label: "Тасдиқшуда",   bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  rejected:     { label: "Радшуда",      bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)" },
  waitlisted:   { label: "Дар навбат",   bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" },
  allocated:    { label: "Тақсимшуда",   bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
};

const FILTER_TABS: { value: string; label: string }[] = [
  { value: "all",          label: "Ҳама" },
  { value: "submitted",    label: "Пешниҳодшуда" },
  { value: "under_review", label: "Дар баррасӣ" },
  { value: "waitlisted",   label: "Дар навбат" },
  { value: "approved",     label: "Тасдиқшуда" },
  { value: "rejected",     label: "Радшуда" },
  { value: "allocated",    label: "Тақсимшуда" },
];

function StudentAvatar({ firstName, lastName }: { firstName?: string | null; lastName?: string | null }) {
  return (
    <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
      <AvatarFallback className="rounded-xl text-[12px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
        {initials(lastName ?? null, firstName ?? null)}
      </AvatarFallback>
    </Avatar>
  );
}

export default function DormitoryApplicationsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const qc = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reviewRow, setReviewRow] = useState<any | null>(null);
  const [targetStatus, setTargetStatus] = useState<AppStatus>("under_review");
  const [reviewNotes, setReviewNotes] = useState("");
  const [allocDialog, setAllocDialog] = useState<any | null>(null);
  const [selectedBed, setSelectedBed] = useState("");
  const [allocNotes, setAllocNotes] = useState("");
  const [scoreRow, setScoreRow] = useState<any | null>(null);
  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const pageSize = 12;
  const { data: scores = {} } = useDormScores();

  const { data: applications = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ["dorm-applications", filter],
    queryFn: async () => {
      let q = supabase
        .from("dorm_applications")
        .select(`
          id, reason, status, created_at, review_notes,
          preferred_room_type, desired_start_date, phone,
          student:students!dorm_applications_student_id_fkey(
            student_id_number, gender, course, address,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name)
          )
        `)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (filter !== "all") q = q.eq("status", filter as any);
      const { data, error } = await q;
      if (error) throw error;
      return data as any[];
    },
  });

  const { data: freeBeds = [] } = useQuery({
    queryKey: ["dorm-free-beds"],
    enabled: !!allocDialog,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_beds")
        .select("id, bed_number, room:dorm_rooms!dorm_beds_room_id_fkey(room_number, gender, dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name))")
        .eq("status", "free");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: AppStatus; notes?: string }) => {
      const { error } = await supabase.rpc("dorm_review_application" as any, {
        p_application_id: id,
        p_new_status: status,
        p_review_notes: notes ?? null,
      } as any);
      if (error) throw error;
      // Human decision is always recorded next to the engine recommendation (audit trail)
      await supabase.rpc("dorm_record_review_decision" as any, {
        p_application_id: id,
        p_human_decision: status,
        p_notes: notes ?? null,
      } as any);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-applications"] });
      toast.success("Ҳолати дархост навсозӣ шуд");
      setReviewRow(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const allocate = useMutation({
    mutationFn: async ({ appId, bedId }: { appId: string; bedId: string }) => {
      const { error } = await supabase.rpc("dorm_allocate_from_waitlist" as any, {
        p_application_id: appId,
        p_bed_id: bedId,
        p_review_notes: allocNotes || null,
      } as any);
      if (error) throw error;
      await supabase.rpc("dorm_record_review_decision" as any, {
        p_application_id: appId,
        p_human_decision: "allocated",
        p_notes: allocNotes || null,
      } as any);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-applications"] });
      qc.invalidateQueries({ queryKey: ["dorm-free-beds"] });
      qc.invalidateQueries({ queryKey: ["dorm-rooms"] });
      qc.invalidateQueries({ queryKey: ["dorm-residents"] });
      setAllocDialog(null);
      setSelectedBed("");
      setAllocNotes("");
      toast.success("Донишҷӯ ба хобгоҳ таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = !q
      ? applications
      : applications.filter((r: any) =>
          `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
          String(r.student?.student_id_number ?? "").toLowerCase().includes(q) ||
          String(r.student?.group?.name ?? "").toLowerCase().includes(q)
        );
    // Ranked by priority score when the engine has scored them; otherwise keeps date order
    const s = scores as Record<string, AppScore>;
    return [...base].sort((a: any, b: any) => (s[b.id]?.total_score ?? -1) - (s[a.id]?.total_score ?? -1));
  }, [applications, search, scores]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const stats = {
    total:      applications.length,
    pending:    applications.filter(a => ["submitted", "under_review"].includes(a.status)).length,
    waitlisted: applications.filter(a => a.status === "waitlisted").length,
    approved:   applications.filter(a => ["approved", "allocated"].includes(a.status)).length,
  };

  const statTiles = [
    { label: "Ҳамагӣ",     value: stats.total,      icon: FileCheck,   color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Интизорӣ",   value: stats.pending,    icon: Clock,       color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
    { label: "Дар навбат", value: stats.waitlisted, icon: ListOrdered, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Тасдиқшуда", value: stats.approved,   icon: CheckCircle, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  ];

  const pendingActions = (status: string) =>
    ["submitted", "under_review", "waitlisted", "approved"].includes(status);

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Дархостҳои хобгоҳ</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Баррасӣ ва идоракунии дархостҳои хобгоҳ</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {statTiles.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* AI priority engine */}
      <PriorityToolbar canManage={canManage} />

      {/* Filter tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl" style={{ background: "hsl(var(--muted))" }}>
          {FILTER_TABS.map(tab => (
            <button
              key={tab.value}
              type="button"
              onClick={() => { setFilter(tab.value); setPage(1); }}
              className="px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors"
              style={filter === tab.value
                ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 2px hsl(var(--foreground) / 0.06)" }
                : { color: "hsl(var(--muted-foreground))" }}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input
            className="pl-9 h-9 rounded-xl"
            placeholder="Ном, ID, гурӯҳ..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
          </div>
        ) : isError ? (
          <div className="p-12 text-center">
            <p className="text-[13px] font-semibold" style={{ color: "hsl(0 72% 44%)" }}>Хато: {(queryError as any)?.message ?? "Маълумот гирифта нашуд"}</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <FileCheck className="h-10 w-10" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дархост ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
                  <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest hidden md:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Сабаб / Иттилоот</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest hidden sm:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Навъ</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest hidden md:table-cell" style={{ color: "hsl(var(--muted-foreground))" }}>Сана</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Афзалият</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                  {canManage && (
                    <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-widest text-right" style={{ color: "hsl(var(--muted-foreground))" }}>Амал</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {pagedRows.map((r: any) => {
                  const status = r.status as AppStatus;
                  const st = STATUS_STYLE[status] ?? { label: status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
                  return (
                    <tr key={r.id} className="cursor-pointer transition-colors" style={{ borderBottom: "1px solid hsl(var(--border))" }}
                      onClick={() => setSelectedApp(r)}
                      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <StudentAvatar firstName={r.student?.profile?.first_name} lastName={r.student?.profile?.last_name} />
                          <div>
                            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                              {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                            </p>
                            <p className="text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{r.student?.student_id_number}</p>
                            {r.student?.group?.name && (
                              <span className="inline-block text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full mt-0.5" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                                {r.student.group.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 hidden md:table-cell max-w-[180px]">
                        {r.reason && (
                          <p className="text-[12px] line-clamp-2" style={{ color: "hsl(var(--muted-foreground))" }}>{r.reason}</p>
                        )}
                        {r.phone && (
                          <div className="flex items-center gap-1 mt-1 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                            <Phone className="h-3 w-3" />{r.phone}
                          </div>
                        )}
                        {!r.reason && !r.phone && <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>—</span>}
                      </td>
                      <td className="px-4 py-3.5 hidden sm:table-cell">
                        {r.preferred_room_type ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
                            style={r.preferred_room_type === 2
                              ? { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }
                              : { background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                            <Users className="h-3 w-3" />{r.preferred_room_type}-нафара
                          </span>
                        ) : (
                          <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 hidden md:table-cell">
                        <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                        </p>
                        {r.desired_start_date && (
                          <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                            Воридшавӣ: {r.desired_start_date}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <ScoreCell score={(scores as Record<string, AppScore>)[r.id]} onOpen={() => setScoreRow(r)} />
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: st.bg, color: st.color }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.color }} />
                          {st.label}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-5 py-3.5 text-right">
                          {pendingActions(r.status) ? (
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {r.status !== "allocated" && (
                                <Button
                                  size="sm"
                                  className="h-7 px-3 text-[11px] rounded-lg"
                                  disabled={allocate.isPending}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAllocDialog(r);
                                    setSelectedBed("");
                                    setAllocNotes("");
                                  }}
                                >
                                  <BedDouble className="h-3 w-3 mr-1" />Таъин
                                </Button>
                              )}
                              {["submitted", "under_review"].includes(r.status) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-3 text-[11px] rounded-lg"
                                  style={{ color: "hsl(258 76% 50%)", borderColor: "hsl(258 83% 58% / 0.3)" }}
                                  disabled={updateStatus.isPending}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReviewRow(r);
                                    setTargetStatus("waitlisted");
                                    setReviewNotes("");
                                  }}
                                >
                                  Навбат
                                </Button>
                              )}
                              {["submitted", "under_review", "waitlisted"].includes(r.status) && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-3 text-[11px] rounded-lg"
                                  style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
                                  disabled={updateStatus.isPending}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReviewRow(r);
                                    setTargetStatus("rejected");
                                    setReviewNotes("");
                                  }}
                                >
                                  Рад
                                </Button>
                              )}
                            </div>
                          ) : null}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} дархост · Саҳифа {page} / {totalPages}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Review status dialog */}
      <Dialog open={!!reviewRow} onOpenChange={() => setReviewRow(null)}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {targetStatus === "rejected" ? "Рад кардани дархост" : "Гузоштан ба навбат"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="p-3 rounded-xl text-[13px]"
              style={targetStatus === "rejected"
                ? { background: "hsl(0 78% 52% / 0.08)", border: "1px solid hsl(0 78% 52% / 0.2)" }
                : { background: "hsl(258 83% 58% / 0.08)", border: "1px solid hsl(258 83% 58% / 0.2)" }}>
              <p className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                {reviewRow?.student?.profile?.last_name} {reviewRow?.student?.profile?.first_name}
              </p>
              <p className="text-[11px] font-mono mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{reviewRow?.student?.student_id_number}</p>
              {reviewRow?.reason && (
                <p className="text-[12px] mt-1 italic" style={{ color: "hsl(var(--muted-foreground))" }}>"{reviewRow.reason}"</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Изоҳи қарор (ихтиёрӣ)</Label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Сабаб ё шарҳи иловагӣ..."
                rows={3}
                className="rounded-xl resize-none text-[13px]"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setReviewRow(null)}>Бекор</Button>
            <Button
              className="rounded-xl text-white"
              style={{ background: targetStatus === "rejected" ? "hsl(0 72% 44%)" : "hsl(258 76% 50%)" }}
              onClick={() => updateStatus.mutate({ id: reviewRow.id, status: targetStatus, notes: reviewNotes })}
              disabled={updateStatus.isPending}
            >
              {targetStatus === "rejected" ? "Рад кун" : "Ба навбат гузор"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Allocate bed dialog */}
      <Dialog open={!!allocDialog} onOpenChange={() => { setAllocDialog(null); setSelectedBed(""); setAllocNotes(""); }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таъин кардан ба хобгоҳ</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="p-3 rounded-xl text-[13px]" style={{ background: "hsl(217 91% 60% / 0.08)", border: "1px solid hsl(217 91% 60% / 0.2)" }}>
              <div className="flex items-center gap-3">
                <StudentAvatar firstName={allocDialog?.student?.profile?.first_name} lastName={allocDialog?.student?.profile?.last_name} />
                <div>
                  <p className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {allocDialog?.student?.profile?.last_name} {allocDialog?.student?.profile?.first_name}
                  </p>
                  <p className="text-[11px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{allocDialog?.student?.student_id_number}</p>
                  {allocDialog?.student?.group?.name && (
                    <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{allocDialog.student.group.name}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷойи холӣ *</Label>
              {(() => {
                const studentGender = allocDialog?.student?.gender as string | null | undefined;
                const genderMatched = studentGender
                  ? freeBeds.filter((b: any) => !b.room?.gender || b.room.gender === "any" || b.room.gender === studentGender)
                  : freeBeds;
                const visibleBeds = genderMatched.length > 0 ? genderMatched : freeBeds;
                const noMatchFallback = studentGender && genderMatched.length === 0 && freeBeds.length > 0;
                return (
                  <>
                    {noMatchFallback && (
                      <p className="text-[11px] font-semibold px-1" style={{ color: "hsl(38 84% 38%)" }}>
                        Ҷои холии мувофиқ ба ҷинс ({studentGender === "male" ? "мардона" : "занона"}) нест — ҳамаи ҷойҳо нишон дода мешаванд.
                      </p>
                    )}
                    <Select value={selectedBed} onValueChange={setSelectedBed}>
                      <SelectTrigger className="rounded-xl h-9">
                        <SelectValue placeholder="Ҷойи холӣ интихоб кунед..." />
                      </SelectTrigger>
                      <SelectContent>
                        {visibleBeds.length === 0 ? (
                          <div className="p-3 text-[12px] text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷойи холӣ нест</div>
                        ) : (
                          visibleBeds.map((b: any) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.room?.dormitory?.name} — Ҳ.{b.room?.room_number}, Ҷ.{b.bed_number}
                              {b.room?.gender && b.room.gender !== "any" ? ` (${b.room.gender === "male" ? "мардона" : "занона"})` : ""}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </>
                );
              })()}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Изоҳ (ихтиёрӣ)</Label>
              <Textarea
                value={allocNotes}
                onChange={(e) => setAllocNotes(e.target.value)}
                rows={2}
                placeholder="Шарҳи иловагӣ..."
                className="rounded-xl resize-none text-[13px]"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => { setAllocDialog(null); setSelectedBed(""); setAllocNotes(""); }}>
              Бекор
            </Button>
            <Button
              className="rounded-xl"
              disabled={!selectedBed || allocate.isPending || freeBeds.length === 0}
              onClick={() => allocate.mutate({ appId: allocDialog.id, bedId: selectedBed })}
            >
              <BedDouble className="h-4 w-4 mr-1.5" />Тасдиқ ва таъин
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ScoreDetailDialog
        score={scoreRow ? ((scores as Record<string, AppScore>)[scoreRow.id] ?? null) : null}
        studentName={`${scoreRow?.student?.profile?.last_name ?? ""} ${scoreRow?.student?.profile?.first_name ?? ""}`.trim()}
        onClose={() => setScoreRow(null)}
      />

      {/* ── Sliding Sheet for Application Details ── */}
      <Sheet open={!!selectedApp} onOpenChange={(o) => !o && setSelectedApp(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader className="mb-6">
            <SheetTitle>Тафсилоти дархост</SheetTitle>
            <SheetDescription>
              Маълумоти пурраи дархости хобгоҳ аз ҷониби донишҷӯ
            </SheetDescription>
          </SheetHeader>
          
          {selectedApp && (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 p-4 rounded-2xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-lg font-bold shrink-0">
                    {initials(selectedApp.student?.profile?.last_name, selectedApp.student?.profile?.first_name)}
                  </div>
                  <div>
                    <h3 className="font-bold text-[16px] leading-tight text-foreground">
                      {selectedApp.student?.profile?.last_name} {selectedApp.student?.profile?.first_name}
                    </h3>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 mt-1">
                      <p className="text-[12px] font-mono text-muted-foreground">{selectedApp.student?.student_id_number || selectedApp.student_id?.slice(0, 8)}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedApp.student?.group?.name && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">{selectedApp.student.group.name}</Badge>
                        )}
                        {selectedApp.student?.course && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">Курси {selectedApp.student.course}</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-3 border-t border-dashed" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="flex items-start gap-2 text-[12.5px]">
                    <span className="font-semibold text-muted-foreground mt-0.5">Суроға:</span>
                    <span className="text-foreground font-medium leading-tight">{selectedApp.student?.address || "Нишон дода нашудааст"}</span>
                  </div>
                  {selectedApp.student?.id && <ParentInfoRow studentId={selectedApp.student.id} />}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Ҳолати дархост</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: STATUS_STYLE[selectedApp.status as AppStatus]?.bg, color: STATUS_STYLE[selectedApp.status as AppStatus]?.color }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_STYLE[selectedApp.status as AppStatus]?.color }} />
                    {STATUS_STYLE[selectedApp.status as AppStatus]?.label}
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Санаи пешниҳод</span>
                  <span className="text-[13px] font-bold text-foreground">{selectedApp.created_at ? new Date(selectedApp.created_at).toLocaleDateString("tg-TJ") : "—"}</span>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Навъи ҳуҷра</span>
                  <span className="text-[13px] font-bold text-foreground">
                    {selectedApp.preferred_room_type ? `${selectedApp.preferred_room_type}-нафара` : "Номуайян"}
                  </span>
                </div>
                
                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Санаи воридшавӣ (пешниҳодӣ)</span>
                  <span className="text-[13px] font-bold text-foreground">{selectedApp.desired_start_date || "—"}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl border">
                  <span className="text-[12.5px] font-semibold text-muted-foreground">Телефон</span>
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-foreground">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    {selectedApp.phone || "—"}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-[13px] font-bold text-foreground px-1">Сабаби дархост</h4>
                <div className="p-4 rounded-xl border text-[13.5px] text-muted-foreground leading-relaxed italic bg-muted/30">
                  {selectedApp.reason ? `"${selectedApp.reason}"` : "Сабаб нишон дода нашудааст."}
                </div>
              </div>

              {canManage && ["submitted", "under_review", "waitlisted"].includes(selectedApp.status) && (
                <div className="pt-4 flex flex-col gap-2">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1 h-10 rounded-xl"
                      style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
                      disabled={updateStatus.isPending}
                      onClick={() => {
                        setReviewRow(selectedApp);
                        setTargetStatus("rejected");
                        setReviewNotes("");
                        setSelectedApp(null);
                      }}
                    >
                      Рад кардан
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1 h-10 rounded-xl"
                      style={{ color: "hsl(258 76% 50%)", borderColor: "hsl(258 83% 58% / 0.3)" }}
                      disabled={updateStatus.isPending}
                      onClick={() => {
                        setReviewRow(selectedApp);
                        setTargetStatus("waitlisted");
                        setReviewNotes("");
                        setSelectedApp(null);
                      }}
                    >
                      Ба навбат мондан
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
