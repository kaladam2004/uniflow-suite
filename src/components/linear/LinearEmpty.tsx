import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface LinearEmptyProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  className?: string;
}

export function LinearEmpty({
  icon: Icon,
  title,
  description,
  className,
}: LinearEmptyProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 py-10 text-center",
        className
      )}
    >
      {Icon && (
        <div className="rounded-full bg-[hsl(var(--ln-surface-2))] p-3">
          <Icon
            className="h-5 w-5 ln-text-subtle"
            strokeWidth={1.75}
          />
        </div>
      )}
      <p className="text-[13px] font-medium text-[hsl(var(--ln-text))]">
        {title}
      </p>
      {description && (
        <p className="max-w-xs text-[12px] ln-text-muted">{description}</p>
      )}
    </div>
  );
}
