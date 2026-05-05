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
  primary: "bg-[hsl(var(--ng-indigo)/0.1)] text-[hsl(var(--ng-indigo))]",
  success: "bg-emerald-500/10 text-emerald-500",
  warning: "bg-amber-500/10 text-amber-500",
  info: "bg-[hsl(var(--ng-cyan)/0.1)] text-[hsl(var(--ng-cyan))]",
  violet: "bg-[hsl(var(--ng-violet)/0.1)] text-[hsl(var(--ng-violet))]",
  rose: "bg-[hsl(var(--ng-rose)/0.1)] text-[hsl(var(--ng-rose))]",
};

export function PremiumStat({ icon, label, value, delta, tone = "primary", className }: PremiumStatProps) {
  return (
    <div className={cn("ng-card p-6 group hover:border-[hsl(var(--ng-indigo)/0.3)] transition-all duration-500", className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 mb-1">{label}</p>
          <h4 className="text-2xl font-black tracking-tight text-foreground">{value}</h4>
          
          {delta && (
            <div
              className={cn(
                "text-[10px] font-bold mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full",
                delta.trend === "up" && "bg-emerald-500/10 text-emerald-600",
                delta.trend === "down" && "bg-rose-500/10 text-rose-600",
                delta.trend === "flat" && "bg-slate-500/10 text-slate-500",
              )}
            >
              <span className="text-[8px]">{delta.trend === "up" ? "▲" : delta.trend === "down" ? "▼" : "•"}</span>
              {delta.value}
            </div>
          )}
        </div>

        <div className={cn(
          "h-12 w-12 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 shadow-lg shadow-black/5", 
          toneMap[tone]
        )}>
          {icon}
        </div>
      </div>

      {/* Decorative background element */}
      <div className={cn(
        "absolute -bottom-6 -right-6 h-24 w-24 rounded-full blur-[40px] opacity-10 transition-opacity duration-500 group-hover:opacity-20",
        tone === "primary" ? "bg-[hsl(var(--ng-indigo))]" : 
        tone === "success" ? "bg-emerald-500" :
        tone === "warning" ? "bg-amber-500" :
        tone === "info" ? "bg-[hsl(var(--ng-cyan))]" :
        tone === "violet" ? "bg-[hsl(var(--ng-violet))]" : "bg-[hsl(var(--ng-rose))]"
      )} />
    </div>
  );
}
