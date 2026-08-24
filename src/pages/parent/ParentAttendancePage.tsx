import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { startOfDay, startOfWeek, startOfMonth, formatISO } from "date-fns";
import { Activity, CheckCircle2, XCircle, Clock, AlertTriangle, Users, TrendingUp, ArrowUpRight } from "lucide-react";
import { useParentChildren, childName, childInitials, type ParentChild } from "./parentData";

type Period = "day" | "week" | "month" | "all";
const PERIODS: { value: Period; label: string }[] = [
  { value: "day", label: "Имрӯз" },
  { value: "week", label: "Ҳафта" },
  { value: "month", label: "Моҳ" },
  { value: "all", label: "Ҳама" },
];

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

export default function ParentAttendancePage() {
  const navigate = useNavigate();
  const { children, studentIds, loading: childrenLoading } = useParentChildren();
  const [period, setPeriod] = useState<Period>("all");

  const since = useMemo(() => {
    const now = new Date();
    if (period === "day") return formatISO(startOfDay(now));
    if (period === "week") return formatISO(startOfWeek(now, { weekStartsOn: 1 }));
    if (period === "month") return formatISO(startOfMonth(now));
    return null;
  }, [period]);

  const { data: attendance = [], isLoading: attendanceLoading } = useQuery({
    queryKey: ["parent-attendance", studentIds.join(","), since],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      let q = supabase.from("attendance").select("student_id, status, created_at").in("student_id", studentIds);
      if (since) q = q.gte("created_at", since);
      const { data } = await q;
      return data ?? [];
    },
  });

  const isLoading = childrenLoading || (studentIds.length > 0 && attendanceLoading);

  const summaries = children.map((c: ParentChild) => {
    const records = attendance.filter((a) => a.student_id === c.id);
    const present = records.filter((a) => a.status === "present").length;
    const absent = records.filter((a) => a.status === "absent").length;
    const late = records.filter((a) => a.status === "late").length;
    const excused = records.filter((a) => a.status === "excused").length;
    const total = records.length;
    const pct = total > 0 ? Math.round(((present + late + excused) / total) * 100) : 0;
    return { child: c, present, absent, late, excused, total, pct };
  });

  const withData = summaries.filter((s) => s.total > 0);
  const avgPct = withData.length > 0 ? Math.round(withData.reduce((a, s) => a + s.pct, 0) / withData.length) : 0;
  const riskCount = withData.filter((s) => s.pct < 70).length;
  const totalRecords = attendance.length;

  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="inline-flex items-center gap-1.5 mb-1.5">
            <div className="h-1 w-6 rounded-full" style={{ background: "hsl(258 76% 50%)" }} />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: "hsl(258 76% 50%)" }}>Волидайн</span>
          </div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Иштироки фарзанд</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳузур ва ғоибии фарзанд дар дарсҳо</p>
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

      {summaries.length === 0 ? (
        <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <Activity className="h-9 w-9" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фарзанди пайвасташуда ёфт нашуд</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Фарзандон", value: children.length, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
              { label: "Иштироки миёна", value: `${avgPct}%`, icon: TrendingUp, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
              { label: "Хатарнок (<70%)", value: riskCount, icon: AlertTriangle, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
              { label: "Сабтҳо", value: totalRecords, icon: Activity, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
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

          <div className="space-y-4">
            {summaries.map((s) => (
              <div
                key={s.child.id}
                onClick={() => navigate(`/shared/students/${s.child.id}`)}
                className="rounded-2xl p-5 cursor-pointer transition-colors"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "hsl(var(--card))"; }}
              >
                <div className="flex items-center gap-3 mb-5">
                  <div
                    className="h-11 w-11 rounded-2xl flex items-center justify-center text-[13px] font-bold flex-shrink-0"
                    style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}
                  >
                    {childInitials(s.child)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{childName(s.child)}</h3>
                    <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {s.child.group?.name ?? "—"} · {s.total} дарс
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-3">
                    {s.total > 0 ? (
                      <span className="text-[13px] font-bold px-2.5 py-1 rounded-lg tabular-nums" style={{ background: rateBadgeBg(s.pct), color: rateColor(s.pct) }}>
                        {s.pct}%
                      </span>
                    ) : (
                      <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>маълумот нест</span>
                    )}
                    <ArrowUpRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                </div>

                {s.total > 0 && (
                  <div className="mb-5 h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                    <div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: rateBarColor(s.pct) }} />
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { icon: CheckCircle2, label: "Ҳозир", value: s.present, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
                    { icon: XCircle, label: "Ғоиб", value: s.absent, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
                    { icon: Clock, label: "Дер омад", value: s.late, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
                    { icon: AlertTriangle, label: "Узрнок", value: s.excused, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
                  ].map(({ icon: Icon, label, value, color, bg }) => (
                    <div key={label} className="rounded-xl p-3 flex flex-col items-center gap-1.5" style={{ background: bg }}>
                      <Icon style={{ width: 16, height: 16, color }} strokeWidth={2} />
                      <span className="text-[18px] font-bold tabular-nums" style={{ color }}>{value}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
