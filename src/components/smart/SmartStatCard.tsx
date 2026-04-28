import { LucideIcon, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "blue" | "green" | "amber" | "violet" | "rose" | "cyan" | "orange" | "slate" | "neutral" | "info";

interface SmartStatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: Tone;
  delta?: { value: string; direction: "up" | "down" | "flat" };
  className?: string;
  loading?: boolean;
}

const toneMap: Record<Tone, { bg: string; fg: string }> = {
  blue:    { bg: "hsl(var(--sm-blue-soft))",   fg: "hsl(var(--sm-blue))" },
  green:   { bg: "hsl(var(--sm-green-soft))",  fg: "hsl(var(--sm-green))" },
  amber:   { bg: "hsl(var(--sm-amber-soft))",  fg: "hsl(var(--sm-amber))" },
  violet:  { bg: "hsl(var(--sm-violet-soft))", fg: "hsl(var(--sm-violet))" },
  rose:    { bg: "hsl(var(--sm-rose-soft))",   fg: "hsl(var(--sm-rose))" },
  cyan:    { bg: "hsl(var(--sm-cyan-soft))",   fg: "hsl(var(--sm-cyan))" },
  orange:  { bg: "hsl(var(--sm-orange-soft))", fg: "hsl(var(--sm-orange))" },
  slate:   { bg: "hsl(var(--sm-slate-soft))",  fg: "hsl(var(--sm-slate))" },
  neutral: { bg: "hsl(var(--sm-surface-2))",   fg: "hsl(var(--sm-text-muted))" },
  info:    { bg: "hsl(var(--sm-info-soft))",   fg: "hsl(var(--sm-info))" },
};

export function SmartStatCard({
  label,
  value,
  icon: Icon,
  tone = "blue",
  delta,
  className,
  loading = false,
}: SmartStatCardProps) {
  const colors = toneMap[tone];
  const Trend = delta?.direction === "up" ? TrendingUp : delta?.direction === "down" ? TrendingDown : Minus;

  return (
    <div className={cn("smart-card smart-stat", className)}>
      <div className="smart-stat-label">{label}</div>
      <div className="smart-stat-row">
        <div className="smart-stat-value">
          {loading ? (
            <span className="inline-block h-6 w-16 animate-pulse rounded bg-[hsl(var(--sm-surface-2))]" />
          ) : (
            value
          )}
        </div>
        <div
          className="smart-stat-icon"
          style={{ background: colors.bg, color: colors.fg }}
        >
          <Icon className="h-4 w-4" strokeWidth={2} />
        </div>
      </div>
      {delta ? (
        <div className={`smart-stat-delta smart-stat-delta--${delta.direction}`}>
          <Trend className="h-3 w-3" strokeWidth={2.5} />
          <span>{delta.value}</span>
        </div>
      ) : (
        <div className="smart-stat-delta smart-stat-delta--flat">
          <Minus className="h-3 w-3" strokeWidth={2.5} />
          <span>0% тағйирот</span>
        </div>
      )}
    </div>
  );
}
