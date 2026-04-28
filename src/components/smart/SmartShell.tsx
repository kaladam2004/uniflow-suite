import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SmartSidebar, SmartSidebarItem } from "./SmartSidebar";
import { SmartTopbar } from "./SmartTopbar";

interface SmartShellProps {
  brand?: string;
  user: { name: string; role: string; avatarUrl?: string | null };
  items: SmartSidebarItem[];
  pageTitle: string;
  pageSubtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Shared shell for ALL 15 SMART UMS role workspaces.
 * Linear/Notion minimal — no decorative blur orbs, hairline borders.
 */
export function SmartShell({
  brand = "SMART UMS",
  user,
  items,
  pageTitle,
  pageSubtitle,
  actions,
  children,
  className,
}: SmartShellProps) {
  return (
    <div className={cn("smart-shell flex min-h-screen w-full", className)}>
      <SmartSidebar brand={brand} user={user} items={items} />
      <div className="flex min-w-0 flex-1 flex-col">
        <SmartTopbar />
        <main className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="px-6 py-8 max-w-[1600px] mx-auto w-full">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div className="min-w-0">
                <h1 className="smart-page-h1 truncate">{pageTitle}</h1>
                {pageSubtitle && (
                  <p className="smart-page-subtitle">{pageSubtitle}</p>
                )}
              </div>
              {actions && <div className="flex shrink-0 items-center gap-3">{actions}</div>}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
