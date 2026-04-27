import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface LinearCardProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

const paddingMap = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-6",
};

export function LinearCard({
  children,
  className,
  interactive = false,
  padding = "md",
}: LinearCardProps) {
  return (
    <div
      className={cn(
        "ln-card",
        paddingMap[padding],
        interactive && "ln-card-hover",
        className
      )}
    >
      {children}
    </div>
  );
}

interface LinearCardHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function LinearCardHeader({
  title,
  description,
  action,
  className,
}: LinearCardHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 border-b ln-divider px-4 py-3",
        className
      )}
    >
      <div className="min-w-0">
        <h2 className="ln-h2">{title}</h2>
        {description && (
          <p className="mt-0.5 text-[12px] ln-text-muted">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
