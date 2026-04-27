import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface LinearListRowProps {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  className?: string;
}

export function LinearListRow({
  leading,
  title,
  subtitle,
  trailing,
  onClick,
  className,
}: LinearListRowProps) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
        "border-b last:border-b-0 ln-divider",
        onClick && "hover:bg-[hsl(var(--ln-surface-2))]",
        className
      )}
    >
      {leading && <div className="shrink-0">{leading}</div>}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium text-[hsl(var(--ln-text))]">
          {title}
        </div>
        {subtitle && (
          <div className="truncate text-[12px] ln-text-muted">{subtitle}</div>
        )}
      </div>
      {trailing && (
        <div className="shrink-0 text-[12px] ln-text-muted">{trailing}</div>
      )}
    </Tag>
  );
}
