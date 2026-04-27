import { ReactNode } from "react";
import { cn } from "@/lib/utils";

type RoleTheme = "teacher" | "student" | "dean";

interface LinearShellProps {
  role: RoleTheme;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Top-level wrapper for Linear/Notion-style role pages.
 * Owns the role-themed CSS variables and the page header.
 */
export function LinearShell({
  role,
  title,
  subtitle,
  actions,
  children,
  className,
}: LinearShellProps) {
  return (
    <div
      data-role-theme={role}
      className={cn("ln-shell", className)}
    >
      <div className="mx-auto max-w-7xl px-6 py-8">
        <header className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="ln-h1 truncate">{title}</h1>
            {subtitle && (
              <p className="mt-1 text-[13px] ln-text-muted">{subtitle}</p>
            )}
          </div>
          {actions && (
            <div className="flex shrink-0 items-center gap-2">{actions}</div>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
