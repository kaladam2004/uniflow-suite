import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ScrollText, Search, Calendar, ExternalLink, X, GraduationCap,
  ArrowRightLeft, LogOut, CalendarClock, RotateCcw, FileText,
} from "lucide-react";

interface OrderRow {
  id: string; order_type: string; status: string; order_number: string | null;
  order_date: string | null; effective_date: string | null; reason: string | null;
  notes: string | null; created_at: string;
  student: { student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; group: { name: string } | null } | null;
}

const TYPE_STYLE: Record<string, { label: string; icon: typeof ScrollText; bg: string; color: string }> = {
  enroll:         { label: "Қабул",             icon: GraduationCap,  bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  expel:          { label: "Ихроҷ",              icon: LogOut,          bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)"   },
  academic_leave: { label: "Таътили академӣ",   icon: CalendarClock,  bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)"  },
  reinstate:      { label: "Барқарорсозӣ",       icon: RotateCcw,       bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  transfer:       { label: "Кӯчонидан",          icon: ArrowRightLeft, bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  graduate:       { label: "Хатм",               icon: GraduationCap,  bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" },
  other:          { label: "Дигар",              icon: FileText,        bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};
const STATUS_STYLE: Record<string, { label: string; bg: string; color: string }> = {
  draft:    { label: "Лоиҳа",     bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
  issued:   { label: "Бароварда шуд", bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  executed: { label: "Иҷро шуд",  bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  archived: { label: "Бойгонӣ",   bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};

export default function DeanOrdersPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [rows, setRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selected, setSelected] = useState<OrderRow | null>(null);

  useEffect(() => {
    if (!facultyId) { setLoading(false); return; }
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("student_orders")
          .select("id, order_type, status, order_number, order_date, effective_date, reason, notes, created_at, student:students!inner(faculty_id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name))")
          .eq("student.faculty_id", facultyId).is("deleted_at", null)
          .order("created_at", { ascending: false }).limit(300);
        if (error) throw error;
        setRows((data ?? []) as unknown as OrderRow[]);
      } finally { setLoading(false); }
    })();
  }, [facultyId]);

  const types = useMemo(() => [...new Set(rows.map((r) => r.order_type))], [rows]);

  const filtered = useMemo(() => rows.filter((r) => {
    const name = `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""} ${r.student?.student_id_number ?? ""} ${r.order_number ?? ""}`.toLowerCase();
    return name.includes(search.toLowerCase()) && (typeFilter === "all" || r.order_type === typeFilter);
  }), [rows, search, typeFilter]);

  const stats = useMemo(() => ({
    total: rows.length,
    enroll: rows.filter((r) => r.order_type === "enroll").length,
    expel: rows.filter((r) => r.order_type === "expel").length,
    pending: rows.filter((r) => r.status === "draft").length,
  }), [rows]);

  return (
    <div className="space-y-5 w-full">

      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Фармонҳои донишҷӯён</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Фармонҳои расмии қабул, ихроҷ, таътил ва кӯчонидан барои донишҷӯёни факултет</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: ScrollText, label: "Ҷамъи фармонҳо", value: stats.total },
          { icon: GraduationCap, label: "Қабул", value: stats.enroll },
          { icon: LogOut, label: "Ихроҷ", value: stats.expel },
          { icon: CalendarClock, label: "Дар лоиҳа", value: stats.pending },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
              <s.icon style={{ width: 16, height: 16, color: "hsl(258 76% 50%)" }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{loading ? "—" : s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ном, рақами донишҷӯӣ ё фармон..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button type="button" onClick={() => setTypeFilter("all")}
            className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
            style={typeFilter === "all" ? { background: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
            Ҳама
          </button>
          {types.map((t) => {
            const ts = TYPE_STYLE[t] ?? TYPE_STYLE.other;
            const isOn = typeFilter === t;
            return (
              <button key={t} type="button" onClick={() => setTypeFilter(isOn ? "all" : t)}
                className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
                style={isOn ? { background: ts.bg, color: ts.color, border: `1px solid ${ts.color}44` } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                {ts.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <ScrollText className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{search || typeFilter !== "all" ? "Фармон ёфт нашуд" : "Фармонҳо мавҷуд нестанд"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => {
            const ts = TYPE_STYLE[r.order_type] ?? TYPE_STYLE.other;
            const st = STATUS_STYLE[r.status] ?? { label: r.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
            const name = `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
            return (
              <div key={r.id} className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onClick={() => setSelected(r)}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${ts.color}44`; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}>
                <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: ts.bg }}>
                  <ts.icon className="h-4 w-4" style={{ color: ts.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                  <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <span className="font-mono text-[10.5px]">{r.student?.student_id_number ?? "—"}</span>
                    {r.student?.group?.name && <span className="opacity-70"> · {r.student.group.name}</span>}
                  </p>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: ts.bg, color: ts.color }}>{ts.label}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                <span className="text-[11px] flex-shrink-0 hidden sm:block" style={{ color: "hsl(var(--muted-foreground))" }}>{r.order_date ? new Date(r.order_date).toLocaleDateString("tg-TJ") : "—"}</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          {selected && (() => {
            const ts = TYPE_STYLE[selected.order_type] ?? TYPE_STYLE.other;
            const st = STATUS_STYLE[selected.status] ?? { label: selected.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
            const name = `${selected.student?.profile?.last_name ?? ""} ${selected.student?.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
            return (
              <>
                <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: ts.bg }}>
                      <ts.icon className="h-5 w-5" style={{ color: ts.color }} />
                    </div>
                    <div>
                      <DialogTitle className="text-[15px] font-bold">{ts.label}</DialogTitle>
                      <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{selected.order_number ?? "Рақами фармон таъин нашудааст"}</p>
                    </div>
                  </div>
                </DialogHeader>
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</span>
                    <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ</span>
                    <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{selected.student?.group?.name ?? "—"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи фармон</span>
                    <span className="text-[13px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><Calendar className="h-3.5 w-3.5" />{selected.order_date ? new Date(selected.order_date).toLocaleDateString("tg-TJ") : "—"}</span>
                  </div>
                  {selected.effective_date && (
                    <div className="flex items-center justify-between">
                      <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи амалишавӣ</span>
                      <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{new Date(selected.effective_date).toLocaleDateString("tg-TJ")}</span>
                    </div>
                  )}
                  {selected.reason && (
                    <div className="pt-2" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                      <p className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Сабаб</p>
                      <p className="text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{selected.reason}</p>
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
