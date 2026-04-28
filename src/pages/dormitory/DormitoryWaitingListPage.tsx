import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard, SmartBadge, SmartTable } from "@/components/smart";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Clock, BedDouble, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";

export default function DormitoryWaitingListPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [allocDialog, setAllocDialog] = useState<any>(null);
  const [selectedBed, setSelectedBed] = useState("");

  const { data: waitlisted = [], isLoading } = useQuery({
    queryKey: ["dorm-waitlist"],
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_applications")
        .select(`
          id, created_at, reason,
          student:students!dorm_applications_student_id_fkey(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .eq("status", "waitlisted")
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const { data: freeBeds = [] } = useQuery({
    queryKey: ["dorm-free-beds"],
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_beds")
        .select("id, bed_number, dorm_rooms(room_number, dormitories(name))")
        .eq("status", "free");
      return (data ?? []) as any[];
    },
  });

  const allocate = useMutation({
    mutationFn: async ({ appId, studentId, bedId }: { appId: string; studentId: string; bedId: string }) => {
      const now = new Date().toISOString();
      const { error: err1 } = await supabase
        .from("dorm_applications")
        .update({ status: "approved", reviewed_by: user!.id, reviewed_at: now })
        .eq("id", appId);
      if (err1) throw err1;

      const { error: err2 } = await supabase
        .from("dorm_allocations")
        .insert({ student_id: studentId, bed_id: bedId, start_date: now.split("T")[0], is_active: true });
      if (err2) throw err2;

      const { error: err3 } = await supabase
        .from("dorm_beds")
        .update({ status: "occupied" })
        .eq("id", bedId);
      if (err3) throw err3;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-waitlist"] });
      qc.invalidateQueries({ queryKey: ["dorm-free-beds"] });
      setAllocDialog(null);
      setSelectedBed("");
      toast.success("Донишҷӯ ба хобгоҳ таъин шуд");
    },
    onError: () => toast.error("Хато ҳангоми таъин"),
  });

  const rejectApp = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("dorm_applications")
        .update({ status: "rejected", reviewed_by: user!.id, reviewed_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-waitlist"] });
      toast.success("Дархост рад шуд");
    },
    onError: () => toast.error("Хато"),
  });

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
        <SmartStatCard label="Дар навбат"      value={waitlisted.length} icon={Users}     tone="amber" />
        <SmartStatCard label="Ҷойҳои холӣ"     value={freeBeds.length}   icon={BedDouble} tone="green" />
        <SmartStatCard label="Таъин мешавад"    value={Math.min(waitlisted.length, freeBeds.length)} icon={UserCheck} tone="blue" />
      </div>

      <SmartCard title={`Дар интизор (${waitlisted.length})`} number="01">
        <SmartTable
          rows={waitlisted}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Рӯйхати интизорӣ холист"}
          columns={[
            {
              key: "pos",
              header: "Навбат",
              width: "60px",
              render: (_r, i) => <span className="font-bold text-amber-600">#{i + 1}</span>,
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
                </div>
              ),
            },
            {
              key: "reason",
              header: "Сабаб",
              render: (r) => <span className="text-xs text-muted-foreground line-clamp-1">{r.reason ?? "—"}</span>,
            },
            {
              key: "date",
              header: "Сана",
              width: "110px",
              render: (r) => <span className="text-xs">{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span>,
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
              render: (r) => (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={freeBeds.length === 0}
                    onClick={() => { setAllocDialog(r); setSelectedBed(""); }}
                  >
                    <BedDouble className="h-3.5 w-3.5 mr-1" />
                    Таъин кардан
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => rejectApp.mutate(r.id)}
                    disabled={rejectApp.isPending}
                  >
                    Рад
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </SmartCard>

      <Dialog open={!!allocDialog} onOpenChange={() => { setAllocDialog(null); setSelectedBed(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Таъин кардан ба хобгоҳ</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm">
              Донишҷӯ: <strong>{allocDialog?.student?.profile?.last_name} {allocDialog?.student?.profile?.first_name}</strong>
            </p>
            <div className="space-y-2">
              <Label>Интихоби ҷой</Label>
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
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAllocDialog(null)}>Бекор</Button>
            <Button
              disabled={!selectedBed || allocate.isPending}
              onClick={() => allocate.mutate({
                appId: allocDialog.id,
                studentId: allocDialog.student.id,
                bedId: selectedBed,
              })}
            >
              Тасдиқ ва таъин
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
