import { ReactNode, useEffect, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { SmartSidebar, SmartSidebarItem } from "./SmartSidebar";
import { SmartTopbar } from "./SmartTopbar";
import { SmartCommandPalette, useCommandPaletteShortcut } from "./SmartCommandPalette";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";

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

  const TOPBAR_BG = "hsl(var(--card, 0 0% 100%))";
  const TOPBAR_BORDER = "1px solid hsl(var(--border))";

  return (
    <TooltipProvider delayDuration={200}>
      {/* h-screen + overflow-hidden: only main scrolls, sidebar scrolls independently */}
      <div className={cn("flex h-screen w-full overflow-hidden", className)}>

        {/* Desktop sidebar — has its own overflow-y-auto on the nav */}
        <SmartSidebar
          brand={brand}
          user={user}
          items={items}
          variant="desktop"
          collapsed={collapsed}
        />

        {/* Right column: topbar (fixed height) + scrollable main */}
        <div className="flex min-w-0 flex-1 flex-col bg-[hsl(var(--background))] overflow-hidden">

          {/* ── Topbar ── same dark-violet ecosystem as sidebar */}
          <div
            className="flex items-center flex-shrink-0 z-30"
            style={{ background: TOPBAR_BG, borderBottom: TOPBAR_BORDER }}
          >
            {/* Mobile menu */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Open menu"
                  className="md:hidden grid h-14 w-14 place-items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <Menu className="h-5 w-5" strokeWidth={2} />
                </button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[280px] p-0"
                style={{ background: "white", border: "none" }}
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

            {/* Desktop collapse toggle — styled for dark topbar */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={collapsed ? "Sidebar-ро кушоед" : "Sidebar-ро пинҳон кунед"}
                  onClick={() => setCollapsed((c) => !c)}
                  className="hidden md:grid h-14 w-12 place-items-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all duration-200"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px] bg-slate-900 border-slate-800 text-white shadow-xl">
                {collapsed ? "Кушодан" : "Пинҳон кардан"}{" "}
                <span className="ml-1 opacity-40 font-mono">⌘B</span>
              </TooltipContent>
            </Tooltip>

            <div className="flex-1 min-w-0">
              <SmartTopbar onSearchClick={() => setPaletteOpen(true)} />
            </div>
          </div>

          <SmartCommandPalette items={items} open={paletteOpen} onOpenChange={setPaletteOpen} />
          <MobileBottomNav />

          {/* ── Scrollable content — only this area scrolls ── */}
          <main
            className="flex-1 overflow-y-auto custom-scrollbar min-h-0"
            style={{ background: "hsl(var(--sm-bg, var(--background)))" }}
          >
            <div className="px-4 md:px-7 py-5 md:py-7 max-w-[1840px] mx-auto w-full">
              {/* Page header */}
              <div className="mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="min-w-0">
                  {/* Eyebrow rule */}
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className="h-1 w-4 rounded-full"
                      style={{ background: "hsl(var(--primary))" }}
                    />
                    <span
                      className="text-[10px] font-black uppercase tracking-[0.22em]"
                      style={{ color: "hsl(var(--primary))" }}
                    >
                      SMART UMS
                    </span>
                  </div>
                  <h1
                    className="text-fluid-xl font-bold tracking-tight truncate"
                    style={{ color: "hsl(var(--sm-text, var(--foreground)))" }}
                  >
                    {pageTitle}
                  </h1>
                  {pageSubtitle && (
                    <p
                      className="text-[13px] font-medium mt-1"
                      style={{ color: "hsl(var(--sm-text-muted, var(--muted-foreground)))" }}
                    >
                      {pageSubtitle}
                    </p>
                  )}
                </div>
                {actions && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                    {actions}
                  </div>
                )}
              </div>

              <div className="animate-in fade-in slide-in-from-bottom-3 duration-400 ease-out">
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
