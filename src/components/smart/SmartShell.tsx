import { ReactNode, useEffect, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { SmartSidebar, SmartSidebarItem } from "./SmartSidebar";
import { SmartTopbar } from "./SmartTopbar";
import { SmartCommandPalette, useCommandPaletteShortcut } from "./SmartCommandPalette";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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

const COLLAPSE_KEY = "smart-sidebar-collapsed";

/**
 * Shared shell for ALL 15 SMART UMS role workspaces.
 * Linear/Notion minimal — desktop sidebar (collapsible) + mobile drawer.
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(COLLAPSE_KEY) === "1";
  });
  useCommandPaletteShortcut(setPaletteOpen);

  useEffect(() => {
    window.localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  // Keyboard shortcut: Cmd/Ctrl + B
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <TooltipProvider delayDuration={200}>
      <div className={cn("smart-shell flex min-h-screen w-full", className)}>
        {/* Desktop sidebar */}
        <SmartSidebar
          brand={brand}
          user={user}
          items={items}
          variant="desktop"
          collapsed={collapsed}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar with mobile menu trigger + collapse button */}
          <div className="flex items-center border-b border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface))]">
            {/* Mobile menu */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Open menu"
                  className="md:hidden grid h-14 w-14 place-items-center text-[hsl(var(--sm-text-muted))]"
                >
                  <Menu className="h-5 w-5" strokeWidth={2} />
                </button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[260px] p-0 bg-[hsl(var(--sm-sidebar))] border-r-0"
              >
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <SmartSidebar
                  brand={brand}
                  user={user}
                  items={items}
                  variant="drawer"
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            {/* Desktop collapse toggle */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={collapsed ? "Sidebar-ро кушоед" : "Sidebar-ро пинҳон кунед"}
                  onClick={() => setCollapsed((c) => !c)}
                  className="hidden md:grid h-14 w-12 place-items-center text-[hsl(var(--sm-text-muted))] hover:text-[hsl(var(--sm-text))] hover:bg-[hsl(var(--sm-muted))] transition-colors"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {collapsed ? "Кушодан" : "Пинҳон кардан"}{" "}
                <span className="ml-1 opacity-60">⌘B</span>
              </TooltipContent>
            </Tooltip>

            <div className="flex-1 min-w-0">
              <SmartTopbar onSearchClick={() => setPaletteOpen(true)} />
            </div>
          </div>

          <SmartCommandPalette items={items} open={paletteOpen} onOpenChange={setPaletteOpen} />

          <main className="flex-1 overflow-y-auto custom-scrollbar">
            <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1600px] mx-auto w-full">
              <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <h1 className="smart-page-h1 truncate">{pageTitle}</h1>
                  {pageSubtitle && <p className="smart-page-subtitle">{pageSubtitle}</p>}
                </div>
                {actions && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">
                    {actions}
                  </div>
                )}
              </div>
              {children}
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
