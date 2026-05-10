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
import {
  FileCheck, Clock, CheckCircle, ListOrdered, Search,
  ChevronLeft, ChevronRight, BedDouble, Phone, Users,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type AppStatus = "submitted" | "under_review" | "approved" | "rejected" | "waitlisted" | "allocated";

const STATUS_LABEL: Record<AppStatus, string> = {
  submitted:    "Пешниҳодшуда",
  under_review: "Дар баррасӣ",
  approved:     "Тасдиқшуда",
  rejected:     "Радшуда",
  waitlisted:   "Дар навбат",
  allocated:    "Тақсимшуда",
};

const STATUS_DOT: Record<AppStatus, string> = {
  submitted:    "bg-blue-400",
  under_review: "bg-amber-400",
  approved:     "bg-emerald-400",
  rejected:     "bg-rose-400",
  waitlisted:   "bg-violet-400",
  allocated:    "bg-emerald-400",
};

const STATUS_PILL: Record<AppStatus, string> = {
  submitted:    "bg-blue-50 text-blue-700",
  under_review: "bg-amber-50 text-amber-700",
  approved:     "bg-emerald-50 text-emerald-700",
  rejected:     "bg-rose-50 text-rose-700",
  waitlisted:   "bg-violet-50 text-violet-700",
  allocated:    "bg-emerald-50 text-emerald-700",
};

const FILTER_TABS = [
  { value: "all",          label: "Ҳама" },
  { value: "submitted",    label: "Пешниҳодшуда" },
  { value: "under_review", label: "Дар баррасӣ" },
  { value: "waitlisted",   label: "Дар навбат" },
  { value: "approved",     label: "Тасдиқшуда" },
  { value: "rejected",     label: "Радшуда" },
  { value: "allocated",    label: "Тақсимшуда" },
];

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
      <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0", color)}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-800 leading-none">{value}</p>
        <p className="text-xs text-gray-400 mt-1 font-medium">{label}</p>
      </div>
    </div>
  );
}

function Avatar({ firstName, lastName }: { firstName?: string; lastName?: string }) {
  const initials = `${lastName?.[0] ?? ""}${firstName?.[0] ?? ""}`.toUpperCase() || "?";
  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
      {initials}
    </div>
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
  const pageSize = 12;

  const { data: applications = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ["dorm-applications", filter],
    queryFn: async () => {
      let q = supabase
        .from("dorm_applications")
        .select(`
          id, reason, status, created_at, review_notes,
          preferred_room_type, desired_start_date, phone,
          student:students!dorm_applications_student_id_fkey(
            student_id_number,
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
        .select("id, bed_number, room:dorm_rooms!dorm_beds_room_id_fkey(room_number, dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name))")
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
    if (!q) return applications;
    return applications.filter((r: any) =>
      `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
      String(r.student?.student_id_number ?? "").toLowerCase().includes(q) ||
      String(r.student?.group?.name ?? "").toLowerCase().includes(q)
    );
  }, [applications, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const stats = {
    total:      applications.length,
    pending:    applications.filter(a => ["submitted", "under_review"].includes(a.status)).length,
    waitlisted: applications.filter(a => a.status === "waitlisted").length,
    approved:   applications.filter(a => ["approved", "allocated"].includes(a.status)).length,
  };

  const pendingActions = (status: string) =>
    ["submitted", "under_review", "waitlisted", "approved"].includes(status);

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6]" />
        <div className="px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#1e3a8a] flex items-center justify-center">
            <FileCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Дархостҳои хобгоҳ</h1>
            <p className="text-xs text-gray-400 mt-0.5">Баррасӣ ва идоракунии дархостҳо</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Ҳамагӣ"    value={stats.total}      icon={FileCheck}   color="bg-[#1e3a8a]" />
        <StatCard label="Интизорӣ"  value={stats.pending}    icon={Clock}       color="bg-amber-500" />
        <StatCard label="Дар навбат" value={stats.waitlisted} icon={ListOrdered} color="bg-violet-500" />
        <StatCard label="Тасдиқшуда" value={stats.approved}  icon={CheckCircle} color="bg-emerald-500" />
      </div>

      {/* Filter tabs + Search */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map(tab => (
            <button
              key={tab.value}
              onClick={() => { setFilter(tab.value); setPage(1); }}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                filter === tab.value
                  ? "bg-[#1e3a8a] text-white shadow-sm"
                  : "bg-white text-gray-500 border border-gray-200 hover:border-gray-300"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            className="pl-9 h-9 bg-white border-gray-200 rounded-xl"
            placeholder="Ном, ID, гурӯҳ..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-[#1e3a8a] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-400 mt-3">Боргузорӣ...</p>
          </div>
        ) : isError ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-rose-500">Хато: {(queryError as any)?.message ?? "Маълумот гирифта нашуд"}</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <FileCheck className="h-12 w-12 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400">Дархост ёфт нашуд</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Донишҷӯ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Сабаб / Иттилоот</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Навъ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Сана</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Ҳолат</th>
                {canManage && (
                  <th className="text-right px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Амал</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pagedRows.map((r: any) => {
                const status = r.status as AppStatus;
                return (
                  <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar firstName={r.student?.profile?.first_name} lastName={r.student?.profile?.last_name} />
                        <div>
                          <p className="text-sm font-semibold text-gray-800">
                            {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                          </p>
                          <p className="text-[11px] text-gray-400 font-mono">{r.student?.student_id_number}</p>
                          {r.student?.group?.name && (
                            <span className="text-[11px] font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full">
                              {r.student.group.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 hidden md:table-cell max-w-[180px]">
                      {r.reason && (
                        <p className="text-xs text-gray-500 line-clamp-2">{r.reason}</p>
                      )}
                      {r.phone && (
                        <div className="flex items-center gap-1 mt-1 text-[11px] text-gray-400">
                          <Phone className="h-3 w-3" />{r.phone}
                        </div>
                      )}
                      {!r.reason && !r.phone && <span className="text-xs text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 hidden sm:table-cell">
                      {r.preferred_room_type ? (
                        <span className={cn(
                          "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full",
                          r.preferred_room_type === 2 ? "bg-blue-50 text-blue-700" : "bg-violet-50 text-violet-700"
                        )}>
                          <Users className="h-3 w-3" />{r.preferred_room_type}-нафара
                        </span>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 hidden md:table-cell">
                      <div>
                        <p className="text-xs text-gray-500">
                          {r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}
                        </p>
                        {r.desired_start_date && (
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            Воридшавӣ: {r.desired_start_date}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn(
                        "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full",
                        STATUS_PILL[status] ?? "bg-gray-50 text-gray-600"
                      )}>
                        <span className={cn("w-1.5 h-1.5 rounded-full", STATUS_DOT[status] ?? "bg-gray-400")} />
                        {STATUS_LABEL[status] ?? status}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right">
                        {pendingActions(r.status) ? (
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {r.status !== "allocated" && (
                              <Button
                                size="sm"
                                className="h-7 px-3 text-xs rounded-lg bg-[#1e3a8a] hover:bg-[#1e3a8a]/90"
                                disabled={allocate.isPending}
                                onClick={() => {
                                  setAllocDialog(r);
                                  setSelectedBed("");
                                  setAllocNotes("");
                                }}
                              >
                                <BedDouble className="h-3 w-3 mr-1" />Таъин
                              </Button>
                            )}
                            {["submitted", "under_review", "waitlisted"].includes(r.status) && r.status !== "waitlisted" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-3 text-xs rounded-lg text-violet-600 border-violet-100 hover:bg-violet-50"
                                disabled={updateStatus.isPending}
                                onClick={() => {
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
                                className="h-7 px-3 text-xs rounded-lg text-rose-500 border-rose-100 hover:bg-rose-50"
                                disabled={updateStatus.isPending}
                                onClick={() => {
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
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-400">{filtered.length} дархост · Саҳифа {page} / {totalPages}</p>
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
            <DialogTitle className="text-base font-bold text-gray-800">
              {targetStatus === "rejected" ? "Рад кардани дархост" : "Гузоштан ба навбат"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className={cn(
              "p-3 rounded-xl text-sm border",
              targetStatus === "rejected" ? "bg-rose-50 border-rose-100" : "bg-violet-50 border-violet-100"
            )}>
              <p className="font-semibold text-gray-800">
                {reviewRow?.student?.profile?.last_name} {reviewRow?.student?.profile?.first_name}
              </p>
              <p className="text-[11px] text-gray-500 font-mono mt-0.5">{reviewRow?.student?.student_id_number}</p>
              {reviewRow?.reason && (
                <p className="text-xs text-gray-500 mt-1 italic">"{reviewRow.reason}"</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Изоҳи қарор (ихтиёрӣ)</Label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Сабаб ё шарҳи иловагӣ..."
                rows={3}
                className="rounded-xl border-gray-200 resize-none text-sm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setReviewRow(null)}>Бекор</Button>
            <Button
              className={cn(
                "rounded-xl",
                targetStatus === "rejected"
                  ? "bg-rose-500 hover:bg-rose-600 text-white"
                  : "bg-violet-600 hover:bg-violet-700 text-white"
              )}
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
            <DialogTitle className="text-base font-bold text-gray-800">Таъин кардан ба хобгоҳ</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-sm">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {`${allocDialog?.student?.profile?.last_name?.[0] ?? ""}${allocDialog?.student?.profile?.first_name?.[0] ?? ""}`.toUpperCase() || "?"}
                </div>
                <div>
                  <p className="font-semibold text-gray-800">
                    {allocDialog?.student?.profile?.last_name} {allocDialog?.student?.profile?.first_name}
                  </p>
                  <p className="text-[11px] text-gray-500 font-mono">{allocDialog?.student?.student_id_number}</p>
                  {allocDialog?.student?.group?.name && (
                    <p className="text-[11px] text-gray-500">{allocDialog.student.group.name}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Ҷойи холӣ *</Label>
              <Select value={selectedBed} onValueChange={setSelectedBed}>
                <SelectTrigger className="rounded-xl border-gray-200 h-9">
                  <SelectValue placeholder="Ҷойи холӣ интихоб кунед..." />
                </SelectTrigger>
                <SelectContent>
                  {freeBeds.length === 0 ? (
                    <div className="p-3 text-xs text-gray-400 text-center">Ҷойи холӣ нест</div>
                  ) : (
                    freeBeds.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.room?.dormitory?.name} — Ҳ.{b.room?.room_number}, Ҷ.{b.bed_number}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Изоҳ (ихтиёрӣ)</Label>
              <Textarea
                value={allocNotes}
                onChange={(e) => setAllocNotes(e.target.value)}
                rows={2}
                placeholder="Шарҳи иловагӣ..."
                className="rounded-xl border-gray-200 resize-none text-sm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => { setAllocDialog(null); setSelectedBed(""); setAllocNotes(""); }}>
              Бекор
            </Button>
            <Button
              className="rounded-xl bg-[#1e3a8a] hover:bg-[#1e3a8a]/90"
              disabled={!selectedBed || allocate.isPending || freeBeds.length === 0}
              onClick={() => allocate.mutate({ appId: allocDialog.id, bedId: selectedBed })}
            >
              <BedDouble className="h-4 w-4 mr-1.5" />Тасдиқ ва таъин
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
