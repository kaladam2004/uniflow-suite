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
    <section className={cn("nx-hero-card", className)}>
      {/* Decorative grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.02]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-2">
          {eyebrow && (
            <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-[hsl(var(--nx-indigo))/0.8]">
              <span className="inline-block w-4 h-px bg-[hsl(var(--nx-indigo))/0.6]" />
              {eyebrow}
            </p>
          )}
          <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="max-w-xl text-sm leading-relaxed text-white/45 font-medium">{subtitle}</p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>
        )}
      </div>
    </section>
  );
}
