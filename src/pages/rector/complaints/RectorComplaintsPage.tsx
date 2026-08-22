import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MessageSquareWarning, Search, Paperclip } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useRectorComplaintsData, daysSince, type ComplaintRow } from "./useRectorComplaintsData";
import ComplaintDetailDialog from "./ComplaintDetailDialog";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";
const AGING_WARN = 3, AGING_CRITICAL = 7;

const CATEGORY_LABEL: Record<string, string> = { academic: "Академӣ", dormitory: "Хобгоҳ", library: "Китобхона", discipline: "Интизом", other: "Дигар" };
const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  submitted: { label: "Пешниҳодшуда", tone: PRIMARY }, in_review: { label: "Дар баррасӣ", tone: WARN },
  resolved: { label: "Ҳалшуда", tone: GOOD }, rejected: { label: "Радшуда", tone: BAD },
};

function StatTile({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl p-3.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <p className="text-[10px] font-semibold mb-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
      <p className="text-[19px] font-black leading-none" style={{ color: tone ?? "hsl(var(--foreground))" }}>{value}</p>
    </div>
  );
}

export default function RectorComplaintsPage() {
  const [searchParams] = useSearchParams();
  const d = useRectorComplaintsData();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<ComplaintRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    const cat = searchParams.get("category");
    if (cat) setCategoryFilter(cat);
  }, [searchParams]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return d.complaints
      .filter(c => categoryFilter === "all" || c.category === categoryFilter)
      .filter(c => statusFilter === "all" || c.status === statusFilter)
      .filter(c => !q || `${c.subject} ${c.description}`.toLowerCase().includes(q));
  }, [d.complaints, search, categoryFilter, statusFilter]);

  const openComplaint = (c: ComplaintRow) => { setSelected(c); setDetailOpen(true); };

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Назорат</p>
        <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
          <MessageSquareWarning className="h-5 w-5" style={{ color: PRIMARY }} />Маркази шикоятҳо
        </h1>
        <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳар шикоятро пурра кушоед, масъул таъин кунед, риштаи ҷавобро бинед — триажи амалиётӣ дар ихтиёри воҳиди дахлдор мемонад</p>
      </div>

      {d.isLoading ? <div className="grid grid-cols-2 md:grid-cols-5 gap-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div> : (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <StatTile label="Ҳамагӣ" value={d.complaints.length} />
          <StatTile label="Ҳалнашуда" value={d.unresolved.length} tone={d.unresolved.length > 0 ? WARN : GOOD} />
          <StatTile label="Гузашта аз мӯҳлат (SLA)" value={d.overdue.length} tone={d.overdue.length > 0 ? BAD : GOOD} />
          <StatTile label="Мӯҳлат то 48 соат" value={d.dueSoon.length} tone={d.dueSoon.length > 0 ? WARN : GOOD} />
          <StatTile label="Категорияи бартарӣ" value={CATEGORY_LABEL[d.categoryBreakdown[0]?.[0]] ?? "—"} />
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ..." className="w-full h-9 pl-8 pr-3 rounded-lg text-[12.5px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-9 rounded-lg text-[12px] w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама категория</SelectItem>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 rounded-lg text-[12px] w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама ҳолат</SelectItem>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {d.isLoading ? (
          <div className="p-4 space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
        ) : filtered.length === 0 ? (
          <p className="text-center py-14 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {d.complaints.length === 0 ? "Шикоят сабт нашудааст ё миграцияи complaints_module ҳанӯз татбиқ нашудааст" : "Шикоят ёфт нашуд"}
          </p>
        ) : (
          <div className="max-h-[560px] overflow-y-auto">
            {filtered.map((c, i) => {
              const s = STATUS_LABEL[c.status] ?? { label: c.status, tone: "hsl(var(--muted-foreground))" };
              const name = d.personName(c.submitter_id) ?? "—";
              const age = daysSince(c.created_at);
              const isOpen = c.status === "submitted" || c.status === "in_review";
              const overdue = isOpen && c.due_date && new Date(c.due_date) < new Date();
              return (
                <button key={c.id} onClick={() => openComplaint(c)} className="w-full text-left px-4 py-3 hover:bg-[hsl(var(--accent)/0.4)] transition-colors" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-semibold truncate flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}>
                        {c.subject}{c.attachment_url && <Paperclip className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />}
                      </p>
                      <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{name} · {CATEGORY_LABEL[c.category] ?? c.category}{d.personName(c.assigned_to) ? ` · ${d.personName(c.assigned_to)}` : ""}</p>
                    </div>
                    {isOpen && age >= AGING_WARN && (
                      <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: (overdue || age >= AGING_CRITICAL ? BAD : WARN) + "18", color: overdue || age >= AGING_CRITICAL ? BAD : WARN }}>{age} рӯз</span>
                    )}
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: s.tone + "18", color: s.tone }}>{s.label}</span>
                  </div>
                  <p className="text-[11px] mt-1 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{c.description}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <ComplaintDetailDialog
        open={detailOpen} onOpenChange={setDetailOpen} complaint={selected} personName={d.personName}
        candidates={selected ? d.candidatesForCategory(selected.category) : []}
        assignBusy={d.assignHandler.isPending} statusBusy={d.updateStatus.isPending} noteBusy={d.addInternalNote.isPending}
        onAssign={(userId) => { if (!selected) return; d.assignHandler.mutate({ id: selected.id, userId }, { onSuccess: () => { toast.success("Масъул таъин шуд"); setSelected(s => s ? { ...s, assigned_to: userId } : s); } }); }}
        onStatusChange={(status) => { if (!selected) return; d.updateStatus.mutate({ id: selected.id, status }, { onSuccess: () => { toast.success("Ҳолат навсозӣ шуд"); setSelected(s => s ? { ...s, status } : s); } }); }}
        onAddNote={(body) => { if (!selected) return; d.addInternalNote.mutate({ complaintId: selected.id, body }, { onSuccess: () => toast.success("Қайд илова шуд"), onError: (e: Error) => toast.error(e.message) }); }}
      />
    </div>
  );
}
