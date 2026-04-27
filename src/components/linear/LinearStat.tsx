import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface LinearStatProps {
  label: string;
  value: string | number;
  hint?: string;
  trend?: { value: number; positive?: boolean };
  icon?: LucideIcon;
  loading?: boolean;
  className?: string;
}

export function LinearStat({
  label,
  value,
  hint,
  trend,
  icon: Icon,
  loading,
  className,
}: LinearStatProps) {
  return (
    <div
      className={cn(
        "ln-card p-4 flex flex-col gap-3 min-h-[104px] justify-between",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-medium ln-text-muted">{label}</span>
        {Icon && (
          <Icon className="h-4 w-4 ln-text-subtle" strokeWidth={1.75} />
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="text-[26px] font-semibold leading-none tracking-tight">
          {loading ? (
            <span className="inline-block h-7 w-16 rounded animate-pulse bg-[hsl(var(--ln-surface-2))]" />
          ) : (
            value
          )}
        </div>
        {trend && !loading && (
          <span
            className={cn(
              "text-[11px] font-medium tabular-nums",
              trend.positive
                ? "text-[hsl(var(--ln-success))]"
                : "text-[hsl(var(--ln-danger))]"
            )}
          >
            {trend.positive ? "+" : ""}
            {trend.value}%
          </span>
        )}
      </div>
      {hint && <div className="text-[11px] ln-text-subtle">{hint}</div>}
    </div>
  );
}
