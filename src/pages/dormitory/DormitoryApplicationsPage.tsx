import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileCheck, Clock, CheckCircle, XCircle, ListOrdered } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

type AppStatus = "submitted" | "under_review" | "approved" | "rejected" | "waitlisted" | "allocated";

const STATUS_LABEL: Record<AppStatus, string> = {
  submitted:    "Пешниҳодшуда",
  under_review: "Дар баррасӣ",
  approved:     "Тасдиқшуда",
  rejected:     "Радшуда",
  waitlisted:   "Дар навбат",
  allocated:    "Тақсимшуда",
};

const STATUS_VARIANT: Record<AppStatus, "success" | "warn" | "danger" | "info" | "neutral" | "violet"> = {
  submitted:    "info",
  under_review: "warn",
  approved:     "success",
  rejected:     "danger",
  waitlisted:   "violet",
  allocated:    "success",
};

export default function DormitoryApplicationsPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reviewRow, setReviewRow] = useState<any | null>(null);
  const [targetStatus, setTargetStatus] = useState<AppStatus>("under_review");
  const [reviewNotes, setReviewNotes] = useState("");
  const [allocDialog, setAllocDialog] = useState<any | null>(null);
  const [selectedBed, setSelectedBed] = useState("");
  const pageSize = 10;

  const { data: applications = [], isLoading } = useQuery({
    queryKey: ["dorm-applications", filter],
    queryFn: async () => {
      let q = supabase
        .from("dorm_applications")
        .select(`
          id, reason, status, created_at, review_notes,
          preferred_room_type, desired_start_date, phone,
          student:students!dorm_applications_student_id_fkey(
            id, student_id_number,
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
        .select("id, bed_number, dorm_rooms(room_number, dormitories(name))")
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
    },
    onError: (e: any) => toast.error(e.message),
  });

  const allocate = useMutation({
    mutationFn: async ({ appId, bedId }: { appId: string; bedId: string }) => {
      const { error } = await supabase.rpc("dorm_allocate_from_waitlist" as any, {
        p_application_id: appId,
        p_bed_id: bedId,
        p_review_notes: reviewNotes || null,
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
      setReviewNotes("");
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
    total:     applications.length,
    pending:   applications.filter(a => ["submitted", "under_review"].includes(a.status)).length,
    waitlisted: applications.filter(a => a.status === "waitlisted").length,
    approved:  applications.filter(a => ["approved", "allocated"].includes(a.status)).length,
  };

  const pendingActions = (status: string) =>
    ["submitted", "under_review", "waitlisted", "approved"].includes(status);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Дархостҳои хобгоҳ</h1>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамагӣ"   value={stats.total}     icon={FileCheck}  tone="blue" />
        <SmartStatCard label="Интизорӣ" value={stats.pending}   icon={Clock}      tone="amber" />
        <SmartStatCard label="Навбат"   value={stats.waitlisted} icon={ListOrdered} tone="violet" />
        <SmartStatCard label="Тасдиқ"   value={stats.approved}  icon={CheckCircle} tone="green" />
      </div>

      <SmartCard
        title="Рӯйхати дархостҳо"
        number="01"
        action={
          <select
            className="text-xs border border-border rounded px-2 py-1.5 bg-background shadow-sm focus:ring-1 focus:ring-primary outline-none"
            value={filter}
            onChange={(e) => { setFilter(e.target.value); setPage(1); }}
          >
            <option value="all">Ҳама ҳолатҳо</option>
            <option value="submitted">Пешниҳодшуда</option>
            <option value="under_review">Дар баррасӣ</option>
            <option value="waitlisted">Дар навбат</option>
            <option value="approved">Тасдиқшуда</option>
            <option value="rejected">Радшуда</option>
            <option value="allocated">Тақсимшуда</option>
          </select>
        }
      >
        <div className="mb-3">
          <Input
            className="h-9 max-w-sm"
            placeholder="Ҷустуҷӯи донишҷӯ (ном, ID, гурӯҳ)..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <SmartTable
          rows={pagedRows}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Дархост нест"}
          columns={[
            {
              key: "name",
              header: "Донишҷӯ",
              render: (r) => (
                <div>
                  <div className="font-semibold text-sm">
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </div>
                  <div className="text-[10px] text-muted-foreground font-mono">{r.student?.student_id_number}</div>
                  {r.student?.group?.name && (
                    <div className="text-[10px] text-muted-foreground">{r.student.group.name}</div>
                  )}
                </div>
              ),
            },
            {
              key: "reason",
              header: "Сабаб",
              render: (r) => (
                <div>
                  <span className="text-xs text-muted-foreground line-clamp-2">{r.reason ?? "—"}</span>
                  {r.phone && (
                    <div className="text-[10px] text-muted-foreground mt-0.5">📞 {r.phone}</div>
                  )}
                </div>
              ),
            },
            {
              key: "roomtype",
              header: "Навъи ҳуҷра",
              width: "110px",
              render: (r) =>
                r.preferred_room_type ? (
                  <SmartBadge variant={r.preferred_room_type === 2 ? "info" : "violet"}>
                    {r.preferred_room_type}-нафара
                  </SmartBadge>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                ),
            },
            {
              key: "date",
              header: "Сана",
              width: "110px",
              render: (r) => (
                <div>
                  <div className="text-xs">{r.created_at ? format(new Date(r.created_at), "dd.MM.yyyy") : "—"}</div>
                  {r.desired_start_date && (
                    <div className="text-[10px] text-muted-foreground">Воридшавӣ: {r.desired_start_date}</div>
                  )}
                </div>
              ),
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "120px",
              render: (r) => (
                <SmartBadge variant={STATUS_VARIANT[r.status as AppStatus] ?? "neutral"}>
                  {STATUS_LABEL[r.status as AppStatus] ?? r.status}
                </SmartBadge>
              ),
            },
            {
              key: "action",
              header: "Амал",
              width: "240px",
              render: (r) =>
                canManage && pendingActions(r.status) ? (
                  <div className="flex flex-wrap gap-1.5">
                    {r.status !== "allocated" && (
                      <Button
                        size="sm"
                        className="h-7 px-2 text-[10px] uppercase font-bold"
                        onClick={() => {
                          setAllocDialog(r);
                          setSelectedBed("");
                          setReviewNotes("");
                        }}
                        disabled={allocate.isPending}
                      >
                        Таъин кун
                      </Button>
                    )}
                    {["submitted", "under_review", "waitlisted"].includes(r.status) && (
                      <>
                        {r.status !== "waitlisted" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[10px] uppercase font-bold"
                            onClick={() => {
                              setReviewRow(r);
                              setTargetStatus("waitlisted");
                              setReviewNotes("");
                            }}
                            disabled={updateStatus.isPending}
                          >
                            Навбат
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[10px] uppercase font-bold text-red-500 hover:text-red-600 border-red-100"
                          onClick={() => {
                            setReviewRow(r);
                            setTargetStatus("rejected");
                            setReviewNotes("");
                          }}
                          disabled={updateStatus.isPending}
                        >
                          Рад
                        </Button>
                      </>
                    )}
                  </div>
                ) : null,
            },
          ]}
        />
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Ҷамъ: {filtered.length} дархост · Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </SmartCard>

      {/* ── Review status dialog ──────────────────────────────── */}
      <Dialog open={!!reviewRow} onOpenChange={() => setReviewRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Навсозии ҳолати дархост</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="p-3 rounded-md bg-muted/40 text-sm">
              <p className="font-semibold">
                {reviewRow?.student?.profile?.last_name} {reviewRow?.student?.profile?.first_name}
              </p>
              {reviewRow?.reason && (
                <p className="text-xs text-muted-foreground mt-1 italic">"{reviewRow.reason}"</p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Ҳолати нав:{" "}
              <strong className="text-foreground">{STATUS_LABEL[targetStatus]}</strong>
            </p>
            <div className="space-y-1">
              <Label>Изоҳи қарор (ихтиёрӣ)</Label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Сабаб ё шарҳи иловагӣ..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewRow(null)}>Бекор</Button>
            <Button
              variant={targetStatus === "rejected" ? "destructive" : "default"}
              onClick={() => {
                updateStatus.mutate({ id: reviewRow.id, status: targetStatus, notes: reviewNotes });
                setReviewRow(null);
              }}
              disabled={updateStatus.isPending}
            >
              Сабт
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Allocate bed dialog ───────────────────────────────── */}
      <Dialog open={!!allocDialog} onOpenChange={() => { setAllocDialog(null); setSelectedBed(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Таъин кардан ба хобгоҳ</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 rounded-md bg-muted/40 text-sm">
              <p className="font-semibold">
                {allocDialog?.student?.profile?.last_name} {allocDialog?.student?.profile?.first_name}
              </p>
              <p className="text-xs text-muted-foreground">{allocDialog?.student?.student_id_number}</p>
            </div>
            <div className="space-y-2">
              <Label>Интихоби ҷой *</Label>
              <Select value={selectedBed} onValueChange={setSelectedBed}>
                <SelectTrigger>
                  <SelectValue placeholder="Ҷойи холӣ интихоб кунед..." />
                </SelectTrigger>
                <SelectContent>
                  {freeBeds.length === 0 ? (
                    <div className="p-3 text-xs text-muted-foreground text-center">Ҷойи холӣ нест</div>
                  ) : (
                    freeBeds.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.dorm_rooms?.dormitories?.name} — Ҳуҷра {b.dorm_rooms?.room_number}, Ҷой {b.bed_number}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Изоҳ (ихтиёрӣ)</Label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                rows={2}
                placeholder="Шарҳи иловагӣ..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAllocDialog(null)}>Бекор</Button>
            <Button
              disabled={!selectedBed || allocate.isPending || freeBeds.length === 0}
              onClick={() => allocate.mutate({ appId: allocDialog.id, bedId: selectedBed })}
            >
              Тасдиқ ва таъин кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
