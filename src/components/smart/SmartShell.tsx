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
    <div className={cn("smart-shell flex min-h-screen w-full relative overflow-hidden", className)}>
      {/* Background Orbs for Premium Look */}
      <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[30%] h-[30%] bg-blue-500/5 rounded-full blur-[100px] pointer-events-none" />
      
      <SmartSidebar brand={brand} user={user} items={items} />
      <div className="flex min-w-0 flex-1 flex-col relative z-10">
        <SmartTopbar />
        <main className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="px-6 py-8 max-w-[1600px] mx-auto w-full">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div className="min-w-0">
                <h1 className="smart-page-h1 truncate leading-tight">{pageTitle}</h1>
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
