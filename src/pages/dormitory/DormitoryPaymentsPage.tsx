import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { initials } from "@/lib/utils";
import {
  Receipt, Users, CheckCircle2, AlertCircle, Search, History,
  CreditCard, ChevronLeft, ChevronRight, Loader2, TrendingUp,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const METHOD_LABEL: Record<string, string> = {
  cash: "Нақдӣ", card: "Карт", transfer: "Ҳавола", other: "Дигар",
};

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
  const pageSize = 12;

  const { data: allocations = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ["dorm-payments-allocations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, student_id, start_date,
          student:students!dorm_allocations_student_id_fkey(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name)
          ),
          bed:dorm_beds!dorm_allocations_bed_id_fkey(
            bed_number,
            room:dorm_rooms!dorm_beds_room_id_fkey(
              room_number,
              dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name)
            )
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
      const logs = (byAllocation.get(a.id) ?? []).sort((x, y) => String(y.payment_date).localeCompare(String(x.payment_date)));
      const paidTotal = logs.reduce((sum, l) => sum + Number(l.amount || 0), 0);
      const hasCurrentMonthPayment = logs.some((l) => { const d = new Date(l.payment_date); return d.getMonth() === cm && d.getFullYear() === cy; });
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
  const pagedRows  = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPaid  = rows.reduce((s, r) => s + r.paidTotal, 0);
  const stats = { total: rows.length, paid: rows.filter(r => r.hasCurrentMonthPayment).length, unpaid: rows.filter(r => !r.hasCurrentMonthPayment).length };

  const mainStats = [
    { label: "Ҳамаи сокинон",        value: stats.total, icon: Users,        color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Пардохтшуда (ин моҳ)", value: stats.paid,  icon: CheckCircle2, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Қарздор (ин моҳ)",     value: stats.unpaid, icon: AlertCircle, color: "hsl(0 72% 44%)",   bg: "hsl(0 78% 52% / 0.1)" },
    { label: "Ҷамъи воридот (TJS)",  value: totalPaid.toLocaleString(), icon: TrendingUp, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
  ];

  const recordPayment = useMutation({
    mutationFn: async () => {
      if (!dialogAllocation?.id) throw new Error("Ҷойгиркунии сокин интихоб нашудааст");
      const amountNum = Number(amount);
      if (!Number.isFinite(amountNum) || amountNum <= 0) throw new Error("Маблағ нодуруст аст");
      const { error } = await supabase.rpc("dorm_record_payment" as any, {
        p_allocation_id: dialogAllocation.id, p_amount: amountNum, p_method: method || null,
        p_reference_no: referenceNo || null, p_payment_date: paymentDate || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-payment-logs"] });
      qc.invalidateQueries({ queryKey: ["dorm-payment-history"] });
      setDialogAllocation(null); setAmount(""); setMethod(""); setReferenceNo("");
      setPaymentDate(format(new Date(), "yyyy-MM-dd"));
      toast.success("Пардохт сабт шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Пардохтҳои хобгоҳ</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Назорати пардохтҳои моҳонаи сокинон</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Receipt className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати пардохтҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                placeholder="Ном, ID, гурӯҳ..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-9 h-9 w-full sm:w-[200px] rounded-xl text-[13px]"
              />
            </div>
            <div className="flex gap-1.5">
              {(["all", "paid", "unpaid"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => { setStatusFilter(v); setPage(1); }}
                  className="h-9 px-3.5 text-[12.5px] font-semibold rounded-xl transition-colors"
                  style={statusFilter === v
                    ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                    : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                >
                  {v === "all" ? "Ҳама" : v === "paid" ? "Пардохтшуда" : "Қарздор"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : isError ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(0 72% 44%)" }}>{(queryError as any)?.message ?? "Хато рух дод"}</div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Receipt className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {pagedRows.map((r: any) => (
              <div
                key={r.id}
                className="flex items-center gap-3.5 px-5 py-3.5 flex-wrap transition-colors"
                style={{ background: !r.hasCurrentMonthPayment ? "hsl(0 78% 52% / 0.04)" : "transparent" }}
              >
                <Avatar className="h-9 w-9 flex-shrink-0">
                  <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                    {initials(r.student?.profile?.first_name, r.student?.profile?.last_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-[140px]">
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </p>
                  <p className="text-[10.5px] font-semibold font-mono tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{r.student?.student_id_number ?? "—"}</p>
                </div>

                <div className="hidden md:block text-[12px] font-semibold min-w-[130px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <p>{r.bed?.room?.dormitory?.name}</p>
                  <p className="text-[10.5px]">Ҳ.{r.bed?.room?.room_number} · К.{r.bed?.bed_number}</p>
                </div>

                <div className="hidden lg:block min-w-[110px]">
                  {r.lastPayment ? (
                    <>
                      <p className="text-[12.5px] font-bold" style={{ color: "hsl(160 68% 30%)" }}>{Number(r.lastPayment.amount).toLocaleString()} {r.lastPayment.currency ?? "TJS"}</p>
                      <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{format(new Date(r.lastPayment.payment_date), "dd.MM.yyyy")}</p>
                    </>
                  ) : (
                    <span className="text-[11.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>Пардохт нест</span>
                  )}
                </div>

                <div className="hidden sm:block text-right min-w-[80px]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷамъ</p>
                  <p className="text-[13px] font-bold font-mono" style={{ color: "hsl(var(--foreground))" }}>{Number(r.paidTotal).toLocaleString()}</p>
                </div>

                <Badge
                  className="rounded-lg text-[10px] font-bold border-0"
                  style={r.hasCurrentMonthPayment
                    ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }
                    : { background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}
                >
                  {r.hasCurrentMonthPayment ? "Пардохтшуда" : "Қарздор"}
                </Badge>

                <div className="flex items-center gap-2 ml-auto">
                  {canRecord && (
                    <Button
                      size="sm"
                      className="h-8 px-3 rounded-xl text-[12px] font-bold gap-1 text-white hover:opacity-90"
                      style={{ background: "hsl(160 84% 39%)" }}
                      onClick={() => { setDialogAllocation(r); setAmount(""); setMethod(""); setReferenceNo(""); setPaymentDate(format(new Date(), "yyyy-MM-dd")); }}
                    >
                      <CreditCard className="h-3.5 w-3.5" /> Сабт
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="h-8 px-3 rounded-xl text-[12px] font-bold gap-1" onClick={() => setHistoryAllocation(r)}>
                    <History className="h-3.5 w-3.5" /> Таърих
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} сокин · Саҳифа {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Record payment dialog */}
      <Dialog open={!!dialogAllocation} onOpenChange={() => setDialogAllocation(null)}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
              <CreditCard className="h-5 w-5" style={{ color: "hsl(160 84% 39%)" }} /> Сабти пардохт
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="p-4 rounded-xl" style={{ background: "hsl(var(--muted))" }}>
              <p className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dialogAllocation?.student?.profile?.last_name} {dialogAllocation?.student?.profile?.first_name}</p>
              <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{dialogAllocation?.bed?.room?.dormitory?.name} · Ҳ.{dialogAllocation?.bed?.room?.room_number} · К.{dialogAllocation?.bed?.bed_number}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Маблағ (TJS) *</Label>
                <Input type="number" min={1} step="0.01" className="mt-1 h-9 rounded-lg" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <Label className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи пардохт</Label>
                <Input type="date" className="mt-1 h-9 rounded-lg" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
              </div>
            </div>
            <div>
              <Label className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Усули пардохт</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger className="mt-1 h-9 rounded-lg"><SelectValue placeholder="Интихоб кунед..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Нақдӣ</SelectItem>
                  <SelectItem value="card">Корти бонкӣ</SelectItem>
                  <SelectItem value="transfer">Ҳавола</SelectItem>
                  <SelectItem value="other">Дигар</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Reference / Чек №</Label>
              <Input className="mt-1 h-9 rounded-lg" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="REC-..." />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setDialogAllocation(null)}>Бекор</Button>
            <Button
              className="rounded-lg text-white hover:opacity-90"
              style={{ background: "hsl(160 84% 39%)" }}
              onClick={() => recordPayment.mutate()}
              disabled={recordPayment.isPending || !amount.trim()}
            >
              {recordPayment.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4 mr-1" />}
              Сабт кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History dialog */}
      <Dialog open={!!historyAllocation} onOpenChange={() => setHistoryAllocation(null)}>
        <DialogContent className="rounded-2xl max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
              <History className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              Таърихи пардохт
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 rounded-xl mb-2" style={{ background: "hsl(var(--muted))" }}>
            <p className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{historyAllocation?.student?.profile?.last_name} {historyAllocation?.student?.profile?.first_name}</p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{historyAllocation?.bed?.room?.dormitory?.name} · Ҳ.{historyAllocation?.bed?.room?.room_number}</p>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {historyLoading ? (
              <div className="py-8 text-center">
                <Loader2 className="h-5 w-5 animate-spin mx-auto" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            ) : historyLogs.length === 0 ? (
              <div className="py-8 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Пардохт сабт нашудааст</div>
            ) : (
              historyLogs.map((log: any) => (
                <div key={log.id} className="flex items-center justify-between p-3 rounded-xl" style={{ background: "hsl(var(--muted))" }}>
                  <div>
                    <p className="text-[12.5px] font-bold" style={{ color: "hsl(160 68% 30%)" }}>{Number(log.amount).toLocaleString()} {log.currency ?? "TJS"}</p>
                    <p className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{format(new Date(log.payment_date), "dd.MM.yyyy")} · {METHOD_LABEL[log.method] ?? log.method ?? "—"}</p>
                  </div>
                  {log.reference_no && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded" style={{ background: "hsl(var(--accent))", color: "hsl(var(--muted-foreground))" }}>{log.reference_no}</span>
                  )}
                </div>
              ))
            )}
          </div>
          {historyLogs.length > 0 && (
            <div className="flex justify-between items-center pt-2" style={{ borderTop: "1px solid hsl(var(--border))" }}>
              <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{historyLogs.length} та пардохт</span>
              <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                Ҷамъ: {historyLogs.reduce((s: number, l: any) => s + Number(l.amount), 0).toLocaleString()} TJS
              </span>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setHistoryAllocation(null)}>Пӯшидан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
