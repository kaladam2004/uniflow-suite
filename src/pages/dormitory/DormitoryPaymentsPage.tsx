import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Receipt, CheckCircle, CreditCard, AlertCircle, Search, History, X } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function DormitoryPaymentsPage() {
  const { hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canRecord = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "unpaid">("all");
  const [page, setPage] = useState(1);
  const [dialogAllocation, setDialogAllocation] = useState<any | null>(null);
  const [historyAllocation, setHistoryAllocation] = useState<any | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [paymentDate, setPaymentDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const pageSize = 10;

  const { data: allocations = [], isLoading } = useQuery({
    queryKey: ["dorm-payments-allocations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, student_id, start_date,
          student:students!inner(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name)
          ),
          bed:dorm_beds!inner(
            bed_number,
            room:dorm_rooms!inner(room_number, dormitories(name))
          )
        `)
        .eq("is_active", true)
        .order("start_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const allocationIds = allocations.map((a) => a.id);
  const { data: paymentLogs = [] } = useQuery({
    queryKey: ["dorm-payment-logs", allocationIds.join(",")],
    enabled: allocationIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_payment_logs" as any)
        .select("id, allocation_id, amount, currency, payment_date, method, reference_no, created_at")
        .in("allocation_id", allocationIds)
        .order("payment_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  // Payment history for selected allocation
  const { data: historyLogs = [], isLoading: historyLoading } = useQuery({
    queryKey: ["dorm-payment-history", historyAllocation?.id],
    enabled: !!historyAllocation?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_payment_logs" as any)
        .select("id, amount, currency, payment_date, method, reference_no, created_at")
        .eq("allocation_id", historyAllocation!.id)
        .order("payment_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const rows = useMemo(() => {
    const byAllocation = new Map<string, any[]>();
    for (const log of paymentLogs) {
      const group = byAllocation.get(log.allocation_id) ?? [];
      group.push(log);
      byAllocation.set(log.allocation_id, group);
    }
    const now = new Date();
    const cm = now.getMonth();
    const cy = now.getFullYear();

    return allocations.map((a) => {
      const logs = (byAllocation.get(a.id) ?? []).sort(
        (x, y) => String(y.payment_date).localeCompare(String(x.payment_date))
      );
      const paidTotal = logs.reduce((sum, l) => sum + Number(l.amount || 0), 0);
      const hasCurrentMonthPayment = logs.some((l) => {
        const d = new Date(l.payment_date);
        return d.getMonth() === cm && d.getFullYear() === cy;
      });
      return { ...a, paidTotal, paymentCount: logs.length, lastPayment: logs[0] ?? null, hasCurrentMonthPayment };
    });
  }, [allocations, paymentLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) => {
        if (statusFilter === "paid")   return r.hasCurrentMonthPayment;
        if (statusFilter === "unpaid") return !r.hasCurrentMonthPayment;
        return true;
      })
      .filter((r) =>
        !q ||
        `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
        String(r.student?.student_id_number ?? "").toLowerCase().includes(q) ||
        String(r.student?.group?.name ?? "").toLowerCase().includes(q)
      )
      .sort((a, b) => Number(a.hasCurrentMonthPayment) - Number(b.hasCurrentMonthPayment));
  }, [rows, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const stats = {
    total:  rows.length,
    paid:   rows.filter((r) => r.hasCurrentMonthPayment).length,
    unpaid: rows.filter((r) => !r.hasCurrentMonthPayment).length,
  };

  const recordPayment = useMutation({
    mutationFn: async () => {
      if (!dialogAllocation?.id) throw new Error("Ҷойгиркунии сокин интихоб нашудааст");
      const amountNum = Number(amount);
      if (!Number.isFinite(amountNum) || amountNum <= 0) throw new Error("Маблағ нодуруст аст");
      const { error } = await supabase.rpc("dorm_record_payment" as any, {
        p_allocation_id: dialogAllocation.id,
        p_amount: amountNum,
        p_method: method || null,
        p_reference_no: referenceNo || null,
        p_payment_date: paymentDate || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-payment-logs"] });
      qc.invalidateQueries({ queryKey: ["dorm-payment-history"] });
      setDialogAllocation(null);
      setAmount("");
      setMethod("");
      setReferenceNo("");
      setPaymentDate(format(new Date(), "yyyy-MM-dd"));
      toast.success("Пардохт сабт шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Receipt className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Назорати пардохтҳои хобгоҳ</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SmartStatCard label="Ҳамаи сокинон"        value={stats.total}  icon={Receipt}     tone="blue" />
        <SmartStatCard label="Пардохтшуда (моҳи ҷорӣ)" value={stats.paid}   icon={CheckCircle} tone="green" />
        <SmartStatCard label="Қарздор (моҳи ҷорӣ)"  value={stats.unpaid} icon={AlertCircle}  tone="rose" />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9 h-9"
            placeholder="Ҷустуҷӯ бо ном, ID ё гурӯҳ..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v as any); setPage(1); }}>
          <SelectTrigger className="h-9 w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
            <SelectItem value="paid">Пардохтшуда</SelectItem>
            <SelectItem value="unpaid">Қарздор</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <SmartCard title="Дафтари пардохтҳо" number="01">
        <SmartTable
          rows={pagedRows}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Маълумот ёфт нашуд"}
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
                </div>
              ),
            },
            {
              key: "location",
              header: "Ҳуҷра",
              width: "130px",
              render: (r) => (
                <div className="text-xs">
                  <div className="font-medium">{r.bed?.room?.dormitories?.name}</div>
                  <div className="text-muted-foreground">Х.{r.bed?.room?.room_number} · К.{r.bed?.bed_number}</div>
                </div>
              ),
            },
            {
              key: "amount",
              header: "Ҷамъ пардохт",
              width: "140px",
              render: (r) => (
                <span className="font-mono text-xs font-bold">
                  {Number(r.paidTotal).toLocaleString("tg-TJ")} TJS
                </span>
              ),
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "140px",
              render: (r) => (
                <SmartBadge variant={r.hasCurrentMonthPayment ? "success" : "danger"}>
                  {r.hasCurrentMonthPayment ? "ПАРДОХТШУДА" : "ҚАРЗДОР"}
                </SmartBadge>
              ),
            },
            {
              key: "info",
              header: "Охирин пардохт",
              render: (r) => {
                if (!r.lastPayment)
                  return <span className="text-[10px] text-muted-foreground italic">Пардохт нест</span>;
                return (
                  <span className="text-[10px] font-medium text-emerald-600">
                    {format(new Date(r.lastPayment.payment_date), "dd.MM.yyyy")} ·{" "}
                    {Number(r.lastPayment.amount).toLocaleString("tg-TJ")} {r.lastPayment.currency ?? "TJS"}
                  </span>
                );
              },
            },
            {
              key: "actions",
              header: "Амал",
              width: "180px",
              render: (r) => (
                <div className="flex gap-1.5">
                  {canRecord && (
                    <Button
                      size="sm"
                      className="h-7 px-3 text-[10px] uppercase font-black tracking-widest bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => {
                        setDialogAllocation(r);
                        setAmount("");
                        setMethod("");
                        setReferenceNo("");
                        setPaymentDate(format(new Date(), "yyyy-MM-dd"));
                      }}
                    >
                      <CreditCard className="h-3 w-3 mr-1.5" /> Сабт
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-3 text-[10px]"
                    onClick={() => setHistoryAllocation(r)}
                  >
                    <History className="h-3 w-3 mr-1" /> Таърих
                  </Button>
                </div>
              ),
            },
          ]}
        />
        <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
          <span>Ҷамъ: {filtered.length} сокин · Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </SmartCard>

      {/* ── Record payment dialog ─────────────────────────────── */}
      <Dialog open={!!dialogAllocation} onOpenChange={() => setDialogAllocation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Сабти пардохти хобгоҳ</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="p-3 rounded-md bg-muted/40 text-sm">
              <div className="font-semibold">
                {dialogAllocation?.student?.profile?.last_name} {dialogAllocation?.student?.profile?.first_name}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {dialogAllocation?.bed?.room?.dormitories?.name} · Х.{dialogAllocation?.bed?.room?.room_number} · К.{dialogAllocation?.bed?.bed_number}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Маблағ (TJS) *</Label>
                <Input type="number" min={1} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              </div>
              <div className="space-y-1">
                <Label>Санаи пардохт</Label>
                <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Усули пардохт</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Нақдӣ</SelectItem>
                  <SelectItem value="card">Корти бонкӣ</SelectItem>
                  <SelectItem value="transfer">Иқтисод / Ҳавола</SelectItem>
                  <SelectItem value="other">Дигар</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Reference / Чек №</Label>
              <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="REC-..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAllocation(null)}>Бекор</Button>
            <Button onClick={() => recordPayment.mutate()} disabled={recordPayment.isPending || !amount.trim()}>
              Сабт кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Payment history dialog ────────────────────────────── */}
      <Dialog open={!!historyAllocation} onOpenChange={() => setHistoryAllocation(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Таърихи пардохт —{" "}
              {historyAllocation?.student?.profile?.last_name}{" "}
              {historyAllocation?.student?.profile?.first_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-md border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-2 font-medium">Сана</th>
                    <th className="text-right p-2 font-medium">Маблағ</th>
                    <th className="text-left p-2 font-medium">Усул</th>
                    <th className="text-left p-2 font-medium">Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {historyLoading ? (
                    <tr><td colSpan={4} className="p-4 text-center text-xs text-muted-foreground">Боргузорӣ…</td></tr>
                  ) : historyLogs.length === 0 ? (
                    <tr><td colSpan={4} className="p-4 text-center text-xs text-muted-foreground">Пардохт сабт нашудааст</td></tr>
                  ) : (
                    historyLogs.map((log: any) => (
                      <tr key={log.id} className="border-t">
                        <td className="p-2 text-xs">{format(new Date(log.payment_date), "dd.MM.yyyy")}</td>
                        <td className="p-2 text-right font-mono font-bold text-emerald-600">
                          {Number(log.amount).toLocaleString("tg-TJ")} {log.currency ?? "TJS"}
                        </td>
                        <td className="p-2 text-xs capitalize">{log.method ?? "—"}</td>
                        <td className="p-2 text-xs text-muted-foreground font-mono">{log.reference_no ?? "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {historyLogs.length > 0 && (
              <div className="flex justify-end pr-2 text-sm font-bold">
                Ҷамъ: {historyLogs.reduce((s: number, l: any) => s + Number(l.amount), 0).toLocaleString("tg-TJ")} TJS
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryAllocation(null)}>Пӯшидан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
