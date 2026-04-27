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
 * Mirrors the Figma navy-sidebar design exactly.
 *
 * Layout: navy sidebar (256px) + white topbar (56px) + scrollable content.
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
        <main className="flex-1 overflow-y-auto">
          <div className="px-6 py-5">
            <div className="mb-5 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="smart-page-h1 truncate">{pageTitle}</h1>
                {pageSubtitle && (
                  <p className="smart-page-subtitle">{pageSubtitle}</p>
                )}
              </div>
              {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
