import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Clock, AlertCircle, Search, Inbox, TrendingUp,
  LayoutGrid, ShieldCheck, History, CalendarDays,
  Receipt, Wallet, FileCheck, ExternalLink, Download,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

interface ContractRow {
  id: string; amount: number; paid_amount: number; balance_amount: number;
  status: string; contract_number: string | null; file_url: string | null;
  created_at: string; updated_at: string | null;
  student: { profile: { first_name: string | null; last_name: string | null } | null; group: { name: string } | null } | null;
}
interface RatingRow {
  id: string; score: number; kind: string; created_at: string;
  student: { profile: { first_name: string | null; last_name: string | null } | null; group: { name: string } | null } | null;
  subject: { name_tg: string } | null;
}

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string }> = {
  verified:      { label: "Тасдиқшуда",  bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  paid:          { label: "Пардохтшуда", bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  submitted:     { label: "Дар интизорӣ", bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)"  },
  rejected:      { label: "Радшуда",      bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)"   },
  pending:       { label: "Баррасӣ",      bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  not_submitted: { label: "Лоиҳа",        bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return <tr><td colSpan={colSpan} className="py-14 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{text}</td></tr>;
}

export default function DeanContractsPage() {
  const { roles } = useAuth();
  const qc = useQueryClient();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [activeTab, setActiveTab] = useState("pending-contracts");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<ContractRow | null>(null);

  const { data: allContracts = [], isLoading: loadingAll } = useQuery({
    queryKey: ["dean-contracts-all", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("id, amount, paid_amount, balance_amount, status, contract_number, file_url, created_at, updated_at, student:students!inner(faculty_id, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name))")
        .eq("student.faculty_id", facultyId!).order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as ContractRow[];
    },
  });

  const { data: pendingRatings = [], isLoading: loadingRatings } = useQuery({
    queryKey: ["dean-approvals-ratings", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ratings")
        .select("id, score, kind, created_at, student:students!inner(faculty_id, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name)), subject:subjects(name_tg)")
        .eq("student.faculty_id", facultyId!).eq("is_locked", false).order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as RatingRow[];
    },
  });

  const updateContractStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "verified" | "rejected" }) => {
      const { error } = await supabase.from("student_contracts").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["dean-contracts-all"] });
      toast.success(vars.status === "verified" ? "Шартнома тасдиқ шуд" : "Шартнома рад шуд");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const approveRating = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ratings").update({ is_locked: true, locked_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dean-approvals-ratings"] }); toast.success("Рейтинг тасдиқ шуд"); },
    onError: (err: Error) => toast.error(err.message),
  });

  const filteredContracts = useMemo(() => allContracts.filter((c) => {
    const matchesSearch = `${c.student?.profile?.first_name} ${c.student?.profile?.last_name} ${c.contract_number}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (statusFilter === "all" || c.status === statusFilter);
  }), [allContracts, search, statusFilter]);

  const pendingContracts = useMemo(() => allContracts.filter((c) => c.status === "submitted" || c.status === "pending"), [allContracts]);
  const historyContracts = useMemo(() => allContracts.filter((c) => c.status === "verified" || c.status === "rejected" || c.status === "paid"), [allContracts]);

  const stats = useMemo(() => ({
    total: allContracts.length,
    pending: pendingContracts.length + pendingRatings.length,
    paid: allContracts.filter((c) => c.status === "paid" || c.status === "verified").length,
    debt: allContracts.filter((c) => Number(c.balance_amount) > 0).length,
  }), [allContracts, pendingContracts, pendingRatings]);

  if (!facultyId) return null;

  return (
    <div className="space-y-5 w-full">

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Шартномаҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Назорати молиявӣ ва тасдиқи ҳуҷҷатҳои академии факултет</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: LayoutGrid, label: "Ҳамагӣ", value: stats.total, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          { icon: Clock, label: "Интизорӣ", value: stats.pending, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { icon: ShieldCheck, label: "Пардохтшуда", value: stats.paid, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: AlertCircle, label: "Бақияи пардохт", value: stats.debt, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
        ].map((s) => (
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

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <TabsTrigger value="pending-contracts" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Барои тасдиқ ({pendingContracts.length})</TabsTrigger>
          <TabsTrigger value="all-contracts" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Ҳама ({allContracts.length})</TabsTrigger>
          <TabsTrigger value="history" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Таърих ({historyContracts.length})</TabsTrigger>
          <TabsTrigger value="ratings" className="px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">Рейтингҳо ({pendingRatings.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending-contracts" className="mt-5">
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(38 92% 50% / 0.12)" }}><Inbox className="h-4.5 w-4.5" style={{ color: "hsl(38 84% 38%)" }} /></div>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Интизори тасдиқ</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead><tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>№ Шартнома</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Маблағ</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-right" style={{ color: "hsl(var(--muted-foreground))" }}>Амал</th>
                </tr></thead>
                <tbody>
                  {loadingAll ? Array.from({ length: 3 }).map((_, i) => <tr key={i}><td colSpan={4} className="p-4"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>)
                  : pendingContracts.length === 0 ? <EmptyRow colSpan={4} text="Шартномаи дар интизор нест" />
                  : pendingContracts.map((r) => (
                    <tr key={r.id} className="cursor-pointer" style={{ borderBottom: "1px solid hsl(var(--border))" }} onClick={() => setSelected(r)}
                      onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = ""; }}>
                      <td className="p-4">
                        <p className="font-semibold text-[13.5px]" style={{ color: "hsl(var(--foreground))" }}>{r.student?.profile?.last_name} {r.student?.profile?.first_name}</p>
                        <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳи {r.student?.group?.name ?? "—"}</p>
                      </td>
                      <td className="p-4 text-center text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.contract_number || "—"}</td>
                      <td className="p-4 text-center text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{Number(r.amount).toLocaleString()} TJS</td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" className="h-8 px-3 rounded-lg text-[11px]" onClick={() => updateContractStatus.mutate({ id: r.id, status: "verified" })} disabled={updateContractStatus.isPending}>Тасдиқ</Button>
                          <Button size="sm" variant="ghost" className="h-8 px-3 rounded-lg text-[11px]" style={{ color: "hsl(0 72% 44%)" }} onClick={() => updateContractStatus.mutate({ id: r.id, status: "rejected" })} disabled={updateContractStatus.isPending}>Рад</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="all-contracts" className="mt-5 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
                <input type="text" placeholder="Ҷустуҷӯ..." value={search} onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-[180px] rounded-xl text-[12.5px]"><SelectValue placeholder="Ҳолат" /></SelectTrigger>
              <SelectContent><SelectItem value="all">Ҳама</SelectItem>{Object.entries(STATUS_STYLE).map(([v, s]) => <SelectItem key={v} value={v}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}><LayoutGrid className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} /></div>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Рӯйхати умумии шартномаҳо</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead><tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Маблағ</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Бақия</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-right" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                </tr></thead>
                <tbody>
                  {loadingAll ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={4} className="p-4"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>)
                  : filteredContracts.length === 0 ? <EmptyRow colSpan={4} text="Шартнома ёфт нашуд" />
                  : filteredContracts.map((r) => {
                    const st = STATUS_STYLE[r.status] ?? { label: r.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
                    return (
                      <tr key={r.id} className="cursor-pointer" style={{ borderBottom: "1px solid hsl(var(--border))" }} onClick={() => setSelected(r)}
                        onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = ""; }}>
                        <td className="p-4">
                          <p className="font-semibold text-[13.5px]" style={{ color: "hsl(var(--foreground))" }}>{r.student?.profile?.last_name} {r.student?.profile?.first_name}</p>
                          <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>№ {r.contract_number || "—"}</p>
                        </td>
                        <td className="p-4 text-center text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{Number(r.amount).toLocaleString()} TJS</td>
                        <td className="p-4 text-center text-[12.5px] font-bold tabular-nums" style={{ color: Number(r.balance_amount) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>{Number(r.balance_amount).toLocaleString()}</td>
                        <td className="p-4 text-right"><span className="inline-flex text-[10.5px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg" style={{ background: st.bg, color: st.color }}>{st.label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-5">
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}><History className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} /></div>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърихи қарорҳо</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead><tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Сана</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>№ Шартнома</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-right" style={{ color: "hsl(var(--muted-foreground))" }}>Қарор</th>
                </tr></thead>
                <tbody>
                  {loadingAll ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={4} className="p-4"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>)
                  : historyContracts.length === 0 ? <EmptyRow colSpan={4} text="Таърих холӣ аст" />
                  : historyContracts.map((r) => {
                    const st = STATUS_STYLE[r.status] ?? { label: r.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
                    return (
                      <tr key={r.id} className="cursor-pointer" style={{ borderBottom: "1px solid hsl(var(--border))" }} onClick={() => setSelected(r)}
                        onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = ""; }}>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <CalendarDays className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                            <span className="text-[11.5px] font-semibold tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{r.updated_at ? new Date(r.updated_at).toLocaleDateString("tg-TJ") : "—"}</span>
                          </div>
                        </td>
                        <td className="p-4 font-semibold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{r.student?.profile?.last_name} {r.student?.profile?.first_name}</td>
                        <td className="p-4 text-center text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{r.contract_number || "—"}</td>
                        <td className="p-4 text-right"><span className="inline-flex text-[10.5px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg" style={{ background: st.bg, color: st.color }}>{st.label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="ratings" className="mt-5">
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: "hsl(258 83% 58% / 0.12)" }}><TrendingUp className="h-4.5 w-4.5" style={{ color: "hsl(258 76% 50%)" }} /></div>
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Рейтингҳои интизорӣ</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead><tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Фан</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Хол</th>
                  <th className="p-4 text-[10px] font-semibold uppercase tracking-widest text-right" style={{ color: "hsl(var(--muted-foreground))" }}>Амал</th>
                </tr></thead>
                <tbody>
                  {loadingRatings ? Array.from({ length: 3 }).map((_, i) => <tr key={i}><td colSpan={4} className="p-4"><Skeleton className="h-10 w-full rounded-xl" /></td></tr>)
                  : pendingRatings.length === 0 ? <EmptyRow colSpan={4} text="Рейтинги интизорӣ нест" />
                  : pendingRatings.map((r) => (
                    <tr key={r.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                      <td className="p-4">
                        <p className="font-semibold text-[13.5px]" style={{ color: "hsl(var(--foreground))" }}>{r.student?.profile?.last_name} {r.student?.profile?.first_name}</p>
                        <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳи {r.student?.group?.name ?? "—"}</p>
                      </td>
                      <td className="p-4 text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.subject?.name_tg}</td>
                      <td className="p-4 text-center text-[12.5px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{r.score}</td>
                      <td className="p-4 text-right"><Button size="sm" className="h-8 px-4 rounded-lg text-[11px]" onClick={() => approveRating.mutate(r.id)} disabled={approveRating.isPending}>Тасдиқ</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          {selected && (() => {
            const st = STATUS_STYLE[selected.status] ?? { label: selected.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
            const name = `${selected.student?.profile?.last_name ?? ""} ${selected.student?.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
            const isPending = selected.status === "submitted" || selected.status === "pending";
            return (
              <>
                <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                      <Receipt className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
                    </div>
                    <div>
                      <DialogTitle className="text-[15px] font-bold">{name}</DialogTitle>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>№ {selected.contract_number ?? "таъин нашудааст"} · Гурӯҳи {selected.student?.group?.name ?? "—"}</p>
                    </div>
                  </div>
                </DialogHeader>
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 py-3" style={{ borderTop: "1px solid hsl(var(--border))", borderBottom: "1px solid hsl(var(--border))" }}>
                    <div>
                      <p className="text-[9.5px] font-semibold uppercase tracking-widest flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><Wallet className="h-3 w-3" />Маблағ</p>
                      <p className="text-[14px] font-bold tabular-nums mt-1" style={{ color: "hsl(var(--foreground))" }}>{Number(selected.amount).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-semibold uppercase tracking-widest flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><FileCheck className="h-3 w-3" />Пардохт</p>
                      <p className="text-[14px] font-bold tabular-nums mt-1" style={{ color: "hsl(160 68% 30%)" }}>{Number(selected.paid_amount).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[9.5px] font-semibold uppercase tracking-widest flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><AlertCircle className="h-3 w-3" />Бақия</p>
                      <p className="text-[14px] font-bold tabular-nums mt-1" style={{ color: Number(selected.balance_amount) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--foreground))" }}>{Number(selected.balance_amount).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи сабт</span>
                    <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{new Date(selected.created_at).toLocaleDateString("tg-TJ")}</span>
                  </div>
                  {selected.file_url && (
                    <a href={selected.file_url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-colors hover:bg-[hsl(var(--accent)/0.5)]" style={{ background: "hsl(var(--muted)/0.5)" }}>
                      <span className="text-[12px] font-medium flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><ExternalLink className="h-3.5 w-3.5" />Ҳуҷҷати шартнома</span>
                      <Download className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(258 76% 50%)" }} />
                    </a>
                  )}
                  {isPending && (
                    <div className="flex gap-2 pt-1">
                      <Button className="flex-1 h-9 rounded-xl text-[12.5px]" onClick={() => { updateContractStatus.mutate({ id: selected.id, status: "verified" }); setSelected(null); }} disabled={updateContractStatus.isPending}>Тасдиқ</Button>
                      <Button variant="outline" className="flex-1 h-9 rounded-xl text-[12.5px]" style={{ color: "hsl(0 72% 44%)" }} onClick={() => { updateContractStatus.mutate({ id: selected.id, status: "rejected" }); setSelected(null); }} disabled={updateContractStatus.isPending}>Рад</Button>
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
