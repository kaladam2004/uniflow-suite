// Premium stat card with icon, label, value, optional delta.
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PremiumStatProps {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  delta?: { value: string; trend: "up" | "down" | "flat" };
  tone?: "primary" | "success" | "warning" | "info" | "violet" | "rose";
  className?: string;
}

const toneMap: Record<NonNullable<PremiumStatProps["tone"]>, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  info: "bg-info/10 text-info",
  violet: "bg-primary/10 text-primary", // Violet is primary in this theme
  rose: "bg-destructive/10 text-destructive",
};

export function PremiumStat({ icon, label, value, delta, tone = "primary", className }: PremiumStatProps) {
  return (
    <div className={cn("premium-stat", className)}>
      <div className={cn("premium-stat-icon-wrap", toneMap[tone])}>{icon}</div>
      <div className="premium-stat-label">{label}</div>
      <div className="premium-stat-value">{value}</div>
      {delta && (
        <div
          className={cn(
            "text-xs font-semibold mt-1 inline-flex items-center gap-1",
            delta.trend === "up" && "text-emerald-600",
            delta.trend === "down" && "text-rose-600",
            delta.trend === "flat" && "text-slate-400",
          )}
        >
          {delta.trend === "up" ? "↑" : delta.trend === "down" ? "↓" : "—"} {delta.value}
        </div>
      )}
    </div>
  );
}
