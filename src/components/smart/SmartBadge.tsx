import { cn } from "@/lib/utils";

type Variant = "success" | "warn" | "danger" | "info" | "neutral" | "violet" | "rose" | "amber" | "indigo";

interface SmartBadgeProps {
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
}

export function SmartBadge({ children, variant = "neutral", className }: SmartBadgeProps) {
  return (
    <span className={cn("smart-badge", `smart-badge--${variant}`, className)}>
      {children}
    </span>
  );
}
