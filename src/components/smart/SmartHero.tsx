import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SmartHeroProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
}

export function SmartHero({ eyebrow, title, subtitle, actions, className }: SmartHeroProps) {
  return (
    <section className={cn("nx-hero rounded-2xl p-6 md:p-8 mb-6", className)}>
      <div className="nx-hero-grid" />

      <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-2">
          {eyebrow && (
            <p
              className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em]"
              style={{ color: "hsl(var(--nx-indigo) / 0.75)" }}
            >
              <span className="inline-block w-4 h-px" style={{ background: "hsl(var(--nx-indigo) / 0.5)" }} />
              {eyebrow}
            </p>
          )}
          <h2
            className="text-2xl md:text-3xl font-black tracking-tight leading-tight"
            style={{ color: "hsl(var(--nx-t1))" }}
          >
            {title}
          </h2>
          {subtitle && (
            <p
              className="max-w-xl text-sm leading-relaxed font-medium"
              style={{ color: "hsl(var(--nx-t3))" }}
            >
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>
        )}
      </div>
    </section>
  );
}
