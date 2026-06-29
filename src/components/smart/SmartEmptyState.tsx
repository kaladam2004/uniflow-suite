import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SmartEmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  /** Tone controls icon accent color */
  tone?: "default" | "blue" | "amber" | "rose" | "emerald" | "violet";
}

const TONE_STYLES: Record<string, { bg: string; color: string }> = {
  default: { bg: "hsl(var(--sm-surface-2, var(--muted)))", color: "hsl(var(--sm-text-subtle, var(--muted-foreground)))" },
  blue:    { bg: "hsl(217 91% 60% / 0.10)", color: "hsl(217 80% 44%)" },
  amber:   { bg: "hsl(38 92% 50% / 0.10)",  color: "hsl(38 88% 36%)" },
  rose:    { bg: "hsl(346 78% 52% / 0.10)", color: "hsl(346 76% 40%)" },
  emerald: { bg: "hsl(160 70% 36% / 0.10)", color: "hsl(160 70% 30%)" },
  violet:  { bg: "hsl(263 80% 60% / 0.10)", color: "hsl(263 78% 44%)" },
};

export function SmartEmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  tone = "default",
}: SmartEmptyStateProps) {
  const ts = TONE_STYLES[tone];

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center py-16 px-6 text-center",
        "animate-in fade-in zoom-in-95 duration-350",
        className
      )}
    >
      {/* Icon container */}
      <div className="relative mb-5">
        <div
          className="absolute inset-0 blur-2xl rounded-full scale-150 opacity-40 pointer-events-none"
          style={{ background: ts.bg }}
        />
        <div
          className="relative flex items-center justify-center w-14 h-14 rounded-2xl"
          style={{
            background: ts.bg,
            border: "1px solid hsl(var(--sm-border-soft, var(--border)))",
            boxShadow: "var(--sm-shadow-sm, var(--md-elev-1))",
          }}
        >
          {Icon ? (
            <Icon
              style={{ width: 24, height: 24, color: ts.color }}
              strokeWidth={1.75}
            />
          ) : (
            <div
              className="h-6 w-6 rounded-lg"
              style={{ background: "hsl(var(--sm-surface-2, var(--muted)))" }}
            />
          )}
        </div>
      </div>

      <h3
        className="text-[16px] font-semibold tracking-tight mb-2"
        style={{ color: "hsl(var(--sm-text, var(--foreground)))" }}
      >
        {title}
      </h3>

      {description && (
        <p
          className="text-[13px] leading-relaxed max-w-[300px] mb-6"
          style={{ color: "hsl(var(--sm-text-muted, var(--muted-foreground)))" }}
        >
          {description}
        </p>
      )}

      {action && (
        <div className={cn(!description && "mt-6")}>
          {action}
        </div>
      )}
    </div>
  );
}
