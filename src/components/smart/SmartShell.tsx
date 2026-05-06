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

  const TOPBAR_BG = "linear-gradient(90deg, hsl(252 60% 18%) 0%, hsl(248 55% 14%) 100%)";
  const TOPBAR_BORDER = "1px solid hsl(252 45% 24%)";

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
                  className="md:hidden grid h-14 w-14 place-items-center text-white/50 hover:text-white transition-colors"
                >
                  <Menu className="h-5 w-5" strokeWidth={2} />
                </button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[280px] p-0"
                style={{ background: "linear-gradient(180deg, hsl(252 60% 18%) 0%, hsl(248 55% 14%) 100%)", border: "none" }}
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
                  className="hidden md:grid h-14 w-12 place-items-center text-white/40 hover:text-white hover:bg-white/5 transition-all duration-200"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px] bg-[hsl(252_55%_14%)] border-white/10 text-white shadow-xl">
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
          <main className="flex-1 overflow-y-auto custom-scrollbar min-h-0">
            <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1600px] mx-auto w-full">
              {/* Page title strip */}
              <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-fluid-2xl font-black tracking-tight text-[hsl(var(--foreground))] truncate">
                    {pageTitle}
                  </h1>
                  {pageSubtitle && (
                    <p className="text-fluid-sm font-medium text-[hsl(var(--muted-foreground))] mt-1.5 flex items-center gap-2">
                      <span className="h-px w-5 bg-[hsl(var(--border))]" />
                      {pageSubtitle}
                    </p>
                  )}
                </div>
                {actions && (
                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    {actions}
                  </div>
                )}
              </div>

              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
