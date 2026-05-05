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

  return (
    <TooltipProvider delayDuration={200}>
      <div className={cn("flex min-h-screen w-full relative overflow-hidden bg-[hsl(var(--background))]", className)}>
        {/* Aurora brand ambient orbs */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none z-0"
          style={{
            background: "radial-gradient(ellipse 60% 40% at 80% 0%, hsl(262 83% 58% / 0.04) 0%, transparent 60%), radial-gradient(ellipse 50% 30% at 10% 100%, hsl(25 95% 55% / 0.03) 0%, transparent 60%)"
          }}
        />

        {/* Desktop sidebar */}
        <SmartSidebar
          brand={brand}
          user={user}
          items={items}
          variant="desktop"
          collapsed={collapsed}
        />

        <div className="flex min-w-0 flex-1 flex-col relative z-10">
          {/* Topbar */}
          <div className="flex items-center sticky top-0 z-30 bg-[hsl(var(--background)/0.95)] backdrop-blur-md border-b border-[hsl(var(--border))]" style={{ boxShadow: "var(--shadow-soft)" }}>
            {/* Mobile menu */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Open menu"
                  className="md:hidden grid h-14 w-14 place-items-center text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                >
                  <Menu className="h-5 w-5" strokeWidth={2} />
                </button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[280px] p-0 bg-[hsl(var(--background))] border-r border-[hsl(var(--border))]"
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
                  className="hidden md:grid h-14 w-12 place-items-center text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] hover:bg-[hsl(var(--accent))] transition-all duration-300"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[10px] bg-[hsl(var(--card))] border-[hsl(var(--border))] text-[hsl(var(--foreground))] shadow-md">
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
          <main className="flex-1 overflow-y-auto custom-scrollbar">
            <div className="px-4 md:px-6 py-6 md:py-10 max-w-[1600px] mx-auto w-full">
              <div className="mb-12 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
                <div className="min-w-0">
                  <h1 className="text-fluid-2xl font-black tracking-tight text-[hsl(var(--foreground))] truncate">
                    {pageTitle}
                  </h1>
                  {pageSubtitle && (
                    <p className="text-fluid-sm font-medium text-[hsl(var(--muted-foreground))] mt-2 flex items-center gap-2">
                      <span className="h-px w-6 bg-[hsl(var(--border))]" />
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

              <div className="animate-in fade-in slide-in-from-bottom-6 duration-700 ease-out">
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
