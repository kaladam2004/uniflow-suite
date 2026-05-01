import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SmartEmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function SmartEmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: SmartEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-16 px-4 text-center animate-in fade-in zoom-in duration-300",
        className
      )}
    >
      <div className="relative mb-4">
        <div className="absolute inset-0 bg-primary/10 blur-2xl rounded-full scale-150 opacity-50" />
        {Icon ? (
          <div className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-background to-muted border border-border shadow-sm">
            <Icon className="h-8 w-8 text-primary/40" />
          </div>
        ) : (
          <div className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-background to-muted border border-border shadow-sm">
            <div className="h-8 w-8 rounded-md bg-muted animate-pulse" />
          </div>
        )}
      </div>
      <h3 className="text-lg font-bold tracking-tight text-foreground">{title}</h3>
      {description && (
        <p className="mt-2 text-sm text-muted-foreground max-w-[280px] leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
