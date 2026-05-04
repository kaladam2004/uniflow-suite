import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type SmartCardTone =
  | "default"
  | "blue"
  | "green"
  | "amber"
  | "violet"
  | "rose"
  | "slate"
  | "cyan"
  | "orange";

const toneWrapper: Record<SmartCardTone, string> = {
  default: "",
  blue:    "bg-blue-50/40 border-blue-100/80",
  green:   "bg-emerald-50/40 border-emerald-100/80",
  amber:   "bg-amber-50/40 border-amber-100/80",
  violet:  "bg-violet-50/40 border-violet-100/80",
  rose:    "bg-rose-50/40 border-rose-100/80",
  slate:   "bg-slate-50/60 border-slate-200/80",
  cyan:    "bg-cyan-50/40 border-cyan-100/80",
  orange:  "bg-orange-50/40 border-orange-100/80",
};

const toneIcon: Record<SmartCardTone, string> = {
  default: "bg-[hsl(var(--sm-surface-2))] text-[hsl(var(--sm-text-muted))]",
  blue:    "bg-blue-100/80 text-blue-600",
  green:   "bg-emerald-100/80 text-emerald-600",
  amber:   "bg-amber-100/80 text-amber-600",
  violet:  "bg-violet-100/80 text-violet-600",
  rose:    "bg-rose-100/80 text-rose-600",
  slate:   "bg-slate-100/80 text-slate-500",
  cyan:    "bg-cyan-100/80 text-cyan-600",
  orange:  "bg-orange-100/80 text-orange-600",
};

interface SmartCardProps {
  title?: string;
  number?: string | number;
  description?: string;
  /** Lucide icon shown in card header */
  icon?: LucideIcon;
  /** Override icon container classes (bg + text). Falls back to tone-derived class. */
  iconColor?: string;
  /** Soft tinted background + border. Default = neutral white. */
  tone?: SmartCardTone;
  /** Glassmorphism overlay */
  glass?: boolean;
  /** Action element in header (right side) */
  action?: ReactNode;
  /** Alias for action — matches PremiumCard API */
  actions?: ReactNode;
  /** Remove body padding (for flush tables / lists) */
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
  glass = false,
  action,
  actions,
  flush = false,
  children,
  className,
}: SmartCardProps) {
  const headerActions = actions ?? action;
  const hasHeader = title || headerActions || Icon || number !== undefined;

  return (
    <div
      className={cn(
        "smart-card",
        toneWrapper[tone],
        glass && "!bg-white/70 backdrop-blur-xl !border-white/60",
        className,
      )}
    >
      {hasHeader && (
        <div className="smart-card-header">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  iconColor
                    ? `bg-[hsl(var(--sm-surface-2))] ${iconColor}`
                    : toneIcon[tone],
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={2} />
              </div>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex min-w-0 items-center gap-1.5">
                {number !== undefined && (
                  <span className="text-[13px] font-semibold text-[hsl(var(--sm-text-muted))]">
                    {number}.
                  </span>
                )}
                {title && <h3 className="smart-card-title truncate">{title}</h3>}
              </div>
              {description && (
                <p className="text-[12px] text-[hsl(var(--sm-text-muted))] truncate">
                  {description}
                </p>
              )}
            </div>
          </div>
          {headerActions && <div className="shrink-0">{headerActions}</div>}
        </div>
      )}
      <div className={flush ? "smart-card-body--flush" : "smart-card-body"}>
        {children}
      </div>
    </div>
  );
}
