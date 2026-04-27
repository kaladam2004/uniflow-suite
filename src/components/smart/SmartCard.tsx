import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SmartCardProps {
  title?: string;
  number?: string | number;
  action?: ReactNode;
  children?: ReactNode;
  flush?: boolean;
  className?: string;
}

export function SmartCard({
  title,
  number,
  action,
  children,
  flush = false,
  className,
}: SmartCardProps) {
  return (
    <div className={cn("smart-card", className)}>
      {(title || action) && (
        <div className="smart-card-header">
          <div className="flex min-w-0 items-center gap-2">
            {number !== undefined && (
              <span className="text-[13px] font-semibold text-[hsl(var(--sm-text-muted))]">
                {number}.
              </span>
            )}
            <h3 className="smart-card-title truncate">{title}</h3>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={flush ? "smart-card-body--flush" : "smart-card-body"}>
        {children}
      </div>
    </div>
  );
}
