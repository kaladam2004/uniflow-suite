import { motion } from "framer-motion";
import { LucideIcon, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone =
  | "blue" | "green" | "amber" | "violet" | "rose"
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

const TONE: Record<Tone, { accent: string; glow: string; bar: string }> = {
  blue:    { accent: "nx-accent-blue",    glow: "bg-blue-500",    bar: "hsl(217,91%,60%)" },
  green:   { accent: "nx-accent-emerald", glow: "bg-emerald-500", bar: "hsl(160,84%,42%)" },
  amber:   { accent: "nx-accent-amber",   glow: "bg-amber-400",   bar: "hsl(38,96%,54%)"  },
  violet:  { accent: "nx-accent-violet",  glow: "bg-violet-500",  bar: "hsl(263,90%,72%)" },
  rose:    { accent: "nx-accent-rose",    glow: "bg-rose-500",    bar: "hsl(346,84%,61%)" },
  cyan:    { accent: "nx-accent-cyan",    glow: "bg-cyan-400",    bar: "hsl(187,92%,55%)" },
  orange:  { accent: "nx-accent-rose",    glow: "bg-orange-500",  bar: "hsl(22,95%,55%)"  },
  slate:   { accent: "bg-white/5 text-white/40",  glow: "bg-white",  bar: "rgba(255,255,255,0.2)" },
  neutral: { accent: "bg-white/5 text-white/40",  glow: "bg-white",  bar: "rgba(255,255,255,0.2)" },
  info:    { accent: "nx-accent-indigo",  glow: "bg-indigo-500",  bar: "hsl(239,84%,67%)" },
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
    <div className={cn("nx-stat-v2 group overflow-hidden", className)}>
      {/* Soft glow blob on hover */}
      <div className={cn(
        "absolute -top-10 -right-10 w-28 h-28 blur-[50px] opacity-0 group-hover:opacity-25 transition-opacity duration-700 pointer-events-none rounded-full",
        t.glow
      )} />

      {/* Top row: label + icon */}
      <div className="flex items-center justify-between gap-3 relative z-10">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/35">{label}</p>
        <div className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/5 transition-all duration-500 group-hover:scale-110 group-hover:-rotate-6",
          t.accent
        )}>
          <Icon className="h-4 w-4" strokeWidth={2.5} />
        </div>
      </div>

      {/* Value */}
      <div className="relative z-10">
        {loading ? (
          <div className="nx-skeleton h-9 w-20 rounded-lg" />
        ) : (
          <motion.p
            className="text-[32px] font-black tracking-tight leading-none nx-gradient-text"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16,1,0.3,1] }}
          >
            {value}
          </motion.p>
        )}
      </div>

      {/* Bottom row: delta + sparkline */}
      <div className="flex items-end justify-between gap-2 relative z-10 mt-auto">
        {delta ? (
          <div className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider",
            delta.direction === "up"   ? "bg-emerald-500/10 text-emerald-400" :
            delta.direction === "down" ? "bg-rose-500/10    text-rose-400"    :
                                         "bg-white/5        text-white/30"
          )}>
            <TrendIcon className="h-3 w-3" strokeWidth={3} />
            <span>{delta.value}</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] text-[10px] font-bold text-white/20 uppercase tracking-wider">
            <Minus className="h-3 w-3" strokeWidth={2.5} />
            <span>Мӯътадил</span>
          </div>
        )}

        {/* Mini sparkline */}
        <div className="flex items-end gap-[3px] h-5 opacity-20 group-hover:opacity-50 transition-opacity duration-500">
          {SPARKLINE_HEIGHTS.map((h, i) => (
            <motion.div
              key={i}
              className="w-1 rounded-full"
              style={{ height: `${h}%`, background: t.bar }}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: 0.3 + i * 0.05, duration: 0.4, ease: "backOut" }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
