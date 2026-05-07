import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SmartCardTone =
  | "default" | "blue" | "green" | "amber"
  | "violet"  | "rose" | "slate" | "cyan" | "orange"
  | "indigo" | "emerald";

const TONE_ACCENT: Record<SmartCardTone, string> = {
  default: "nx-accent-indigo",
  blue:    "nx-accent-blue",
  green:   "nx-accent-emerald",
  emerald: "nx-accent-emerald",
  amber:   "nx-accent-amber",
  violet:  "nx-accent-violet",
  rose:    "nx-accent-rose",
  slate:   "nx-accent-indigo",
  cyan:    "nx-accent-cyan",
  orange:  "nx-accent-amber",
  indigo:  "nx-accent-indigo",
};

const TONE_BORDER: Record<SmartCardTone, string> = {
  default: "",
  blue:    "hover:border-blue-500/20",
  green:   "hover:border-emerald-500/20",
  emerald: "hover:border-emerald-500/20",
  amber:   "hover:border-amber-400/20",
  violet:  "hover:border-violet-500/20",
  rose:    "hover:border-rose-500/20",
  slate:   "",
  cyan:    "hover:border-cyan-400/20",
  orange:  "hover:border-orange-500/20",
  indigo:  "hover:border-indigo-500/20",
};

interface SmartCardProps {
  title?: string;
  number?: string | number;
  description?: string;
  icon?: LucideIcon;
  iconColor?: string;
  tone?: SmartCardTone;
  glass?: boolean;
  action?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  children?: ReactNode;
  className?: string;
}

export function SmartCard({
  title,
  number,
  description,
  icon: Icon,
  iconColor,
  tone = "default",
  action,
  actions,
  flush = false,
  children,
  className,
}: SmartCardProps) {
  const headerActions = actions ?? action;
  const hasHeader = title || headerActions || Icon || number !== undefined;

  return (
    <div className={cn(
      "nx-card group relative overflow-hidden",
      TONE_BORDER[tone],
      className,
    )}>
      {hasHeader && (
        <div
          className="px-5 py-4 flex items-center justify-between gap-4"
          style={{ borderBottom: "1px solid hsl(var(--nx-line))" }}
        >
          <div className="flex min-w-0 items-center gap-3">
            {Icon && (
              <div className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-300 group-hover:scale-105",
                iconColor || TONE_ACCENT[tone],
              )}>
                <Icon style={{ width: 17, height: 17 }} strokeWidth={2.5} />
              </div>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              {number !== undefined && (
                <span className="text-[9px] font-black uppercase tracking-[0.2em]"
                  style={{ color: "hsl(var(--nx-t4))" }}>
                  #{number}
                </span>
              )}
              {title && (
                <h3 className="text-[14px] font-bold tracking-tight truncate"
                  style={{ color: "hsl(var(--nx-t1))" }}>
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-[11px] font-medium truncate uppercase tracking-[0.05em]"
                  style={{ color: "hsl(var(--nx-t3))" }}>
                  {description}
                </p>
              )}
            </div>
          </div>
          {headerActions && (
            <div className="shrink-0">{headerActions}</div>
          )}
        </div>
      )}

      <div className={cn("transition-all duration-300", flush ? "p-0" : "p-5")}>
        {children}
      </div>
    </div>
  );
}
