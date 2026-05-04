import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { ShieldCheck, UserX, AlertCircle, FileCheck, CheckCircle2, Plus, Search } from "lucide-react";

const ORDER_TYPE_LABEL: Record<string, string> = {
  enroll:         "Қабул",
  expel:          "Ихроҷ",
  academic_leave: "Таътил академӣ",
  reinstate:      "Барқарорсозӣ",
  transfer:       "Интиқол",
};

const STATUS_LABEL: Record<string, string> = {
  draft:    "Лоиҳа",
  issued:   "Тасдиқ интизор",
  executed: "Иҷро шуд",
  archived: "Бекор/Архив шуд",
};

export default function RectorOrdersPage() {
  const qc = useQueryClient();
  const { hasAnyRole } = useAuth();
  const canCreate = hasAnyRole(["super_admin", "rector"]);

  const [statusFilter, setStatusFilter] = useState<"all" | "issued" | "executed">("issued");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [form, setForm] = useState({
    order_type: "expel" as string,
    order_number: "",
    order_date: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["rector-orders", statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("student_orders")
        .select(`
          id, order_number, order_type, status, reason, order_date, created_at,
          student:students!student_orders_student_id_fkey(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .order("created_at", { ascending: false });
      if (statusFilter !== "all") q = q.eq("status", statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: studentResults = [] } = useQuery({
    queryKey: ["rector-student-search", studentSearch],
    enabled: studentSearch.trim().length >= 2,
    queryFn: async () => {
      const q = studentSearch.trim();
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)")
        .is("deleted_at", null)
        .or(`student_id_number.ilike.%${q}%`)
        .limit(10);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const finalizeOrder = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("student_orders").update({ status: "executed" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rector-orders"] });
      toast.success("Фармон иҷро шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const cancelOrder = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("student_orders").update({ status: "archived" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rector-orders"] });
      toast.success("Фармон бекор шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const createOrder = useMutation({
    mutationFn: async () => {
      if (!selectedStudent) throw new Error("Донишҷӯ интихоб кунед");
      if (!form.order_number.trim()) throw new Error("Рақами фармон ҳатмист");
      if (!form.reason.trim()) throw new Error("Сабаб ҳатмист");
      const { error } = await supabase.from("student_orders").insert({
        student_id:   selectedStudent.id,
        order_type:   form.order_type,
        order_number: form.order_number.trim(),
        order_date:   form.order_date || null,
        reason:       form.reason.trim(),
        status:       "issued",
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rector-orders"] });
      setCreateOpen(false);
      setSelectedStudent(null);
      setStudentSearch("");
      setForm({ order_type: "expel", order_number: "", order_date: new Date().toISOString().slice(0, 10), reason: "" });
      toast.success("Фармон сохта шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o: any) =>
        `${o.student?.profile?.last_name ?? ""} ${o.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
        (o.order_number ?? "").toLowerCase().includes(q) ||
        (o.student?.student_id_number ?? "").toLowerCase().includes(q)
    );
  }, [orders, search]);

  const stats = {
    issued:   orders.filter((o: any) => o.status === "issued").length,
    expel:    orders.filter((o: any) => o.order_type === "expel").length,
    academic: orders.filter((o: any) => o.order_type === "academic_leave").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Фармонҳои ректор</h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">Rector's Orders</p>
          </div>
        </div>
        {canCreate && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Фармони нав
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Тасдиқ интизор"    value={stats.issued}   icon={FileCheck}   tone="blue"  />
        <SmartStatCard label="Ихроҷ (умум)"      value={stats.expel}    icon={UserX}        tone="rose"  />
        <SmartStatCard label="Таътили академӣ"   value={stats.academic} icon={AlertCircle}  tone="amber" />
      </div>

      <SmartCard title="Рӯйхати фармонҳо" number="01">
        <div className="mb-3 flex flex-col sm:flex-row gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 pl-9"
              placeholder="Ном, ID, рақами фармон..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <SelectTrigger className="h-9 w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
              <SelectItem value="issued">Тасдиқ интизор</SelectItem>
              <SelectItem value="executed">Иҷро шуда</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <SmartTable
          rows={filtered}
          rowKey={(r: any) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Фармон нест"}
          columns={[
            {
              key: "num", header: "№ Фармон", width: "130px",
              render: (r: any) => <span className="font-mono text-xs font-bold text-primary">{r.order_number || "—"}</span>,
            },
            {
              key: "name", header: "Донишҷӯ",
              render: (r: any) => (
                <div>
                  <div className="font-semibold text-sm">
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </div>
                  <div className="text-xs text-muted-foreground">{r.student?.student_id_number}</div>
                </div>
              ),
            },
            {
              key: "type", header: "Намуд", width: "130px",
              render: (r: any) => (
                <SmartBadge variant={r.order_type === "expel" ? "danger" : r.order_type === "reinstate" ? "success" : "info"}>
                  {ORDER_TYPE_LABEL[r.order_type] || r.order_type}
                </SmartBadge>
              ),
            },
            {
              key: "status", header: "Ҳолат", width: "130px",
              render: (r: any) => (
                <SmartBadge variant={r.status === "executed" ? "success" : r.status === "archived" ? "neutral" : "warn"}>
                  {STATUS_LABEL[r.status] || r.status}
                </SmartBadge>
              ),
            },
            {
              key: "reason", header: "Сабаб",
              render: (r: any) => <span className="text-xs text-muted-foreground italic line-clamp-1">{r.reason || "—"}</span>,
            },
            {
              key: "date", header: "Сана", width: "110px",
              render: (r: any) => (
                <span className="text-xs">{new Date(r.created_at).toLocaleDateString("tg-TJ")}</span>
              ),
            },
            {
              key: "actions", header: "Амал", width: "170px",
              render: (r: any) =>
                canCreate && r.status === "issued" ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="h-7 px-3 text-[10px] uppercase font-bold tracking-widest bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => finalizeOrder.mutate(r.id)}
                      disabled={finalizeOrder.isPending}
                    >
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Тасдиқ
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-destructive hover:text-destructive"
                      onClick={async () => {
                        const ok = await confirmDialog({
                          title: "Бекор кардани фармон",
                          description: `Фармон №${r.order_number || "—"} бекор карда мешавад.`,
                        });
                        if (ok) cancelOrder.mutate(r.id);
                      }}
                      disabled={cancelOrder.isPending}
                    >
                      Бекор
                    </Button>
                  </div>
                ) : null,
            },
          ]}
        />
      </SmartCard>

      {/* ── Create order dialog ── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Фармони нав</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1">
              <Label>Донишҷӯ *</Label>
              <Input
                placeholder="Шумораи ID-ро ворид кунед..."
                value={studentSearch}
                onChange={(e) => { setStudentSearch(e.target.value); setSelectedStudent(null); }}
              />
              {studentResults.length > 0 && !selectedStudent && (
                <div className="border rounded-md divide-y max-h-40 overflow-y-auto mt-1">
                  {studentResults.map((s: any) => (
                    <button
                      key={s.id}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition"
                      onClick={() => {
                        setSelectedStudent(s);
                        setStudentSearch(
                          `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""} (${s.student_id_number})`
                        );
                      }}
                    >
                      <div className="font-medium">
                        {s.profile?.last_name} {s.profile?.first_name}
                      </div>
                      <div className="text-xs text-muted-foreground">{s.student_id_number}</div>
                    </button>
                  ))}
                </div>
              )}
              {selectedStudent && (
                <div className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-sm mt-1">
                  <span className="font-medium">
                    {selectedStudent.profile?.last_name} {selectedStudent.profile?.first_name}
                    <span className="text-xs text-muted-foreground ml-2">({selectedStudent.student_id_number})</span>
                  </span>
                  <button
                    className="text-xs text-destructive"
                    onClick={() => { setSelectedStudent(null); setStudentSearch(""); }}
                  >
                    Тоза
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Намуди фармон *</Label>
                <Select value={form.order_type} onValueChange={(v) => setForm((p) => ({ ...p, order_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(ORDER_TYPE_LABEL).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Рақами фармон *</Label>
                <Input
                  value={form.order_number}
                  onChange={(e) => setForm((p) => ({ ...p, order_number: e.target.value }))}
                  placeholder="масалан: Ф-2026/45"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Санаи фармон</Label>
              <Input
                type="date"
                value={form.order_date}
                onChange={(e) => setForm((p) => ({ ...p, order_date: e.target.value }))}
              />
            </div>

            <div className="space-y-1">
              <Label>Сабаб *</Label>
              <Textarea
                value={form.reason}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                rows={3}
                placeholder="Сабаби асоснок..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Бекор</Button>
            <Button
              onClick={() => createOrder.mutate()}
              disabled={createOrder.isPending || !selectedStudent || !form.order_number.trim() || !form.reason.trim()}
            >
              Сохтан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
