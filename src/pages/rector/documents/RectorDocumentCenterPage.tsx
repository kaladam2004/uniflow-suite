/**
 * RectorDocumentCenterPage — Executive Document & Approval Center.
 *
 * Ду намуди дастрасии воқеӣ (RLS-и зинда, санҷидашуда бевосита бо REST):
 *  1) "Ҳамаи ҳуҷҷатҳо" — 7 манбаи воқеӣ (фармон, силлабус, аризаи хобгоҳ,
 *     пешниҳоди китоб, нақшаи таълимӣ, шартнома, эълон) — танҳо мушоҳида.
 *  2) "Дар интизори қарори ман" — танҳо Нақшаҳои таълимӣ (curriculum_plans),
 *     зеро ин ЯГОНА намуде мебошад, ки cp_modify RLS ба Ректор ҳуқуқи
 *     воқеии тасдиқ/рад медиҳад. Фарқият дар UI сохта нест — воқеан
 *     дар сатҳи RLS enforce шудааст.
 *  3) "Фармонҳо" — маркази пешинаи амиқи назорати фармонҳо (бетағйир).
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Inbox, ClipboardList, ScrollText, Building2 } from "lucide-react";
import RectorOrdersPage from "../RectorOrdersPage";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAllDocuments } from "./useAllDocuments";
import { DOC_SOURCES, DocType, STATUS_LABEL, STATUS_TONE, STATUS_STYLE, PRIMARY, fmtDate } from "./shared";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type CenterTab = "orders" | "all" | "decisions";

export default function RectorDocumentCenterPage() {
  const [tab, setTab] = useState<CenterTab>("all");

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-2" style={{ background: "hsl(243 75% 59% / 0.1)" }}>
          <ClipboardList className="h-3 w-3" style={{ color: PRIMARY }} />
          <span className="text-[10.5px] font-black uppercase tracking-widest" style={{ color: PRIMARY }}>Executive Document &amp; Approval Center</span>
        </div>
        <h1 className="text-[22px] font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҳуҷҷатҳо ва тасдиқот</h1>
        <p className="text-[12.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Ҳамаи ҳуҷҷатҳои расмии донишгоҳ — мушоҳида ва пайгирӣ; қарор танҳо дар доираи ҳуқуқи воқеии RLS
        </p>
      </div>

      <div className="flex items-center gap-1 p-1.5 rounded-2xl w-fit" style={{ background: "hsl(var(--muted)/0.6)", border: "1px solid hsl(var(--border))" }}>
        <TabBtn active={tab === "orders"} onClick={() => setTab("orders")} icon={ScrollText} label="Фармонҳо (тафсилӣ)" />
        <TabBtn active={tab === "decisions"} onClick={() => setTab("decisions")} icon={ClipboardList} label="Дар интизори қарори ман" />
        <TabBtn active={tab === "all"} onClick={() => setTab("all")} icon={Inbox} label="Ҳамаи ҳуҷҷатҳо" />
      </div>

      {tab === "orders" && <RectorOrdersPage />}
      {tab === "all" && <AllDocumentsTab />}
      {tab === "decisions" && <DecisionsTab />}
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

  const openItem = (type: DocType, id: string) => {
    navigate(type === "order" ? `/rector/orders/${id}` : `/rector/documents/${type}/${id}`);
  };

  if (isLoading) {
    return <div className="space-y-3"><Skeleton className="h-14 w-full rounded-2xl" /><Skeleton className="h-96 w-full rounded-2xl" /></div>;
  }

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

/* ══════════════════════════════════════════════════ Дар интизори қарори ман ══ */
function DecisionsTab() {
  const navigate = useNavigate();
  const { items, isLoading } = useAllDocuments();

  const pending = useMemo(() => items.filter(it => it.type === "curriculum_plan" && it.status === "draft"), [items]);
  const decided = useMemo(() => items.filter(it => it.type === "curriculum_plan" && it.status !== "draft"), [items]);

  if (isLoading) return <Skeleton className="h-96 w-full rounded-2xl" />;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: "hsl(243 75% 59% / 0.06)", border: "1px solid hsl(243 75% 59% / 0.2)" }}>
        <ClipboardList className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: PRIMARY }} />
        <p className="text-[12px] leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>
          Мутобиқи RLS-и воқеии система, Ректор танҳо ба <b>Нақшаҳои таълимӣ</b> ҳуқуқи расмии тасдиқ/рад дорад.
          Дигар намудҳои ҳуҷҷат (фармон, силлабус, ариза, шартнома...) дар "Ҳамаи ҳуҷҷатҳо" барои мушоҳида дастрасанд,
          вале қарори онҳо ба ӯҳдаи мақомоти дигар (Регистратор, Декан, Мудири хобгоҳ ва ғ.) аст.
        </p>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <ClipboardList className="h-4 w-4" style={{ color: "hsl(38 92% 40%)" }} />
          <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Дар интизори қарори ман</h3>
          <span className="text-[10px] font-bold px-1.5 rounded-md" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 92% 40%)" }}>{pending.length}</span>
        </div>
        <div className="p-3">
          {pending.length === 0 ? (
            <p className="text-center py-10 text-[12.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳама нақшаҳои таълимӣ тасдиқ шудаанд 🎉</p>
          ) : (
            <div className="space-y-1.5">
              {pending.map(it => (
                <div key={it.id} onClick={() => navigate(`/rector/documents/curriculum_plan/${it.id}`)}
                  className="flex items-center gap-3 px-3 py-3 rounded-xl cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.5)]" style={{ border: "1px solid hsl(38 92% 50% / 0.25)", background: "hsl(38 92% 50% / 0.04)" }}>
                  <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                    <AvatarFallback className="rounded-xl" style={{ background: "hsl(160 84% 39% / 0.12)" }}>
                      <Building2 className="h-3.5 w-3.5" style={{ color: "hsl(160 84% 39%)" }} />
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{it.title}</p>
                    <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{it.facultyName ?? "—"} · {fmtDate(it.createdAt)}</p>
                  </div>
                  <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-lg" style={{ background: "hsl(38 92% 50% / 0.15)", color: "hsl(38 92% 40%)" }}>Баррасӣ кун →</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {decided.length > 0 && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <h3 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Қарорҳои қаблии ман</h3>
          </div>
          <div className="p-3 space-y-1">
            {decided.slice(0, 10).map(it => {
              const label = STATUS_LABEL.curriculum_plan[it.status] ?? it.status;
              const tone = STATUS_TONE[it.status] ?? "neutral";
              const ss = STATUS_STYLE[tone];
              return (
                <div key={it.id} onClick={() => navigate(`/rector/documents/curriculum_plan/${it.id}`)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]">
                  <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: ss.color }} />
                  <p className="text-[11.5px] flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{it.title}</p>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: ss.bg, color: ss.color }}>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
