// Premium page wrapper — Apple-style generous spacing, soft radial backgrounds.
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PremiumPageProps {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  narrow?: boolean;
  className?: string;
  children: ReactNode;
}

export function PremiumPage({ eyebrow, title, subtitle, actions, narrow, className, children }: PremiumPageProps) {
  return (
    <div className={cn("premium-page", className)}>
      <div className={cn(narrow && "premium-page-narrow")}>
        <header className="premium-header">
          <div className="min-w-0 flex-1">
            {eyebrow && <div className="premium-eyebrow">{eyebrow}</div>}
            <h1 className="premium-h1">{title}</h1>
            {subtitle && <p className="premium-subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}
