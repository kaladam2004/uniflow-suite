import { LucideIcon, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone =
  | "blue" | "green" | "emerald" | "amber" | "violet" | "rose" | "indigo"
  | "cyan" | "orange" | "slate" | "neutral" | "info";

interface SmartStatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: Tone;
  delta?: { value: string; direction: "up" | "down" | "flat" };
  className?: string;
  loading?: boolean;
}

const TONE: Record<Tone, { accent: string; bar: string }> = {
  blue:    { accent: "nx-accent-blue",    bar: "hsl(217,91%,60%)" },
  green:   { accent: "nx-accent-emerald", bar: "hsl(160,84%,42%)" },
  emerald: { accent: "nx-accent-emerald", bar: "hsl(160,84%,42%)" },
  amber:   { accent: "nx-accent-amber",   bar: "hsl(38,96%,54%)"  },
  violet:  { accent: "nx-accent-violet",  bar: "hsl(263,90%,72%)" },
  rose:    { accent: "nx-accent-rose",    bar: "hsl(346,84%,61%)" },
  indigo:  { accent: "nx-accent-indigo",  bar: "hsl(239,84%,67%)" },
  cyan:    { accent: "nx-accent-cyan",    bar: "hsl(187,92%,55%)" },
  orange:  { accent: "nx-accent-amber",   bar: "hsl(22,95%,55%)"  },
  slate:   { accent: "nx-accent-indigo",  bar: "hsl(239,84%,67%)" },
  neutral: { accent: "nx-accent-indigo",  bar: "hsl(239,84%,67%)" },
  info:    { accent: "nx-accent-indigo",  bar: "hsl(239,84%,67%)" },
};

const SPARKLINE_HEIGHTS = [30, 55, 40, 80, 60, 90, 70];

export function SmartStatCard({
  label,
  value,
  icon: Icon,
  tone = "blue",
  delta,
  className,
  loading = false,
}: SmartStatCardProps) {
  const t = TONE[tone];
  const TrendIcon =
    delta?.direction === "up" ? TrendingUp :
    delta?.direction === "down" ? TrendingDown : Minus;

  return (
    <div className={cn("nx-card nx-stat p-5 group relative overflow-hidden", className)}>
      {/* Top row: label + icon */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <p className="nx-stat-label">{label}</p>
        <div className={cn("nx-stat-icon transition-all duration-300 group-hover:scale-105", t.accent)}>
          <Icon style={{ width: 18, height: 18 }} strokeWidth={2.5} />
        </div>
      </div>

      {/* Value */}
      <div className="mb-3">
        {loading ? (
          <div className="h-9 w-20 rounded-lg animate-pulse" style={{ background: "hsl(var(--nx-overlay))" }} />
        ) : (
          <p className="nx-stat-value">{value}</p>
        )}
      </div>

      {/* Bottom row: delta + sparkline */}
      <div className="flex items-end justify-between gap-2 mt-auto">
        {delta ? (
          <div className={cn(
            "inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider",
            delta.direction === "up"   ? "text-[hsl(var(--nx-emerald))]" :
            delta.direction === "down" ? "text-[hsl(var(--nx-rose))]"    :
                                         "text-[hsl(var(--nx-t4))]"
          )}
            style={{
              background:
                delta.direction === "up"   ? "hsl(var(--nx-emerald) / 0.10)" :
                delta.direction === "down" ? "hsl(var(--nx-rose) / 0.10)"    :
                                             "hsl(var(--nx-overlay))",
            }}
          >
            <TrendIcon className="h-3 w-3" strokeWidth={3} />
            <span>{delta.value}</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider"
            style={{ background: "hsl(var(--nx-overlay))", color: "hsl(var(--nx-t4))" }}
          >
            <Minus className="h-3 w-3" strokeWidth={2.5} />
            <span>Мӯътадил</span>
          </div>
        )}

        {/* Mini sparkline */}
        <div className="flex items-end gap-[3px] h-5 opacity-30 group-hover:opacity-60 transition-opacity duration-500">
          {SPARKLINE_HEIGHTS.map((h, i) => (
            <div
              key={i}
              className="w-1 rounded-full"
              style={{ height: `${h}%`, background: t.bar }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
