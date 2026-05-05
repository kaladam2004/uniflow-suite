import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SmartCardTone =
  | "default" | "blue" | "green" | "amber"
  | "violet"  | "rose" | "slate" | "cyan" | "orange";

const TONE_ACCENT: Record<SmartCardTone, string> = {
  default: "bg-white/5 text-white/50",
  blue:    "nx-accent-blue",
  green:   "nx-accent-emerald",
  amber:   "nx-accent-amber",
  violet:  "nx-accent-violet",
  rose:    "nx-accent-rose",
  slate:   "bg-white/5 text-white/40",
  cyan:    "nx-accent-cyan",
  orange:  "bg-orange-500/15 text-orange-400",
};

const TONE_BORDER: Record<SmartCardTone, string> = {
  default: "",
  blue:    "hover:border-blue-500/20",
  green:   "hover:border-emerald-500/20",
  amber:   "hover:border-amber-400/20",
  violet:  "hover:border-violet-500/20",
  rose:    "hover:border-rose-500/20",
  slate:   "",
  cyan:    "hover:border-cyan-400/20",
  orange:  "hover:border-orange-500/20",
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
      "nx-panel group overflow-hidden",
      TONE_BORDER[tone],
      className,
    )}>
      {/* Subtle glow blob on hover */}
      <div className="absolute -top-20 -right-20 w-40 h-40 blur-[60px] opacity-0 group-hover:opacity-10 transition-opacity duration-700 pointer-events-none rounded-full bg-white" />

      {hasHeader && (
        <div className="px-6 py-5 border-b border-white/[0.05] flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            {Icon && (
              <div className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/5 transition-all duration-500 group-hover:scale-110 group-hover:-rotate-6",
                iconColor || TONE_ACCENT[tone],
              )}>
                <Icon className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} strokeWidth={2.5} />
              </div>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              {number !== undefined && (
                <span className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">#{number}</span>
              )}
              {title && (
                <h3 className="text-[14px] font-bold text-white/90 tracking-tight truncate">{title}</h3>
              )}
              {description && (
                <p className="text-[11px] font-medium text-white/30 truncate uppercase tracking-[0.05em]">{description}</p>
              )}
            </div>
          </div>
          {headerActions && (
            <div className="shrink-0">{headerActions}</div>
          )}
        </div>
      )}

      <div className={cn("transition-all duration-300", flush ? "p-0" : "p-6")}>
        {children}
      </div>
    </div>
  );
}
