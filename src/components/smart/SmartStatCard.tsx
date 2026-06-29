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

const TONE_STYLES: Record<Tone, { iconBg: string; iconColor: string; barColor: string; glowClass: string }> = {
  blue:    { iconBg: "hsl(217 91% 60% / 0.12)", iconColor: "hsl(217 80% 44%)", barColor: "hsl(217,91%,60%)",  glowClass: "group-hover:[box-shadow:0_0_14px_hsl(217_91%_60%/0.18)]" },
  green:   { iconBg: "hsl(160 70% 36% / 0.12)", iconColor: "hsl(160 70% 28%)", barColor: "hsl(160,70%,44%)",  glowClass: "group-hover:[box-shadow:0_0_14px_hsl(160_70%_44%/0.18)]" },
  emerald: { iconBg: "hsl(160 70% 36% / 0.12)", iconColor: "hsl(160 70% 28%)", barColor: "hsl(160,84%,42%)",  glowClass: "group-hover:[box-shadow:0_0_14px_hsl(160_84%_42%/0.18)]" },
  amber:   { iconBg: "hsl(38 92% 50% / 0.13)",  iconColor: "hsl(38 88% 34%)",  barColor: "hsl(38,96%,54%)",   glowClass: "group-hover:[box-shadow:0_0_14px_hsl(38_96%_54%/0.18)]" },
  violet:  { iconBg: "hsl(263 80% 60% / 0.12)", iconColor: "hsl(263 78% 42%)", barColor: "hsl(263,90%,72%)",  glowClass: "group-hover:[box-shadow:0_0_14px_hsl(263_90%_72%/0.18)]" },
  rose:    { iconBg: "hsl(346 78% 52% / 0.12)", iconColor: "hsl(346 76% 38%)", barColor: "hsl(346,84%,61%)",  glowClass: "group-hover:[box-shadow:0_0_14px_hsl(346_84%_61%/0.18)]" },
  indigo:  { iconBg: "hsl(239 84% 60% / 0.12)", iconColor: "hsl(239 80% 42%)", barColor: "hsl(239,84%,67%)",  glowClass: "group-hover:[box-shadow:0_0_14px_hsl(239_84%_67%/0.18)]" },
  cyan:    { iconBg: "hsl(187 70% 42% / 0.12)", iconColor: "hsl(187 68% 28%)", barColor: "hsl(187,92%,55%)",  glowClass: "group-hover:[box-shadow:0_0_14px_hsl(187_92%_55%/0.18)]" },
  orange:  { iconBg: "hsl(22 90% 52% / 0.12)",  iconColor: "hsl(22 86% 36%)",  barColor: "hsl(22,95%,55%)",   glowClass: "group-hover:[box-shadow:0_0_14px_hsl(22_95%_55%/0.18)]" },
  slate:   { iconBg: "hsl(220 14% 46% / 0.12)", iconColor: "hsl(220 14% 38%)", barColor: "hsl(239,84%,67%)",  glowClass: "" },
  neutral: { iconBg: "hsl(220 14% 46% / 0.12)", iconColor: "hsl(220 14% 38%)", barColor: "hsl(239,84%,67%)",  glowClass: "" },
  info:    { iconBg: "hsl(239 84% 60% / 0.12)", iconColor: "hsl(239 80% 42%)", barColor: "hsl(239,84%,67%)",  glowClass: "" },
};

const SPARKLINE_HEIGHTS = [28, 52, 38, 78, 58, 88, 68];

export function SmartStatCard({
  label,
  value,
  icon: Icon,
  tone = "blue",
  delta,
  className,
  loading = false,
}: SmartStatCardProps) {
  const ts = TONE_STYLES[tone];
  const TrendIcon =
    delta?.direction === "up"   ? TrendingUp   :
    delta?.direction === "down" ? TrendingDown : Minus;

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl p-5",
        "transition-all duration-200",
        "md-hover-lift",
        className,
      )}
      style={{
        background: "hsl(var(--sm-surface, var(--card)))",
        border: "1px solid hsl(var(--sm-border-soft, var(--border)))",
        boxShadow: "var(--sm-shadow-xs, var(--md-elev-1))",
      }}
    >
      {/* Subtle gradient tint on hover */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-2xl"
        style={{ background: `${ts.iconBg.replace("0.12", "0.04")}` }}
      />

      {/* Top row */}
      <div className="relative flex items-start justify-between gap-3 mb-4">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.07em] leading-tight"
          style={{ color: "hsl(var(--sm-text-muted, var(--muted-foreground)))" }}
        >
          {label}
        </p>
        <div
          className="flex-shrink-0 flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-105"
          style={{ background: ts.iconBg }}
        >
          <Icon style={{ width: 18, height: 18, color: ts.iconColor }} strokeWidth={2.5} />
        </div>
      </div>

      {/* Value */}
      <div className="relative mb-4">
        {loading ? (
          <div
            className="h-9 w-20 rounded-lg md-shimmer"
            style={{ background: "hsl(var(--sm-surface-2, var(--muted)))" }}
          />
        ) : (
          <p
            className="text-[28px] font-bold tracking-tight leading-none font-variant-numeric"
            style={{
              color: "hsl(var(--sm-text, var(--foreground)))",
              fontVariantNumeric: "tabular-nums",
              letterSpacing: "-0.02em",
            }}
          >
            {value}
          </p>
        )}
      </div>

      {/* Bottom row: delta + sparkline */}
      <div className="relative flex items-end justify-between gap-2">
        {delta ? (
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-bold"
            style={{
              background:
                delta.direction === "up"   ? "hsl(160 60% 36% / 0.12)" :
                delta.direction === "down" ? "hsl(350 78% 52% / 0.12)" :
                                             "hsl(var(--sm-surface-2, var(--muted)))",
              color:
                delta.direction === "up"   ? "hsl(var(--sm-success, 152 60% 38%))" :
                delta.direction === "down" ? "hsl(var(--sm-danger, 0 78% 52%))"    :
                                             "hsl(var(--sm-text-muted, var(--muted-foreground)))",
            }}
          >
            <TrendIcon className="h-3 w-3 flex-shrink-0" strokeWidth={2.5} />
            <span>{delta.value}</span>
          </div>
        ) : (
          <div
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-semibold"
            style={{
              background: "hsl(var(--sm-surface-2, var(--muted)))",
              color: "hsl(var(--sm-text-subtle, var(--muted-foreground)))",
            }}
          >
            <Minus className="h-3 w-3" strokeWidth={2} />
            <span>Мӯътадил</span>
          </div>
        )}

        {/* Mini sparkline */}
        <div className="flex items-end gap-[3px] h-6 opacity-25 group-hover:opacity-55 transition-opacity duration-500">
          {SPARKLINE_HEIGHTS.map((h, i) => (
            <div
              key={i}
              className="w-1.5 rounded-full"
              style={{ height: `${h}%`, background: ts.barColor }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
