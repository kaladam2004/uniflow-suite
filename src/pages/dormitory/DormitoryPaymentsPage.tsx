import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Receipt, CheckCircle, AlertCircle, Search, History,
  CreditCard, ChevronLeft, ChevronRight, Loader2, X, TrendingUp,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function StatCard({ label, value, icon: Icon, color, sub }: { label: string; value: number | string; icon: any; color: string; sub?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
      <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0", color)}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-800 leading-none">{value}</p>
        <p className="text-xs text-gray-400 mt-1 font-medium">{label}</p>
        {sub && <p className="text-[10px] text-gray-300 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function Avatar({ lastName, firstName }: { lastName?: string; firstName?: string }) {
  const initials = `${lastName?.[0] ?? ""}${firstName?.[0] ?? ""}`.toUpperCase() || "?";
  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
      {initials}
    </div>
  );
}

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
    <div className="space-y-6">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6]" />
        <div className="px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#1e3a8a] flex items-center justify-center">
            <Receipt className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Пардохтҳои хобгоҳ</h1>
            <p className="text-xs text-gray-400 mt-0.5">Назорати пардохтҳои моҳона</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Ҳамаи сокинон"          value={stats.total}  icon={Receipt}     color="bg-[#1e3a8a]" />
        <StatCard label="Пардохтшуда (ин моҳ)"   value={stats.paid}   icon={CheckCircle} color="bg-emerald-500" />
        <StatCard label="Қарздор (ин моҳ)"       value={stats.unpaid} icon={AlertCircle} color="bg-rose-500" />
        <StatCard label="Ҷамъи воридот (TJS)"    value={totalPaid.toLocaleString("tg-TJ")} icon={TrendingUp} color="bg-violet-500" />
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input className="pl-9 h-9 bg-white border-gray-200 rounded-xl" placeholder="Ном, ID ё гурӯҳ..."
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="flex gap-2">
          {(["all", "paid", "unpaid"] as const).map((v) => (
            <button key={v} onClick={() => { setStatusFilter(v); setPage(1); }}
              className={cn("h-9 px-4 text-sm font-medium rounded-xl border transition-all",
                statusFilter === v ? "bg-[#1e3a8a] text-white border-[#1e3a8a]" : "bg-white text-gray-500 border-gray-200 hover:border-gray-300")}>
              {v === "all" ? "Ҳама" : v === "paid" ? "Пардохтшуда" : "Қарздор"}
            </button>
          ))}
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
            <Receipt className="h-12 w-12 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400">Маълумот ёфт нашуд</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Донишҷӯ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Ҳуҷра</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden lg:table-cell">Охирин пардохт</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Ҷамъ (TJS)</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Ҳолат</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Амал</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pagedRows.map((r: any) => (
                <tr key={r.id} className={cn("hover:bg-gray-50/50 transition-colors", !r.hasCurrentMonthPayment && "bg-rose-50/20")}>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar lastName={r.student?.profile?.last_name} firstName={r.student?.profile?.first_name} />
                      <div>
                        <p className="text-sm font-semibold text-gray-800">
                          {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                        </p>
                        <p className="text-[11px] text-gray-400 font-mono">{r.student?.student_id_number}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 hidden md:table-cell">
                    <p className="text-xs font-medium text-gray-700">{r.bed?.room?.dormitory?.name}</p>
                    <p className="text-[11px] text-gray-400">Ҳ.{r.bed?.room?.room_number} · К.{r.bed?.bed_number}</p>
                  </td>
                  <td className="px-4 py-3.5 hidden lg:table-cell">
                    {r.lastPayment ? (
                      <div>
                        <p className="text-xs font-semibold text-emerald-600">{Number(r.lastPayment.amount).toLocaleString("tg-TJ")} {r.lastPayment.currency ?? "TJS"}</p>
                        <p className="text-[11px] text-gray-400">{format(new Date(r.lastPayment.payment_date), "dd.MM.yyyy")}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-300 italic">Пардохт нест</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right hidden sm:table-cell">
                    <span className="font-mono text-sm font-bold text-gray-700">{Number(r.paidTotal).toLocaleString("tg-TJ")}</span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className={cn("inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full",
                      r.hasCurrentMonthPayment ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600")}>
                      <span className={cn("w-1.5 h-1.5 rounded-full", r.hasCurrentMonthPayment ? "bg-emerald-400" : "bg-rose-400")} />
                      {r.hasCurrentMonthPayment ? "Пардохтшуда" : "Қарздор"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="flex gap-2 justify-end">
                      {canRecord && (
                        <Button size="sm" className="h-7 px-3 text-xs rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white"
                          onClick={() => { setDialogAllocation(r); setAmount(""); setMethod(""); setReferenceNo(""); setPaymentDate(format(new Date(), "yyyy-MM-dd")); }}>
                          <CreditCard className="h-3 w-3 mr-1" /> Сабт
                        </Button>
                      )}
                      <Button size="sm" variant="outline" className="h-7 px-3 text-xs rounded-lg"
                        onClick={() => setHistoryAllocation(r)}>
                        <History className="h-3 w-3 mr-1" /> Таърих
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-400">{filtered.length} сокин · Саҳифа {page} / {totalPages}</p>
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

      {/* Record payment dialog */}
      <Dialog open={!!dialogAllocation} onOpenChange={() => setDialogAllocation(null)}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-emerald-500" /> Сабти пардохт
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <p className="font-semibold text-gray-800">{dialogAllocation?.student?.profile?.last_name} {dialogAllocation?.student?.profile?.first_name}</p>
              <p className="text-xs text-gray-400 mt-0.5">{dialogAllocation?.bed?.room?.dormitories?.name} · Ҳ.{dialogAllocation?.bed?.room?.room_number} · К.{dialogAllocation?.bed?.bed_number}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-500 font-semibold">Маблағ (TJS) *</Label>
                <Input type="number" min={1} step="0.01" className="mt-1 h-9 rounded-lg" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              </div>
              <div>
                <Label className="text-xs text-gray-500 font-semibold">Санаи пардохт</Label>
                <Input type="date" className="mt-1 h-9 rounded-lg" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
              </div>
            </div>
            <div>
              <Label className="text-xs text-gray-500 font-semibold">Усули пардохт</Label>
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
              <Label className="text-xs text-gray-500 font-semibold">Reference / Чек №</Label>
              <Input className="mt-1 h-9 rounded-lg" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="REC-..." />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setDialogAllocation(null)}>Бекор</Button>
            <Button className="rounded-lg bg-emerald-500 hover:bg-emerald-600" onClick={() => recordPayment.mutate()} disabled={recordPayment.isPending || !amount.trim()}>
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
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-[#1e3a8a]" />
              Таърихи пардохт
            </DialogTitle>
          </DialogHeader>
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 mb-2">
            <p className="font-semibold text-gray-800">{historyAllocation?.student?.profile?.last_name} {historyAllocation?.student?.profile?.first_name}</p>
            <p className="text-xs text-gray-400">{historyAllocation?.bed?.room?.dormitories?.name} · Ҳ.{historyAllocation?.bed?.room?.room_number}</p>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {historyLoading ? (
              <div className="py-8 text-center"><div className="w-6 h-6 border-2 border-[#1e3a8a] border-t-transparent rounded-full animate-spin mx-auto" /></div>
            ) : historyLogs.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">Пардохт сабт нашудааст</div>
            ) : (
              historyLogs.map((log: any) => (
                <div key={log.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div>
                    <p className="text-xs font-semibold text-emerald-600">{Number(log.amount).toLocaleString("tg-TJ")} {log.currency ?? "TJS"}</p>
                    <p className="text-[11px] text-gray-400">{format(new Date(log.payment_date), "dd.MM.yyyy")} · {METHOD_LABEL[log.method] ?? log.method ?? "—"}</p>
                  </div>
                  {log.reference_no && <span className="text-[10px] text-gray-400 font-mono bg-gray-100 px-2 py-0.5 rounded">{log.reference_no}</span>}
                </div>
              ))
            )}
          </div>
          {historyLogs.length > 0 && (
            <div className="flex justify-between items-center pt-2 border-t border-gray-100">
              <span className="text-xs text-gray-400">{historyLogs.length} та пардохт</span>
              <span className="text-sm font-bold text-gray-800">
                Ҷамъ: {historyLogs.reduce((s: number, l: any) => s + Number(l.amount), 0).toLocaleString("tg-TJ")} TJS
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
