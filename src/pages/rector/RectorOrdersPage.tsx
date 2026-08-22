/**
 * RectorOrdersPage — Маркази назорати фармонҳои расмӣ (100% read-only).
 *
 * Заминаи воқеӣ: RLS-и ҷадвали student_orders ("so_modify") танҳо ба
 * super_admin ва registrar иҷозати навишт медиҳад — Ректор ҳеҷ гоҳ
 * ҳуқуқи тағйир додани фармонро дар система надорад (санҷида шуд аз рӯи
 * migration-и воқеӣ). Ин саҳифа маркази пурраи назорат аст: воронаи
 * ҳолат (draft→issued→executed), консентратсияи хатар аз рӯи факултет
 * ва гурӯҳ, фармонҳои дар интизори кӯҳнашуда (aging/SLA), тамоюли вақт.
 *
 * Кушодани фармони алоҳида дигар popup нест — ба Official Order Viewer-и
 * ҷудогона мебарад (/rector/orders/:orderId): ҳуҷҷати расмии A4 бо матни
 * фармон, имзо, ҷои муҳр, QR ва Таърих/Замима/Гузариш — на card.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  FileText, Search, Clock, ScrollText, UserX, Building2,
  AlertTriangle, CheckCircle2, Eye, ExternalLink, X, TrendingUp, Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer,
} from "recharts";
import { initials } from "@/lib/utils";
import {
  OrderRow, StudentLite, FacultyLite, GroupLite,
  ORDER_TYPE_META, STATUS_META, STATUS_STYLE, AGING_WARN, AGING_CRITICAL, PRIMARY,
  daysSince, fmtDate, monthKey, MONTH_LABEL,
} from "./orders/shared";

export default function RectorOrdersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [facultyFilter, setFacultyFilter] = useState<string>("all");

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["rector-orders"],
    queryFn: async (): Promise<OrderRow[]> => {
      const { data, error } = await supabase
        .from("student_orders")
        .select("id, order_number, order_type, status, order_date, effective_date, reason, notes, created_at, updated_at, issued_at, created_by, issued_by, file_url, student_id")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(5000);
      if (error) throw error;
      return (data ?? []) as OrderRow[];
    },
  });

  const { data: org } = useQuery({
    queryKey: ["rector-orders-org"],
    queryFn: async () => {
      const [{ data: students }, { data: faculties }, { data: groups }] = await Promise.all([
        supabase.from("students").select("id, user_id, student_id_number, group_id, faculty_id, profile:profiles(first_name, last_name, avatar_url)").is("deleted_at", null),
        supabase.from("faculties").select("id, name_tg").is("deleted_at", null).order("name_tg"),
        supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null),
      ]);
      return {
        students: (students ?? []) as unknown as StudentLite[],
        faculties: (faculties ?? []) as FacultyLite[],
        groups: (groups ?? []) as GroupLite[],
      };
    },
  });

  const studentMap = useMemo(() => new Map((org?.students ?? []).map(s => [s.id, s])), [org]);
  const facultyMap = useMemo(() => new Map((org?.faculties ?? []).map(f => [f.id, f])), [org]);
  const groupMap = useMemo(() => new Map((org?.groups ?? []).map(g => [g.id, g])), [org]);

  /* ── Тартиб бо факултет/гурӯҳ, барои иерархия, ҷадвал ва панелҳо ── */
  const enriched = useMemo(() => {
    return orders.map(o => {
      const stu = studentMap.get(o.student_id);
      const fac = stu ? facultyMap.get(stu.faculty_id) : undefined;
      const grp = stu ? groupMap.get(stu.group_id) : undefined;
      return { ...o, stu, fac, grp };
    });
  }, [orders, studentMap, facultyMap, groupMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(o => {
      const mSearch = !q ||
        (o.order_number ?? "").toLowerCase().includes(q) ||
        `${o.stu?.profile?.last_name ?? ""} ${o.stu?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
        (o.stu?.student_id_number ?? "").toLowerCase().includes(q);
      const mType = typeFilter === "all" || o.order_type === typeFilter;
      const mStatus = statusFilter === "all" || o.status === statusFilter;
      const mFaculty = facultyFilter === "all" || o.fac?.id === facultyFilter;
      return mSearch && mType && mStatus && mFaculty;
    });
  }, [enriched, search, typeFilter, statusFilter, facultyFilter]);

  /* ── KPI ва воронаи ҳолат ── */
  const kpi = useMemo(() => {
    const draft = orders.filter(o => o.status === "draft").length;
    const issued = orders.filter(o => o.status === "issued").length;
    const executed = orders.filter(o => o.status === "executed").length;
    const archived = orders.filter(o => o.status === "archived").length;
    const expel = orders.filter(o => o.order_type === "expel").length;
    return { total: orders.length, draft, issued, executed, archived, expel };
  }, [orders]);

  /* ── Намуди фармон ── */
  const typeRank = useMemo(() => {
    const m = new Map<string, number>();
    orders.forEach(o => m.set(o.order_type, (m.get(o.order_type) ?? 0) + 1));
    return [...m.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
  }, [orders]);

  /* ── Консентратсия аз рӯи факултет ── */
  const facultyRank = useMemo(() => {
    const m = new Map<string, { id: string; name: string; total: number; expel: number; draft: number }>();
    enriched.forEach(o => {
      if (!o.fac) return;
      const b = m.get(o.fac.id) ?? { id: o.fac.id, name: o.fac.name_tg, total: 0, expel: 0, draft: 0 };
      b.total++;
      if (o.order_type === "expel") b.expel++;
      if (o.status === "draft") b.draft++;
      m.set(o.fac.id, b);
    });
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [enriched]);

  /* ── Иерархияи амиқтар: консентратсия аз рӯи гурӯҳ (Факултет → Гурӯҳ) ── */
  const groupRank = useMemo(() => {
    const m = new Map<string, { id: string; name: string; facultyName: string; total: number; expel: number }>();
    enriched.forEach(o => {
      if (!o.grp) return;
      const b = m.get(o.grp.id) ?? { id: o.grp.id, name: o.grp.name, facultyName: o.fac?.name_tg ?? "—", total: 0, expel: 0 };
      b.total++;
      if (o.order_type === "expel") b.expel++;
      m.set(o.grp.id, b);
    });
    return [...m.values()].sort((a, b) => b.total - a.total).slice(0, 8);
  }, [enriched]);

  /* ── Фармонҳои кӯҳнашудаи дар интизор (aging/SLA) ── */
  const agingDrafts = useMemo(() => {
    return enriched
      .filter(o => o.status === "draft")
      .map(o => ({ ...o, age: daysSince(o.order_date ?? o.created_at) ?? 0 }))
      .sort((a, b) => b.age - a.age)
      .slice(0, 8);
  }, [enriched]);

  /* ── Тамоюли моҳона (12 моҳи охир) ── */
  const trend = useMemo(() => {
    const now = new Date();
    const buckets = new Map<string, number>();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, 0);
    }
    orders.forEach(o => {
      // order_date — санаи воқеии фармон, на вақти сабти сатр дар база
      const k = monthKey(o.order_date ?? o.created_at);
      if (buckets.has(k)) buckets.set(k, (buckets.get(k) ?? 0) + 1);
    });
    return [...buckets.entries()].map(([k, count]) => {
      const [, m] = k.split("-");
      return { label: MONTH_LABEL[Number(m) - 1], count };
    });
  }, [orders]);

  const recent = enriched.slice(0, 8);
  const loading = ordersLoading || !org;
  const openOrder = (id: string) => navigate(`/rector/orders/${id}`);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">

      {/* ── Сарлавҳа ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-2" style={{ background: "hsl(243 75% 59% / 0.1)" }}>
            <ScrollText className="h-3 w-3" style={{ color: PRIMARY }} />
            <span className="text-[10.5px] font-black uppercase tracking-widest" style={{ color: PRIMARY }}>Маркази назорати фармонҳо</span>
          </div>
          <h1 className="text-[22px] font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Фармонҳои расмии донишҷӯён</h1>
          <p className="text-[12.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Қабул · Хориҷкунӣ · Рухсатӣ · Интиқол · Барқарорсозӣ · Хатм — {kpi.total} фармон, танҳо мушоҳида
          </p>
        </div>
      </div>

      {/* ── KPI ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard icon={FileText} label="Ҳамагӣ" value={kpi.total} tone="neutral" />
        <KpiCard icon={Clock} label="Дар интизор (лоиҳа)" value={kpi.draft} tone={kpi.draft > 0 ? "warning" : "good"} onClick={() => setStatusFilter("draft")} />
        <KpiCard icon={CheckCircle2} label="Тасдиқшуда" value={kpi.issued} tone="neutral" onClick={() => setStatusFilter("issued")} />
        <KpiCard icon={CheckCircle2} label="Иҷрошуда" value={kpi.executed} tone="good" onClick={() => setStatusFilter("executed")} />
        <KpiCard icon={UserX} label="Хориҷкунӣ (ҷамъ)" value={kpi.expel} tone={kpi.expel > 0 ? "critical" : "good"} onClick={() => setTypeFilter("expel")} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">

          {/* ── Воронаи ҳолат ── */}
          <SectionPanel title="Воронаи коркарди фармон" icon={TrendingUp}>
            <div className="grid grid-cols-3 gap-3">
              {(["draft", "issued", "executed"] as const).map((st, i) => {
                const val = kpi[st === "draft" ? "draft" : st === "issued" ? "issued" : "executed"];
                const s = STATUS_STYLE[STATUS_META[st].tone];
                return (
                  <button key={st} onClick={() => setStatusFilter(st)}
                    className="flex flex-col items-center gap-2 p-4 rounded-2xl transition-transform hover:-translate-y-0.5"
                    style={{ background: s.bg, border: `1px solid ${s.color}30` }}>
                    <span className="text-[24px] font-black tabular-nums" style={{ color: s.color }}>{val}</span>
                    <span className="text-[11px] font-semibold text-center" style={{ color: s.color }}>{STATUS_META[st].label}</span>
                    {i < 2 && <span className="text-[9px]" style={{ color: "hsl(var(--muted-foreground))" }}>→</span>}
                  </button>
                );
              })}
            </div>
            {kpi.archived > 0 && (
              <button onClick={() => setStatusFilter("archived")} className="mt-3 w-full text-center text-[11px] font-semibold py-2 rounded-xl hover:bg-[hsl(var(--accent)/0.5)]" style={{ color: "hsl(var(--muted-foreground))" }}>
                + {kpi.archived} дар бойгонӣ/бекоршуда
              </button>
            )}
          </SectionPanel>

          {/* ── Тамоюли моҳона ── */}
          <SectionPanel title="Тамоюли фармонҳо аз рӯи моҳ (12 моҳи охир)" icon={TrendingUp}>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={trend} margin={{ left: -20, right: 8, top: 4, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <ChartTooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} formatter={(v: number) => [`${v}`, "Фармон"]} cursor={{ fill: "hsl(var(--muted))" }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={28} fill={PRIMARY} />
              </BarChart>
            </ResponsiveContainer>
          </SectionPanel>

          {/* ── Намуди фармон ── */}
          <SectionPanel title="Тақсимот аз рӯи намуди фармон" icon={ScrollText} count={typeRank.length}>
            <div className="space-y-1.5">
              {typeRank.map(t => {
                const meta = ORDER_TYPE_META[t.type] ?? ORDER_TYPE_META.other;
                const maxC = typeRank[0]?.count ?? 1;
                return (
                  <RowButton key={t.type} onClick={() => setTypeFilter(t.type)}>
                    <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.bg }}>
                      <meta.icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{meta.label}</p>
                      <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: "hsl(var(--muted))" }}>
                        <div className="h-full rounded-full" style={{ width: `${(t.count / maxC) * 100}%`, background: meta.color }} />
                      </div>
                    </div>
                    <span className="text-[14px] font-black tabular-nums flex-shrink-0" style={{ color: meta.color }}>{t.count}</span>
                  </RowButton>
                );
              })}
            </div>
          </SectionPanel>

          {/* ── Рӯйхати пурраи фармонҳо ── */}
          <SectionPanel title="Ҳамаи фармонҳо" icon={FileText} count={filtered.length}
            actions={
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ..."
                    className="h-8 pl-8 pr-2 text-[12px] rounded-lg w-40" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                </div>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 w-36 rounded-lg text-[11.5px]"><SelectValue placeholder="Намуд" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Ҳама намудҳо</SelectItem>
                    {Object.entries(ORDER_TYPE_META).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 w-32 rounded-lg text-[11.5px]"><SelectValue placeholder="Ҳолат" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Ҳама ҳолатҳо</SelectItem>
                    {Object.entries(STATUS_META).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={facultyFilter} onValueChange={setFacultyFilter}>
                  <SelectTrigger className="h-8 w-40 rounded-lg text-[11.5px]"><SelectValue placeholder="Факултет" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Ҳама факултетҳо</SelectItem>
                    {(org?.faculties ?? []).map(f => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
                  </SelectContent>
                </Select>
                {(search || typeFilter !== "all" || statusFilter !== "all" || facultyFilter !== "all") && (
                  <button onClick={() => { setSearch(""); setTypeFilter("all"); setStatusFilter("all"); setFacultyFilter("all"); }}
                    className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            }>
            {filtered.length === 0 ? (
              <EmptyState text="Фармон ёфт нашуд" />
            ) : (
              <div className="space-y-1.5 max-h-[480px] overflow-y-auto custom-scrollbar">
                {filtered.map(o => {
                  const meta = ORDER_TYPE_META[o.order_type] ?? ORDER_TYPE_META.other;
                  const st = STATUS_META[o.status] ?? { label: o.status, tone: "neutral" as const };
                  const ss = STATUS_STYLE[st.tone];
                  const name = `${o.stu?.profile?.last_name ?? ""} ${o.stu?.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
                  return (
                    <RowButton key={o.id} onClick={() => openOrder(o.id)}>
                      <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                        <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: meta.bg, color: meta.color }}>
                          {initials(o.stu?.profile?.last_name, o.stu?.profile?.first_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                        <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {o.order_number ?? "б/р"} · {o.fac?.name_tg ?? "—"} · {fmtDate(o.order_date)}
                        </p>
                      </div>
                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: meta.bg, color: meta.color }}>{meta.label}</span>
                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0 hidden sm:inline-block" style={{ background: ss.bg, color: ss.color }}>{st.label}</span>
                      <Eye className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                    </RowButton>
                  );
                })}
              </div>
            )}
          </SectionPanel>
        </div>

        {/* ── Сутуни ёрирасон ── */}
        <div className="space-y-5">
          {/* Консентратсияи хатар аз рӯи факултет */}
          <SectionPanel title="Консентратсия аз рӯи факултет" icon={Building2} count={facultyRank.length}>
            {facultyRank.length === 0 ? <EmptyState text="Маълумот нест" /> : (
              <div className="space-y-1.5">
                {facultyRank.map((f, i) => (
                  <RowButton key={f.id} onClick={() => { setFacultyFilter(f.id); }} rank={i + 1}>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{f.name}</p>
                      <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{f.total} фармон{f.draft > 0 ? ` · ${f.draft} дар интизор` : ""}</p>
                    </div>
                    {f.expel > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: "hsl(0 84% 60% / 0.12)", color: "hsl(0 84% 48%)" }}>{f.expel} хориҷ</span>}
                    <ExternalLink className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}
                      onClick={e => { e.stopPropagation(); navigate(`/rector/faculties/${f.id}`); }} />
                  </RowButton>
                ))}
              </div>
            )}
          </SectionPanel>

          {/* Иерархияи амиқ: Факултет → Гурӯҳ */}
          <SectionPanel title="Консентратсия аз рӯи гурӯҳ" icon={Users} count={groupRank.length}>
            {groupRank.length === 0 ? <EmptyState text="Маълумот нест" /> : (
              <div className="space-y-1.5">
                {groupRank.map((g, i) => (
                  <RowButton key={g.id} onClick={() => navigate(`/rector/groups/${g.id}`)} rank={i + 1}>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{g.name}</p>
                      <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{g.facultyName} · {g.total} фармон</p>
                    </div>
                    {g.expel > 0 && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: "hsl(0 84% 60% / 0.12)", color: "hsl(0 84% 48%)" }}>{g.expel} хориҷ</span>}
                    <ExternalLink className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </RowButton>
                ))}
              </div>
            )}
          </SectionPanel>

          {/* Огоҳиномаҳо — фармонҳои кӯҳнашуда */}
          <SectionPanel title="Фармонҳои дар интизори кӯҳнашуда" icon={AlertTriangle} count={agingDrafts.length}>
            {agingDrafts.length === 0 ? <EmptyState text="Ҳама фармонҳо коркард шудаанд" /> : (
              <div className="space-y-1">
                {agingDrafts.map(o => {
                  const name = `${o.stu?.profile?.last_name ?? ""} ${o.stu?.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
                  const tone = o.age >= AGING_CRITICAL ? "critical" : o.age >= AGING_WARN ? "warning" : "neutral";
                  const s = STATUS_STYLE[tone];
                  return (
                    <div key={o.id} onClick={() => openOrder(o.id)} className="flex items-start gap-2.5 px-2.5 py-2.5 rounded-xl cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]">
                      <span className="h-1.5 w-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: s.color }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] leading-snug" style={{ color: "hsl(var(--foreground))" }}>{name} — {(ORDER_TYPE_META[o.order_type] ?? ORDER_TYPE_META.other).label}</p>
                        <p className="text-[10.5px]" style={{ color: s.color }}>{o.age} рӯз дар интизор</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionPanel>

          {/* Фаъолияти охирин */}
          <SectionPanel title="Фармонҳои охирин" icon={Clock} count={recent.length}>
            {recent.length === 0 ? <EmptyState text="Маълумот нест" /> : (
              <div className="space-y-1">
                {recent.map(o => {
                  const name = `${o.stu?.profile?.last_name ?? ""} ${o.stu?.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
                  const st = STATUS_META[o.status] ?? { label: o.status, tone: "neutral" as const };
                  const ss = STATUS_STYLE[st.tone];
                  return (
                    <div key={o.id} onClick={() => openOrder(o.id)} className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]">
                      <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: ss.color }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                        <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(ORDER_TYPE_META[o.order_type] ?? ORDER_TYPE_META.other).label} · {fmtDate(o.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionPanel>
        </div>
      </div>
    </div>
  );
}

/* ── Ёрирасонҳои презентатсионӣ ── */
function KpiCard({ icon: Icon, label, value, tone, onClick }: { icon: React.ElementType; label: string; value: number; tone: "good" | "warning" | "critical" | "neutral"; onClick?: () => void }) {
  const s = STATUS_STYLE[tone];
  return (
    <div onClick={onClick} className={`flex flex-col gap-2.5 p-4 rounded-2xl ${onClick ? "cursor-pointer hover:-translate-y-0.5 transition-transform" : ""}`}
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="h-8 w-8 rounded-xl flex items-center justify-center" style={{ background: s.bg }}>
        <Icon className="h-3.5 w-3.5" style={{ color: s.color }} />
      </div>
      <div>
        <p className="text-[22px] font-black tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
        <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
      </div>
    </div>
  );
}
function SectionPanel({ title, icon: Icon, count, actions, children }: { title: string; icon: React.ElementType; count?: number; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-center justify-between gap-3 px-5 py-4 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title}</h3>
          {count != null && <span className="text-[10px] font-bold px-1.5 rounded-md" style={{ background: "hsl(243 75% 59% / 0.12)", color: PRIMARY }}>{count}</span>}
        </div>
        {actions}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}
function RowButton({ children, onClick, rank }: { children: React.ReactNode; onClick?: () => void; rank?: number }) {
  return (
    <div onClick={onClick} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${onClick ? "cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]" : ""}`}>
      {rank != null && <span className="text-[11px] font-black w-5 text-center flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{rank}</span>}
      {children}
    </div>
  );
}
function EmptyState({ text }: { text: string }) {
  return <p className="text-center py-8 text-[12.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>{text}</p>;
}
