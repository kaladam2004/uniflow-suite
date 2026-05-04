import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard, SmartBadge, SmartTable } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Clock, BedDouble, UserCheck, Users } from "lucide-react";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

export default function DormitoryWaitingListPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const qc = useQueryClient();
  const [allocDialog, setAllocDialog] = useState<any>(null);
  const [selectedBed, setSelectedBed] = useState("");
  const [allocNotes, setAllocNotes] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const { data: waitlisted = [], isLoading } = useQuery({
    queryKey: ["dorm-waitlist"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_applications")
        .select(`
          id, created_at, reason,
          student:students!dorm_applications_student_id_fkey(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name)
          )
        `)
        .eq("status", "waitlisted")
        .is("deleted_at", null)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: freeBeds = [] } = useQuery({
    queryKey: ["dorm-free-beds"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_beds")
        .select("id, bed_number, dorm_rooms(room_number, dormitories(name))")
        .eq("status", "free");
      if (error) throw error;
      return (data ?? []) as any[];
    },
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
      qc.invalidateQueries({ queryKey: ["dorm-waitlist"] });
      qc.invalidateQueries({ queryKey: ["dorm-free-beds"] });
      qc.invalidateQueries({ queryKey: ["dorm-rooms"] });
      qc.invalidateQueries({ queryKey: ["dorm-residents"] });
      qc.invalidateQueries({ queryKey: ["dorm-applications"] });
      setAllocDialog(null);
      setSelectedBed("");
      setAllocNotes("");
      toast.success("Донишҷӯ ба хобгоҳ таъин шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const rejectApp = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("dorm_review_application" as any, {
        p_application_id: id,
        p_new_status: "rejected",
        p_review_notes: "Аз рӯйхати интизорӣ рад шуд",
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-waitlist"] });
      qc.invalidateQueries({ queryKey: ["dorm-applications"] });
      toast.success("Дархост рад шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return waitlisted;
    return waitlisted.filter((r: any) =>
      `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
      String(r.student?.student_id_number ?? "").toLowerCase().includes(q) ||
      String(r.student?.group?.name ?? "").toLowerCase().includes(q)
    );
  }, [waitlisted, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Clock className="h-6 w-6 text-amber-500" />
        <div>
          <h2 className="text-xl font-bold">Рӯйхати интизорӣ</h2>
          <p className="text-sm text-muted-foreground">Дархостҳои хобгоҳ дар навбати интизорӣ</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <SmartStatCard label="Дар навбат"     value={waitlisted.length}         icon={Users}     tone="amber" />
        <SmartStatCard label="Ҷойҳои холӣ"   value={freeBeds.length}            icon={BedDouble} tone="green" />
        <SmartStatCard
          label="Метавонад таъин шавад"
          value={Math.min(waitlisted.length, freeBeds.length)}
          icon={UserCheck}
          tone="blue"
        />
      </div>

      <SmartCard title={`Дар интизор (${waitlisted.length})`} number="01">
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
          emptyMessage={isLoading ? "Боргузорӣ…" : "Рӯйхати интизорӣ холист"}
          columns={[
            {
              key: "pos",
              header: "#",
              width: "50px",
              render: (_r, i) => (
                <span className="font-bold text-amber-600">#{(page - 1) * pageSize + i + 1}</span>
              ),
            },
            {
              key: "name",
              header: "Донишҷӯ",
              render: (r) => (
                <div>
                  <div className="font-medium">
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </div>
                  <div className="text-xs text-muted-foreground">{r.student?.student_id_number}</div>
                  {r.student?.group?.name && (
                    <div className="text-xs text-muted-foreground">{r.student.group.name}</div>
                  )}
                </div>
              ),
            },
            {
              key: "reason",
              header: "Сабаб",
              render: (r) => (
                <span className="text-xs text-muted-foreground line-clamp-2">{r.reason ?? "—"}</span>
              ),
            },
            {
              key: "date",
              header: "Санаи дархост",
              width: "120px",
              render: (r) => (
                <span className="text-xs">{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span>
              ),
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "110px",
              render: () => <SmartBadge variant="warn">Интизорӣ</SmartBadge>,
            },
            {
              key: "actions",
              header: "Амал",
              width: "200px",
              render: (r) =>
                canManage ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={freeBeds.length === 0 || allocate.isPending}
                      onClick={() => {
                        setAllocDialog(r);
                        setSelectedBed("");
                        setAllocNotes("");
                      }}
                      title={freeBeds.length === 0 ? "Ҷойи холӣ нест" : undefined}
                    >
                      <BedDouble className="h-3.5 w-3.5 mr-1" />
                      Таъин
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      disabled={rejectApp.isPending}
                      onClick={async () => {
                        const ok = await confirmDialog({
                          title: "Рад кардани дархост",
                          description: `${r.student?.profile?.last_name} ${r.student?.profile?.first_name} — дархост аз навбат хориҷ карда мешавад.`,
                        });
                        if (ok) rejectApp.mutate(r.id);
                      }}
                    >
                      Рад
                    </Button>
                  </div>
                ) : null,
            },
          ]}
        />
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </SmartCard>

      {/* ── Allocate dialog ───────────────────────────────────── */}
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
              {allocDialog?.reason && (
                <p className="text-xs text-muted-foreground mt-1 italic">"{allocDialog.reason}"</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Интихоби ҷой *</Label>
              {freeBeds.length === 0 ? (
                <p className="text-sm text-destructive">Ҷойи холӣ дар ҳеч як хобгоҳ нест</p>
              ) : (
                <Select value={selectedBed} onValueChange={setSelectedBed}>
                  <SelectTrigger>
                    <SelectValue placeholder="Ҷой интихоб кунед..." />
                  </SelectTrigger>
                  <SelectContent>
                    {freeBeds.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.dorm_rooms?.dormitories?.name} — Ҳуҷра {b.dorm_rooms?.room_number}, Ҷой {b.bed_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="space-y-1">
              <Label>Изоҳ (ихтиёрӣ)</Label>
              <Textarea
                value={allocNotes}
                onChange={(e) => setAllocNotes(e.target.value)}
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
