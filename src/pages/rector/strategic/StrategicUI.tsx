/**
 * StrategicUI — забони визуалии махсуси Executive BI Report, аз
 * performance/primitives.tsx ва Dashboard-и Ректор пурра ҷудо: на
 * KpiCard, на RankRow, на TrendCard. Сабки "ҳуҷҷати расмии таҳлилӣ" —
 * scorecard бо RAG (сурх/зард/сабз), sparkline-и хурд, ҷадвали YoY.
 */
import type { ReactNode } from "react";
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";
import { LineChart, Line, ResponsiveContainer } from "recharts";

export const RAG = {
  good:     { bg: "hsl(160 84% 39% / 0.10)", color: "hsl(160 84% 28%)", dot: "hsl(160 84% 36%)" },
  warning:  { bg: "hsl(38 92% 50% / 0.10)",  color: "hsl(38 92% 36%)",  dot: "hsl(38 92% 46%)"  },
  critical: { bg: "hsl(0 84% 60% / 0.10)",   color: "hsl(0 84% 44%)",   dot: "hsl(0 84% 52%)"   },
  neutral:  { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))", dot: "hsl(var(--muted-foreground))" },
} as const;
export type RagTone = keyof typeof RAG;
export const PRIMARY = "hsl(243 75% 59%)";

export function RagDot({ tone }: { tone: RagTone }) {
  return <span className="inline-block h-2 w-2 rounded-full flex-shrink-0" style={{ background: RAG[tone].dot }} />;
}

export function Sparkline({ values, tone = "neutral" }: { values: number[]; tone?: RagTone }) {
  if (values.length < 2) return <div className="h-9 flex items-center"><span className="text-[9.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>маълумоти таърихӣ нокифоя</span></div>;
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div className="h-9 -mx-1">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
          <Line type="monotone" dataKey="v" stroke={RAG[tone].dot} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ReportSection({ title, subtitle, icon: Icon, actions, children, id }: {
  title: string; subtitle?: string; icon?: React.ElementType; actions?: ReactNode; children: ReactNode; id?: string;
}) {
  return (
    <section id={id} className="break-inside-avoid rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-start justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2.5">
          {Icon && <Icon className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />}
          <div>
            <h2 className="text-[14.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title}</h2>
            {subtitle && <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{subtitle}</p>}
          </div>
        </div>
        {actions}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function ScorecardTile({ label, value, unit = "", target, trendValues, higherIsBetter = true, warnBand = 8 }: {
  label: string; value: number | null; unit?: string; target: number | null; trendValues: number[]; higherIsBetter?: boolean; warnBand?: number;
}) {
  const variance = value != null && target != null ? +(value - target).toFixed(1) : null;
  const onTrack = variance == null ? null : higherIsBetter ? variance >= 0 : variance <= 0;
  const nearMiss = variance == null ? null : Math.abs(variance) <= warnBand;
  const tone: RagTone = target == null ? "neutral" : onTrack ? "good" : nearMiss ? "warning" : "critical";
  return (
    <div className="rounded-xl p-4" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
        <RagDot tone={tone} />
      </div>
      <p className="text-[24px] font-black tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{value ?? "—"}{value != null ? unit : ""}</p>
      <div className="mt-2">
        {target != null ? (
          <p className="text-[10.5px]" style={{ color: RAG[tone].color }}>
            Ҳадаф: {target}{unit} · {variance != null ? `${variance > 0 ? "+" : ""}${variance}${unit}` : "—"}
          </p>
        ) : (
          <p className="text-[10.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳадаф таъин нашудааст</p>
        )}
      </div>
      <div className="mt-2">
        <Sparkline values={trendValues} tone={tone === "neutral" ? "neutral" : tone} />
      </div>
    </div>
  );
}

export function YoyDelta({ curr, prev, unit = "" }: { curr: number | null; prev: number | null; unit?: string }) {
  if (curr == null || prev == null) return <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>—</span>;
  const diff = +(curr - prev).toFixed(1);
  if (Math.abs(diff) < 0.05) return <span className="flex items-center gap-0.5 text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}><Minus className="h-3 w-3" />0{unit}</span>;
  const up = diff > 0;
  return (
    <span className="flex items-center gap-0.5 text-[11px] font-bold" style={{ color: up ? "hsl(160 84% 30%)" : "hsl(0 84% 48%)" }}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}{up ? "+" : ""}{diff}{unit}
    </span>
  );
}
