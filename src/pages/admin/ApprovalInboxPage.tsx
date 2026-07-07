import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useConfirm } from "@/components/smart";
import {
  CheckCircle, XCircle, FileText, Search,
  Clock, Loader2, Building2, ShieldAlert,
  ChevronLeft, ChevronRight, X, Filter,
  GraduationCap, UserMinus, ArrowLeftRight,
  PlaneLanding, BookOpen, RefreshCcw, HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";

const PAGE_SIZE = 15;

/* ── Намудҳои фармон ── */
const ORDER_TYPE_LABEL: Record<string, string> = {
  admission:       "Қабул",
  enroll:          "Қабул",
  expulsion:       "Ихроҷ",
  expel:           "Ихроҷ",
  transfer:        "Кӯчонидан",
  academic_leave:  "Таътили академӣ",
  graduation:      "Хатм",
  graduate:        "Хатм",
  reinstatement:   "Барқарорсозӣ",
  reinstate:       "Барқарорсозӣ",
  other:           "Дигар",
};

const ORDER_TYPE_OPTIONS = [
  { value: "all",           label: "Ҳама намудҳо"     },
  { value: "admission",     label: "Қабул"             },
  { value: "expulsion",     label: "Ихроҷ"             },
  { value: "transfer",      label: "Кӯчонидан"         },
  { value: "academic_leave",label: "Таътили академӣ"  },
  { value: "graduation",    label: "Хатм"              },
  { value: "reinstatement", label: "Барқарорсозӣ"      },
];

const ORDER_TYPE_ICON: Record<string, any> = {
  admission:      GraduationCap,
  enroll:         GraduationCap,
  expulsion:      UserMinus,
  expel:          UserMinus,
  transfer:       ArrowLeftRight,
  academic_leave: PlaneLanding,
  graduation:     BookOpen,
  graduate:       BookOpen,
  reinstatement:  RefreshCcw,
  reinstate:      RefreshCcw,
};

/* ── Ҳолатҳо ── */
const STATUS_TABS = [
  { value: "draft",    label: "Дар интизор" },
  { value: "submitted",label: "Ирсол шуд"  },
  { value: "approved", label: "Тасдиқ"     },
  { value: "executed", label: "Иҷро шуд"   },
  { value: "archived", label: "Бойгонӣ"    },
  { value: "all",      label: "Ҳама"       },
];

const STATUS_PAL: Record<string, { bg: string; color: string; border: string }> = {
  draft:     { bg: "hsl(45 93% 47% / 0.1)",  color: "hsl(38 92% 30%)",  border: "hsl(45 93% 47% / 0.3)"  },
  submitted: { bg: "hsl(221 83% 53% / 0.1)", color: "hsl(221 83% 42%)", border: "hsl(221 83% 53% / 0.3)" },
  approved:  { bg: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 32%)", border: "hsl(142 71% 45% / 0.3)" },
  executed:  { bg: "hsl(262 83% 58% / 0.1)", color: "hsl(262 83% 45%)", border: "hsl(262 83% 58% / 0.3)" },
  archived:  { bg: "hsl(0 0% 50% / 0.1)",    color: "hsl(0 0% 38%)",    border: "hsl(0 0% 50% / 0.3)"    },
  issued:    { bg: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 32%)", border: "hsl(142 71% 45% / 0.3)" },
};
const sPal = (s: string) => STATUS_PAL[s] ?? STATUS_PAL.draft;

const STATUS_LABEL: Record<string, string> = {
  draft:     "Лоиҳа",
  submitted: "Ирсол шуд",
  approved:  "Тасдиқ",
  executed:  "Иҷро шуд",
  archived:  "Бойгонӣ",
  issued:    "Тасдиқ",
};

/* ══════════════════════════════════════════════════════ */
export default function ApprovalInboxPage() {
  const { roles, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const { confirm, dialog } = useConfirm();

  const isSuperAdmin = hasAnyRole(["super_admin"]);
  const isRegistrar  = hasAnyRole(["registrar"]);
  const isDean       = hasAnyRole(["dean", "vice_dean"]);
  const canAct       = isRegistrar || isDean;

  const deanFacultyId = roles.find(r => ["dean", "vice_dean"].includes(r.role))?.faculty_id;

  const [search,        setSearch]        = useState("");
  const [page,          setPage]          = useState(0);
  const [filterFaculty, setFilterFaculty] = useState("all");
  const [filterType,    setFilterType]    = useState("all");
  const [filterStatus,  setFilterStatus]  = useState("draft");

  /* ── Факултетҳо ── */
  const { data: faculties = [] } = useQuery({
    queryKey: ["faculties-list"],
    enabled: isSuperAdmin,
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").order("name_tg");
      return data ?? [];
    },
  });

  /* ── Дархостҳо ── */
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["approval-inbox", isSuperAdmin, deanFacultyId, filterFaculty, filterType, filterStatus],
    queryFn: async () => {
      let q = supabase
        .from("student_orders")
        .select(`
          *,
          student:students!inner(
            student_id_number, faculty_id,
            faculty:faculties(name_tg),
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .is("deleted_at", null);

      if (filterStatus !== "all") q = q.eq("status", filterStatus as any);
      if (filterType !== "all") {
        const aliases = filterType === "admission" ? ["admission","enroll"]
                      : filterType === "expulsion" ? ["expulsion","expel"]
                      : filterType === "graduation" ? ["graduation","graduate"]
                      : filterType === "reinstatement" ? ["reinstatement","reinstate"]
                      : [filterType];
        q = q.in("type", aliases as any[]);
      }
      if (isSuperAdmin && filterFaculty !== "all") {
        q = q.eq("student.faculty_id", filterFaculty);
      } else if (deanFacultyId) {
        q = q.eq("student.faculty_id", deanFacultyId);
      }

      const { data, error } = await q.order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  /* ── Амалиёт: тасдиқ / рад ── */
  const processOrder = useMutation({
    mutationFn: async ({ id, status, prev }: { id: string; status: string; prev: any }) => {
      const patch: any = { status };
      if (status === "approved") { patch.approved_at = new Date().toISOString(); }
      const { error } = await supabase.from("student_orders").update(patch).eq("id", id);
      if (error) throw error;
      await logAudit({ action: "update", resource_type: "student_orders", resource_id: id, details: patch });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["approval-inbox"] });
      toast.success("Ҳолат иваз шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleApprove = async (o: any) => {
    const ok = await confirm({ title: "Тасдиқ кардан", description: `Фармони №${o.order_number || "Draft"}-ро тасдиқ мекунед?` });
    if (!ok) return;
    processOrder.mutate({ id: o.id, status: "approved", prev: o });
  };
  const handleReject = async (o: any) => {
    const ok = await confirm({ title: "Рад кардан", description: `Фармони №${o.order_number || "Draft"}-ро рад мекунед?` });
    if (!ok) return;
    processOrder.mutate({ id: o.id, status: "archived", prev: o });
  };

  /* ── Ҷустуҷӯ ── */
  const filtered = useMemo(() => orders.filter((o: any) => {
    const q = search.toLowerCase();
    const name = `${o.student?.profile?.last_name ?? ""} ${o.student?.profile?.first_name ?? ""}`.toLowerCase();
    return !q || name.includes(q) || (o.order_number ?? "").toLowerCase().includes(q);
  }), [orders, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const statCounts = {
    total:    orders.length,
    pending:  orders.filter((o: any) => o.status === "draft" || o.status === "submitted").length,
    approved: orders.filter((o: any) => o.status === "approved" || o.status === "executed" || o.status === "issued").length,
    archived: orders.filter((o: any) => o.status === "archived").length,
  };

  const clearFilters = () => { setFilterFaculty("all"); setFilterType("all"); setSearch(""); };
  const hasFilters = filterFaculty !== "all" || filterType !== "all" || !!search;

  return (
    <div className="w-full space-y-5">
      {dialog}

      {/* Сарлавҳа */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
            style={{ color: "hsl(var(--muted-foreground))" }}>Маъмурият</p>
          <h1 className="text-[22px] font-bold tracking-tight"
            style={{ color: "hsl(var(--foreground))" }}>Қуттии тасдиқот</h1>
        </div>
        {isSuperAdmin && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold"
            style={{ background: "hsl(221 83% 53% / 0.08)", color: "hsl(221 83% 44%)", border: "1px solid hsl(221 83% 53% / 0.2)" }}>
            <ShieldAlert className="h-3.5 w-3.5" />Танҳо дидан (Read only)
          </div>
        )}
      </div>

      {/* Статистика */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Ҳама дархостҳо",  sub: "умумӣ",    val: statCounts.total,    col: "hsl(var(--primary))" },
          { label: "Дар интизор",      sub: "баррасӣ",  val: statCounts.pending,  col: "hsl(38 92% 32%)"     },
          { label: "Тасдиқшудаҳо",     sub: "қабулшуд", val: statCounts.approved, col: "hsl(142 71% 34%)"    },
          { label: "Рад шудаҳо",       sub: "бойгонӣ",  val: statCounts.archived, col: "hsl(0 0% 40%)"       },
        ].map((s, i) => (
          <div key={i} className="px-4 py-3 rounded-2xl flex items-center gap-3"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[20px] font-bold leading-none" style={{ color: s.col }}>{s.val}</p>
            <div>
              <p className="text-[12px] font-semibold leading-tight" style={{ color: "hsl(var(--foreground))" }}>{s.label}</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Ҳолат-табҳо */}
      <div className="flex items-center gap-1 flex-wrap p-1 rounded-2xl"
        style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
        {STATUS_TABS.map(t => {
          const cnt = t.value === "all" ? orders.length
            : orders.filter((o: any) => o.status === t.value).length;
          const active = filterStatus === t.value;
          return (
            <button key={t.value} onClick={() => { setFilterStatus(t.value); setPage(0); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-all"
              style={active
                ? { background: "hsl(var(--background))", color: "hsl(var(--foreground))", boxShadow: "0 1px 3px rgba(0,0,0,0.12)" }
                : { background: "transparent", color: "hsl(var(--muted-foreground))" }}>
              {t.label}
              {cnt > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none"
                  style={{ background: active ? "hsl(var(--muted)/0.5)" : "hsl(var(--muted)/0.3)", color: "hsl(var(--muted-foreground))" }}>
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Филтрҳо */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
            style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input placeholder="Ном ё рақами фармон..." value={search}
            onChange={e => { setSearch(e.target.value); setPage(0); }}
            className="pl-9 h-9 w-52 rounded-xl text-[13px]" />
        </div>
        {isSuperAdmin && (
          <Select value={filterFaculty} onValueChange={v => { setFilterFaculty(v); setPage(0); }}>
            <SelectTrigger className="h-9 w-48 rounded-xl text-[12.5px]"><SelectValue placeholder="Факултет" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама факултетҳо</SelectItem>
              {(faculties as any[]).map((f: any) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Select value={filterType} onValueChange={v => { setFilterType(v); setPage(0); }}>
          <SelectTrigger className="h-9 w-44 rounded-xl text-[12.5px]"><SelectValue placeholder="Намуд" /></SelectTrigger>
          <SelectContent>
            {ORDER_TYPE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {hasFilters && (
          <button onClick={clearFilters}
            className="h-9 px-3 rounded-xl flex items-center gap-1.5 text-[12px] font-medium transition-colors hover:bg-[hsl(var(--accent))]"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <X className="h-3.5 w-3.5" />Тоза
          </button>
        )}
        <p className="ml-auto text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {filtered.length} дархост
        </p>
      </div>

      {/* Ҷадвал */}
      <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
        <table className="w-full">
          <thead>
            <tr style={{ background: "hsl(var(--muted)/0.4)", borderBottom: "1px solid hsl(var(--border))" }}>
              {["Рақам", "Донишҷӯ", isSuperAdmin ? "Факултет" : null, "Намуд", "Сана", "Ҳолат", ""].filter(Boolean).map((h, i) => (
                <th key={i} className={`py-3 text-left text-[11px] font-semibold ${i === 0 ? "pl-4" : "px-3"} ${h === "" ? "w-10 pr-3" : ""}`}
                  style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <td colSpan={isSuperAdmin ? 7 : 6} className="py-3 px-4">
                    <Skeleton className="h-10 w-full rounded-xl" />
                  </td>
                </tr>
              ))
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={isSuperAdmin ? 7 : 6} className="py-20 text-center">
                  <CheckCircle className="h-10 w-10 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground)/0.3)" }} />
                  <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дархост ёфт нашуд</p>
                </td>
              </tr>
            ) : (
              paged.map((o: any) => {
                const pal = sPal(o.status);
                const TypeIcon = ORDER_TYPE_ICON[o.type] ?? HelpCircle;
                const typeName = ORDER_TYPE_LABEL[o.type] ?? o.type;
                const studentName = `${o.student?.profile?.last_name ?? ""} ${o.student?.profile?.first_name ?? ""}`.trim() || "—";

                return (
                  <tr key={o.id} className="group transition-colors hover:bg-[hsl(var(--accent)/0.5)]"
                    style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    {/* Рақам */}
                    <td className="pl-4 py-3 whitespace-nowrap">
                      <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                        #{o.order_number || "Draft"}
                      </p>
                    </td>
                    {/* Донишҷӯ */}
                    <td className="px-3 py-3">
                      <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{studentName}</p>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{o.student?.student_id_number}</p>
                    </td>
                    {/* Факултет (SA) */}
                    {isSuperAdmin && (
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                          <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {o.student?.faculty?.name_tg || "—"}
                          </span>
                        </div>
                      </td>
                    )}
                    {/* Намуд */}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="h-6 w-6 rounded-lg flex items-center justify-center flex-shrink-0"
                          style={{ background: "hsl(var(--primary)/0.08)", color: "hsl(var(--primary))" }}>
                          <TypeIcon className="h-3.5 w-3.5" />
                        </div>
                        <span className="text-[12px] font-medium" style={{ color: "hsl(var(--foreground))" }}>{typeName}</span>
                      </div>
                      {o.reason && (
                        <p className="text-[11px] mt-0.5 truncate max-w-[160px]"
                          style={{ color: "hsl(var(--muted-foreground))" }}>{o.reason}</p>
                      )}
                    </td>
                    {/* Сана */}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {o.order_date
                          ? new Date(o.order_date).toLocaleDateString("tg-TJ")
                          : new Date(o.created_at).toLocaleDateString("tg-TJ")}
                      </p>
                    </td>
                    {/* Ҳолат */}
                    <td className="px-3 py-3">
                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                        style={{ background: pal.bg, color: pal.color, border: `1px solid ${pal.border}` }}>
                        {STATUS_LABEL[o.status] ?? o.status}
                      </span>
                    </td>
                    {/* Амалҳо */}
                    <td className="px-3 py-3 text-right">
                      {canAct && (o.status === "draft" || o.status === "submitted") ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button onClick={() => handleReject(o)} disabled={processOrder.isPending}
                            className="h-8 px-3 rounded-xl flex items-center gap-1 text-[11px] font-semibold transition-colors hover:bg-[hsl(0_84%_60%/0.1)]"
                            style={{ color: "hsl(0 84% 48%)", border: "1px solid hsl(0 84% 60% / 0.25)" }}>
                            <XCircle className="h-3.5 w-3.5" />Рад
                          </button>
                          <button onClick={() => handleApprove(o)} disabled={processOrder.isPending}
                            className="h-8 px-3 rounded-xl flex items-center gap-1 text-[11px] font-semibold transition-colors"
                            style={{ background: "hsl(142 71% 42%)", color: "#fff" }}>
                            {processOrder.isPending
                              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              : <CheckCircle className="h-3.5 w-3.5" />}
                            Тасдиқ
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground)/0.5)" }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Саҳифабандӣ */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-1">
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} аз {filtered.length}
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
              className="h-8 w-8 rounded-xl flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))] disabled:opacity-40"
              style={{ border: "1px solid hsl(var(--border))" }}>
              <ChevronLeft className="h-4 w-4" style={{ color: "hsl(var(--foreground))" }} />
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const idx = Math.min(Math.max(page - 2, 0) + i, totalPages - 1);
              return (
                <button key={idx} onClick={() => setPage(idx)}
                  className="h-8 w-8 rounded-xl text-[12px] font-semibold transition-colors"
                  style={page === idx
                    ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                    : { color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                  {idx + 1}
                </button>
              );
            })}
            <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}
              className="h-8 w-8 rounded-xl flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))] disabled:opacity-40"
              style={{ border: "1px solid hsl(var(--border))" }}>
              <ChevronRight className="h-4 w-4" style={{ color: "hsl(var(--foreground))" }} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
