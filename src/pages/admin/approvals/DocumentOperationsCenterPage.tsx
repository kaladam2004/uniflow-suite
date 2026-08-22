/**
 * DocumentOperationsCenterPage — Document & Approval Operations Center
 * (/super-admin/approvals). Забони визуалӣ бо Rector Executive Document &
 * Approval Center (/rector/orders) як аст (header pill, tab pills, chip
 * grid, list rows, OfficialDocumentCard дар саҳифаи алоҳида) — вале доираи
 * ҳуқуқ васеътар аст: Super Admin бар 5 намуди ҳуҷҷат (на танҳо 1) ҳуқуқи
 * воқеии тасдиқ/рад/баргардонӣ дорад (санҷидашуда бо RLS, дар decisionConfig.ts).
 *
 * Ҳар ҳуҷҷат ҳамеша дар саҳифаи алоҳидаи Document Viewer кушода мешавад
 * (навигатсия, на popup ва на split-pane) — тибқи талаби возеҳ: "ҳар
 * ҳуҷҷат ҳамчун санади расмӣ, на form".
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Inbox, ClipboardList } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PRIMARY } from "@/lib/documentDesign";
import type { AppRole } from "@/contexts/AuthContext";
import { useAllDocuments } from "@/pages/rector/documents/useAllDocuments";
import { DOC_SOURCES, DocType, STATUS_LABEL, STATUS_TONE, STATUS_STYLE, fmtDate } from "@/pages/rector/documents/shared";
import { useApprovalQueue } from "./useApprovalQueue";
import {
  Source, SRC, SRC_TO_DOCTYPE, STATUS_LABEL as QUEUE_STATUS_LABEL, TONE_STYLE,
  AMBER, EMERALD, ROSE, BLUE, fmtDate as fmtDateQueue, ROLE_FILTER_ORDER, ROLE_LABEL_TG, ROLE_TO_SOURCES,
} from "./shared";

type CenterTab = "queue" | "all";

export default function DocumentOperationsCenterPage() {
  const [tab, setTab] = useState<CenterTab>("queue");

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-2" style={{ background: PRIMARY + "1A" }}>
          <ClipboardList className="h-3 w-3" style={{ color: PRIMARY }} />
          <span className="text-[10.5px] font-black uppercase tracking-widest" style={{ color: PRIMARY }}>Document &amp; Approval Operations Center</span>
        </div>
        <h1 className="text-[22px] font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Тасдиқи дархостҳо</h1>
        <p className="text-[12.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Ҳамаи ҳуҷҷатҳои расмии донишгоҳ — идоракунии пурраи навбат, тасдиқ, рад, баргардонӣ ва бойгонӣ
        </p>
      </div>

      <div className="flex items-center gap-1 p-1.5 rounded-2xl w-fit" style={{ background: "hsl(var(--muted)/0.6)", border: "1px solid hsl(var(--border))" }}>
        <TabBtn active={tab === "queue"} onClick={() => setTab("queue")} icon={ClipboardList} label="Дар навбат" />
        <TabBtn active={tab === "all"} onClick={() => setTab("all")} icon={Inbox} label="Ҳамаи ҳуҷҷатҳо" />
      </div>

      {tab === "queue" && <QueueTab />}
      {tab === "all" && <AllDocumentsTab />}
    </div>
  );
}

function TabBtn({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: React.ElementType; label: string }) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold transition-all"
      style={active ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 6px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>
      <Icon className="h-3.5 w-3.5" />{label}
    </button>
  );
}

/* ══════════════════════════════════════════════════════════ Дар навбат ══ */
function QueueTab() {
  const navigate = useNavigate();
  const { allItems, isLoading } = useApprovalQueue();
  const [search, setSearch] = useState("");
  const [normFilter, setNormFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [roleFilter, setRoleFilter] = useState<AppRole | "all">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const roleSources = roleFilter === "all" ? null : (ROLE_TO_SOURCES[roleFilter] ?? []);
    return allItems.filter(it => {
      const mSearch = !q || it.title.toLowerCase().includes(q) || it.submitter.toLowerCase().includes(q) || (it.faculty ?? "").toLowerCase().includes(q);
      const mNorm = normFilter === "all" || it.norm === normFilter;
      const mRole = !roleSources || roleSources.includes(it.src);
      return mSearch && mNorm && mRole;
    });
  }, [allItems, search, normFilter, roleFilter]);

  const counts = useMemo(() => ({
    pending: allItems.filter(i => i.norm === "pending").length,
    approved: allItems.filter(i => i.norm === "approved").length,
    rejected: allItems.filter(i => i.norm === "rejected").length,
    all: allItems.length,
  }), [allItems]);

  const roleCounts = useMemo(() => {
    const m = new Map<AppRole, number>();
    for (const role of ROLE_FILTER_ORDER) {
      const srcs = ROLE_TO_SOURCES[role] ?? [];
      const n = allItems.filter(it => (normFilter === "all" || it.norm === normFilter) && srcs.includes(it.src)).length;
      m.set(role, n);
    }
    return m;
  }, [allItems, normFilter]);

  const openItem = (src: Source, id: string) => navigate(`/super-admin/documents/${SRC_TO_DOCTYPE[src]}/${id}`);

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-14 w-full rounded-2xl" /><Skeleton className="h-96 w-full rounded-2xl" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 p-1 rounded-2xl w-fit" style={{ background: "hsl(var(--muted)/0.6)", border: "1px solid hsl(var(--border))" }}>
        {([
          { val: "all", label: "Ҳама", color: BLUE },
          { val: "approved", label: "Тасдиқ", color: EMERALD },
          { val: "rejected", label: "Рад", color: ROSE },
          { val: "pending", label: "Интизор", color: AMBER },
        ] as const).map(t => (
          <button key={t.val} onClick={() => setNormFilter(t.val)} className="px-3.5 py-1.5 rounded-xl text-[11.5px] font-semibold transition-all"
            style={normFilter === t.val ? { background: "hsl(var(--card))", color: t.color, boxShadow: "0 1px 6px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>
            {t.label}{counts[t.val] > 0 && <span className="ml-1 text-[9.5px] opacity-60">{counts[t.val]}</span>}
          </button>
        ))}
      </div>

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Сохтори ташкилотӣ — масъулини қарор</p>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => setRoleFilter("all")}
            className="flex-shrink-0 text-[11px] font-semibold px-3 py-1.5 rounded-xl transition-all"
            style={roleFilter === "all" ? { background: "hsl(var(--foreground))", color: "hsl(var(--background))" } : { color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
            Ҳама нақшҳо
          </button>
          {ROLE_FILTER_ORDER.map(role => {
            const active = roleFilter === role;
            const count = roleCounts.get(role) ?? 0;
            return (
              <button key={role} onClick={() => setRoleFilter(active ? "all" : role)}
                className="flex-shrink-0 flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-xl transition-all"
                style={active ? { background: PRIMARY + "1E", color: PRIMARY, border: `1px solid ${PRIMARY}45` } : { color: count > 0 ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground)/0.55)", border: "1px solid hsl(var(--border))" }}>
                {ROLE_LABEL_TG[role]}<span className="text-[9.5px] opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ дар навбат..."
              className="w-full h-9 pl-9 pr-3 text-[12.5px] rounded-lg" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} дархост</span>
        </div>
        <div className="p-3 space-y-1 max-h-[600px] overflow-y-auto custom-scrollbar">
          {filtered.length === 0 ? (
            <p className="text-center py-10 text-[12.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>
              {normFilter === "pending" ? "Ҳамаи дархостҳо баррасӣ шуданд 🎉" : "Дархост ёфт нашуд"}
            </p>
          ) : filtered.map(it => {
            const meta = SRC[it.src];
            const label = QUEUE_STATUS_LABEL[it.rawStatus] ?? it.rawStatus;
            const ss = TONE_STYLE[it.norm];
            const overdue = it.norm === "pending" && it.slaHoursLeft < 0;
            return (
              <div key={`${it.src}-${it.id}`} onClick={() => openItem(it.src, it.id)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.5)]">
                <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                  <AvatarFallback className="rounded-xl" style={{ background: meta.color + "18" }}>
                    <meta.icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{it.title}</p>
                  <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {it.submitter}{it.faculty ? ` · ${it.faculty}` : ""} · {fmtDateQueue(it.createdAt)}
                  </p>
                </div>
                {it.norm === "pending" && overdue && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: ROSE + "18", color: ROSE }}>SLA гузашт</span>
                )}
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: meta.color + "18", color: meta.color }}>{meta.label}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0 hidden sm:inline-block" style={{ background: ss.bg, color: ss.color }}>{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════ Ҳамаи ҳуҷҷатҳо ══ */
function AllDocumentsTab() {
  const navigate = useNavigate();
  const { items, isLoading } = useAllDocuments();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<DocType | "all">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(it => {
      const mSearch = !q || it.title.toLowerCase().includes(q) || it.subtitle.toLowerCase().includes(q) || (it.facultyName ?? "").toLowerCase().includes(q);
      const mType = typeFilter === "all" || it.type === typeFilter;
      return mSearch && mType;
    });
  }, [items, search, typeFilter]);

  const typeCounts = useMemo(() => {
    const m = new Map<DocType, number>();
    items.forEach(it => m.set(it.type, (m.get(it.type) ?? 0) + 1));
    return m;
  }, [items]);

  const openItem = (type: DocType, id: string) => navigate(`/super-admin/documents/${type}/${id}`);

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-14 w-full rounded-2xl" /><Skeleton className="h-96 w-full rounded-2xl" /></div>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {(Object.keys(DOC_SOURCES) as DocType[]).map(t => {
          const meta = DOC_SOURCES[t];
          const count = typeCounts.get(t) ?? 0;
          const active = typeFilter === t;
          return (
            <button key={t} onClick={() => setTypeFilter(active ? "all" : t)}
              className="flex flex-col gap-1.5 p-3 rounded-xl text-left transition-transform hover:-translate-y-0.5"
              style={{ background: active ? meta.bg : "hsl(var(--card))", border: `1px solid ${active ? meta.color + "50" : "hsl(var(--border))"}` }}>
              <meta.icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
              <div>
                <p className="text-[16px] font-black tabular-nums leading-none" style={{ color: meta.color }}>{count}</p>
                <p className="text-[9.5px] mt-1 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{meta.labelPlural}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ дар ҳамаи ҳуҷҷатҳо..."
              className="w-full h-9 pl-9 pr-3 text-[12.5px] rounded-lg" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <Select value={typeFilter} onValueChange={v => setTypeFilter(v as DocType | "all")}>
            <SelectTrigger className="h-9 w-44 rounded-lg text-[12px]"><SelectValue placeholder="Намуд" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама намудҳо</SelectItem>
              {(Object.keys(DOC_SOURCES) as DocType[]).map(t => <SelectItem key={t} value={t}>{DOC_SOURCES[t].labelPlural}</SelectItem>)}
            </SelectContent>
          </Select>
          <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} ҳуҷҷат</span>
        </div>
        <div className="p-3 space-y-1 max-h-[600px] overflow-y-auto custom-scrollbar">
          {filtered.length === 0 ? (
            <p className="text-center py-10 text-[12.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷҷат ёфт нашуд</p>
          ) : filtered.map(it => {
            const meta = DOC_SOURCES[it.type];
            const label = STATUS_LABEL[it.type]?.[it.status] ?? it.status;
            const tone = STATUS_TONE[it.status] ?? "neutral";
            const ss = STATUS_STYLE[tone];
            return (
              <div key={`${it.type}-${it.id}`} onClick={() => openItem(it.type, it.id)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.5)]">
                <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                  <AvatarFallback className="rounded-xl" style={{ background: meta.bg }}>
                    <meta.icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{it.title}</p>
                  <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {it.subtitle}{it.facultyName ? ` · ${it.facultyName}` : ""} · {fmtDate(it.createdAt)}
                  </p>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: meta.bg, color: meta.color }}>{meta.label}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0 hidden sm:inline-block" style={{ background: ss.bg, color: ss.color }}>{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
