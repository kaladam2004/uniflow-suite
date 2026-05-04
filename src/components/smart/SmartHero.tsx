import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SmartHeroProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * Unified dark hero banner used across all role dashboards.
 * Background matches the sidebar color with a subtle crimson glow —
 * giving every workspace a consistent visual identity.
 */
export function SmartHero({
  eyebrow,
  title,
  subtitle,
  actions,
  className,
}: SmartHeroProps) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-xl p-6 text-white shadow-sm",
        className,
      )}
      style={{
        background:
          "linear-gradient(135deg, hsl(240 8% 11%) 0%, hsl(240 8% 17%) 55%, hsl(354 78% 25% / 0.6) 100%)",
      }}
    >
      {/* Crimson glow — top-right */}
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full"
        style={{
          background:
            "radial-gradient(circle, hsl(354 78% 52% / 0.2), transparent 70%)",
        }}
      />
      {/* Navy depth — bottom-left */}
      <div
        className="pointer-events-none absolute -bottom-10 left-1/3 h-40 w-64 rounded-full"
        style={{
          background:
            "radial-gradient(circle, hsl(218 60% 38% / 0.12), transparent 70%)",
        }}
      />

      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-1">
          {eyebrow && (
            <div className="text-[11px] font-semibold uppercase tracking-widest text-white/50">
              {eyebrow}
            </div>
          )}
          <h2 className="text-2xl font-bold tracking-tight md:text-[28px] leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="max-w-xl text-sm leading-relaxed text-white/65">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </section>
  );
}
