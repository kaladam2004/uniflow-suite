import type { ReactNode, ElementType } from "react";
import { ChevronRight, Minus, ArrowUpRight, ArrowDownRight, TrendingUp } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer,
} from "recharts";
import { STATUS, Tone, PRIMARY } from "./types";

export function KpiCard({ icon: Icon, label, value, tone, hint, delta, onClick }: {
  icon: ElementType; label: string; value: ReactNode; tone: Tone; hint?: string; delta?: ReactNode; onClick?: () => void;
}) {
  const s = STATUS[tone];
  return (
    <div onClick={onClick} className={`flex flex-col gap-2.5 p-4 rounded-2xl ${onClick ? "cursor-pointer hover:-translate-y-0.5 transition-transform" : ""}`}
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-center justify-between">
        <div className="h-8 w-8 rounded-xl flex items-center justify-center" style={{ background: s.bg }}>
          <Icon className="h-3.5 w-3.5" style={{ color: s.color }} />
        </div>
        {delta}
      </div>
      <div>
        <p className="text-[22px] font-black tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
        <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
        {hint && <p className="text-[10px] mt-0.5" style={{ color: s.color }}>{hint}</p>}
      </div>
    </div>
  );
}

export function DeltaChip({ curr, prev, suffix = "" }: { curr: number | null; prev: number | null; suffix?: string }) {
  if (curr == null || prev == null) return null;
  const diff = +(curr - prev).toFixed(1);
  if (Math.abs(diff) < 0.05) return <span className="flex items-center gap-0.5 text-[10.5px] font-bold" style={{ color: "hsl(var(--muted-foreground))" }}><Minus className="h-3 w-3" />0</span>;
  const up = diff > 0;
  return (
    <span className="flex items-center gap-0.5 text-[10.5px] font-bold" style={{ color: up ? "hsl(160 84% 30%)" : "hsl(0 84% 48%)" }}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}{up ? "+" : ""}{diff}{suffix}
    </span>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <p className="text-center py-10 text-[12.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>{text}</p>;
}

export function SectionPanel({ title, icon: Icon, count, actions, children }: { title: string; icon: ElementType; count?: number; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-center justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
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

export function RankRow({ rank, title, subtitle, score, scoreSuffix, pct, pctLabel = "муваффақият", meterTone, extra, badge, avatar, onClick }: {
  rank?: number; title: string; subtitle?: string; score: number | string | null; scoreSuffix?: string; pct?: number | null; pctLabel?: string;
  meterTone: Tone; extra?: ReactNode; badge?: { text: string; tone: Tone }; avatar?: string; onClick?: () => void;
}) {
  const s = STATUS[meterTone];
  return (
    <div onClick={onClick}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${onClick ? "cursor-pointer hover:bg-[hsl(var(--accent)/0.5)]" : ""}`}>
      {rank != null && <span className="text-[11px] font-black w-5 text-center flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{rank}</span>}
      {avatar && (
        <Avatar className="h-8 w-8 rounded-lg flex-shrink-0">
          <AvatarFallback className="rounded-lg text-[10.5px] font-bold" style={{ background: s.bg, color: s.color }}>{avatar}</AvatarFallback>
        </Avatar>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{title}</p>
        {subtitle && <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{subtitle}</p>}
      </div>
      {pct !== undefined && (
        <div className="flex-shrink-0 w-24 hidden sm:block">
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%`, background: s.color }} />
          </div>
          <p className="text-[9.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{pct != null ? `${pct}% ${pctLabel}` : "—"}</p>
        </div>
      )}
      <div className="text-right flex-shrink-0" style={{ minWidth: 44 }}>
        <p className="text-[14px] font-black tabular-nums" style={{ color: score != null ? s.color : "hsl(var(--muted-foreground))" }}>{score ?? "—"}{score != null ? scoreSuffix ?? "" : ""}</p>
      </div>
      {extra}
      {badge && (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: STATUS[badge.tone].bg, color: STATUS[badge.tone].color }}>{badge.text}</span>
      )}
      {onClick && <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: "hsl(var(--muted-foreground))" }} />}
    </div>
  );
}

const CHART_TOOLTIP_STYLE = {
  contentStyle: { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 },
  labelStyle: { color: "hsl(var(--foreground))", fontWeight: 600 },
};

export function TrendCard({ title, data, hasForecast, valueLabel = "Балли миёна", yDomain = [0, 100] }: {
  title: string; data: { label: string; value: number | null; forecast: number | null }[]; hasForecast: boolean; valueLabel?: string; yDomain?: [number, number];
}) {
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title}</h2>
        </div>
        {hasForecast && <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: "hsl(243 75% 59% / 0.12)", color: PRIMARY }}>+ прогноз</span>}
      </div>
      <div className="p-5">
        {data.length < 2 ? (
          <EmptyState text="Барои тренд маълумоти кофӣ нест" />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data} margin={{ left: -12, right: 16, top: 8, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
              <YAxis domain={yDomain} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
              <ChartTooltip {...CHART_TOOLTIP_STYLE} formatter={(v: number) => [`${v}`, valueLabel]} />
              <Line type="monotone" dataKey="value" stroke={PRIMARY} strokeWidth={2} dot={{ r: 4, fill: PRIMARY }} activeDot={{ r: 6 }} connectNulls={false} />
              {hasForecast && <Line type="monotone" dataKey="forecast" stroke={PRIMARY} strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4, fill: "hsl(var(--card))", stroke: PRIMARY }} connectNulls />}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

export function Breadcrumb({ items }: { items: { label: string; active?: boolean; onClick?: () => void }[] }) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap text-[12.5px]">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />}
          <button type="button" onClick={it.onClick} disabled={!it.onClick}
            className="px-2.5 py-1 rounded-lg font-semibold transition-colors"
            style={it.active ? { background: "hsl(243 75% 59% / 0.1)", color: PRIMARY } : { color: "hsl(var(--muted-foreground))" }}>
            {it.label}
          </button>
        </span>
      ))}
    </div>
  );
}
