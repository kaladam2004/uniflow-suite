import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { ClipboardCheck, Users, TrendingUp, AlertTriangle, ShieldCheck, Search, ArrowUpRight } from "lucide-react";
import { useCuratorGroup } from "./useCuratorGroup";
import { startOfDay, startOfWeek, startOfMonth, formatISO } from "date-fns";

type Period = "day" | "week" | "month" | "all";

function rateColor(pct: number): string {
  if (pct >= 80) return "hsl(160 68% 30%)";
  if (pct >= 60) return "hsl(38 84% 38%)";
  return "hsl(0 72% 44%)";
}
function rateBadgeBg(pct: number): string {
  if (pct >= 80) return "hsl(160 70% 36% / 0.12)";
  if (pct >= 60) return "hsl(38 92% 50% / 0.12)";
  return "hsl(0 78% 52% / 0.1)";
}
function rateBarColor(pct: number): string {
  if (pct >= 80) return "hsl(160 84% 39%)";
  if (pct >= 60) return "hsl(38 92% 50%)";
  return "hsl(0 84% 60%)";
}

export default function CuratorAttendancePage() {
  const navigate = useNavigate();
  const { groupId, group, loading } = useCuratorGroup();
  const [period, setPeriod] = useState<Period>("week");
  const [q, setQ] = useState("");

  const since = useMemo(() => {
    const now = new Date();
    if (period === "day") return formatISO(startOfDay(now));
    if (period === "week") return formatISO(startOfWeek(now, { weekStartsOn: 1 }));
    if (period === "month") return formatISO(startOfMonth(now));
    return null;
  }, [period]);

  const { data: students = [] } = useQuery({
    queryKey: ["curator-att-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("group_id", groupId!)
        .is("deleted_at", null);
      return (data ?? []) as any[];
    },
  });

  const studentIds = students.map((s: any) => s.id);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["curator-att-rows", studentIds.join(","), since],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      let q = supabase.from("attendance").select("student_id, status, created_at").in("student_id", studentIds);
      if (since) q = q.gte("created_at", since);
      const { data } = await q;
      return data ?? [];
    },
  });

  const summaries = students.map((s: any) => {
    const rec = rows.filter((r: any) => r.student_id === s.id);
    const present = rec.filter((r: any) => r.status === "present").length;
    const late = rec.filter((r: any) => r.status === "late").length;
    const absent = rec.filter((r: any) => r.status === "absent").length;
    const excused = rec.filter((r: any) => r.status === "excused").length;
    const total = rec.length;
    const pct = total > 0 ? Math.round(((present + late + excused) / total) * 100) : 0;
    return {
      id: s.id,
      name: `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || "—",
      present, late, absent, excused, total, pct,
    };
  });

  const avgPct = summaries.length > 0 && summaries.some((s: any) => s.total > 0)
    ? Math.round(summaries.filter((s: any) => s.total > 0).reduce((a: number, s: any) => a + s.pct, 0) / summaries.filter((s: any) => s.total > 0).length)
    : 0;

  const riskCount = summaries.filter((s: any) => s.total > 0 && s.pct < 70).length;

  const visibleSummaries = summaries
    .filter((s: any) => s.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a: any, b: any) => {
      if (a.total === 0 && b.total === 0) return a.name.localeCompare(b.name);
      if (a.total === 0) return 1;
      if (b.total === 0) return -1;
      return a.pct - b.pct;
    });

  const PERIODS: { value: Period; label: string }[] = [
    { value: "day", label: "Имрӯз" },
    { value: "week", label: "Ҳафта" },
    { value: "month", label: "Моҳ" },
    { value: "all", label: "Ҳама" },
  ];

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }

  if (!groupId) {
    return (
      <div className="max-w-md mx-auto py-32 text-center space-y-5">
        <div className="h-16 w-16 rounded-3xl flex items-center justify-center mx-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
          <ShieldCheck className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ таъин нашудааст</h2>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ба шумо ҳамчун куратор гурӯҳе вобаста карда нашудааст.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="inline-flex items-center gap-1.5 mb-1.5">
            <div className="h-1 w-6 rounded-full" style={{ background: "hsl(258 76% 50%)" }} />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: "hsl(258 76% 50%)" }}>Куратор · {group?.name}</span>
          </div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Иштироки ҳозирӣ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Назорати ҳозирии гурӯҳ бо филтри давра</p>
        </div>
        <div className="flex items-center gap-1.5 p-1 rounded-xl" style={{ background: "hsl(var(--muted))" }}>
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPeriod(p.value)}
              className="px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors"
              style={period === p.value
                ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 2px hsl(var(--foreground) / 0.06)" }
                : { color: "hsl(var(--muted-foreground))" }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Донишҷӯён", value: students.length, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { label: "Иштироки миёна", value: `${avgPct}%`, icon: TrendingUp, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { label: "Хатарнок (<70%)", value: riskCount, icon: AlertTriangle, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
          { label: "Сабтҳо", value: rows.length, icon: ClipboardCheck, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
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

      {/* Attendance Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <ClipboardCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Ҷадвали ҳозирӣ
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{students.length}</span>
          </h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <Input
              placeholder="Номи донишҷӯ..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9 h-9 w-full sm:w-[220px] rounded-xl text-[13px]"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full rounded-xl" />)}
          </div>
        ) : visibleSummaries.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-9 w-9" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-widest w-10" style={{ color: "hsl(var(--muted-foreground))" }}>#</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(160 68% 30%)" }}>Ҳозир</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(38 84% 38%)" }}>Дер</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(217 80% 48%)" }}>Узрнок</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(0 72% 44%)" }}>Ғоиб</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳамагӣ</th>
                  <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Фоиз</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {visibleSummaries.map((s: any, i: number) => (
                  <tr key={s.id} onClick={() => navigate(`/shared/students/${s.id}`)} className="transition-colors cursor-pointer"
                    style={{ borderBottom: "1px solid hsl(var(--border))" }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}>
                    <td className="px-5 py-3.5 text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</td>
                    <td className="px-4 py-3.5 text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.name}</td>
                    <td className="px-4 py-3.5 text-center text-[13px] font-bold" style={{ color: "hsl(160 68% 30%)" }}>{s.present}</td>
                    <td className="px-4 py-3.5 text-center text-[13px] font-bold" style={{ color: s.late > 0 ? "hsl(38 84% 38%)" : "hsl(var(--muted-foreground))" }}>{s.late}</td>
                    <td className="px-4 py-3.5 text-center text-[13px] font-bold" style={{ color: s.excused > 0 ? "hsl(217 80% 48%)" : "hsl(var(--muted-foreground))" }}>{s.excused}</td>
                    <td className="px-4 py-3.5 text-center text-[13px] font-bold" style={{ color: s.absent > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>{s.absent}</td>
                    <td className="px-4 py-3.5 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.total}</td>
                    <td className="px-4 py-3.5">
                      {s.total > 0 ? (
                        <div className="flex items-center gap-2.5">
                          <div className="h-1.5 rounded-full overflow-hidden max-w-[70px] flex-1" style={{ background: "hsl(var(--muted))" }}>
                            <div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: rateBarColor(s.pct) }} />
                          </div>
                          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums" style={{ background: rateBadgeBg(s.pct), color: rateColor(s.pct) }}>{s.pct}%</span>
                        </div>
                      ) : (
                        <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>маълумот нест</span>
                      )}
                    </td>
                    <td className="px-2"><ArrowUpRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
