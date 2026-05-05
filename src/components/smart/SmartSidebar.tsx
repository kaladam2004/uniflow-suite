import { LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export interface SmartSidebarItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Optional group label — items with the same group are visually clustered */
  group?: string;
}

interface SmartSidebarProps {
  brand: string;
  user: { name: string; role: string; avatarUrl?: string | null };
  items: SmartSidebarItem[];
  /** Render variant: full sidebar (desktop) or in-drawer (mobile sheet) */
  variant?: "desktop" | "drawer";
  onNavigate?: () => void;
  /** Collapsed state — only icons visible (desktop only) */
  collapsed?: boolean;
}

export function SmartSidebar({
  brand,
  user,
  items,
  variant = "desktop",
  onNavigate,
  collapsed = false,
}: SmartSidebarProps) {
  const location = useLocation();
  const isCollapsed = collapsed && variant === "desktop";
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // Group items by their `group` field while preserving original order
  const groups: { name: string | null; items: SmartSidebarItem[] }[] = [];
  for (const item of items) {
    const key = item.group ?? null;
    const existing = groups.find((g) => g.name === key);
    if (existing) existing.items.push(item);
    else groups.push({ name: key, items: [item] });
  }

  return (
    <TooltipProvider delayDuration={150}>
      <aside
        className={cn(
          "smart-sidebar flex flex-col transition-all duration-500 ease-in-out relative z-40",
          variant === "desktop"
            ? isCollapsed
              ? "hidden w-[72px] shrink-0 md:flex"
              : "hidden w-[260px] shrink-0 md:flex"
            : "w-full h-full",
        )}
      >
        {/* Brand */}
        <div className={cn("smart-sidebar-brand flex items-center h-14 border-b-0", isCollapsed && "justify-center px-0")}>
          <div className="relative h-6 w-6 flex items-center justify-center mr-3 ml-1">
            <div className="absolute inset-0 bg-[hsl(var(--ng-indigo))] blur-[8px] opacity-40 animate-pulse rounded-full" />
            <span className="relative h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_10px_white]" />
          </div>
          {!isCollapsed && (
            <span className="text-[15px] font-black tracking-widest text-white uppercase truncate bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">
              {brand}
            </span>
          )}
        </div>

        {/* User profile card - Next Gen style */}
        <div className={cn("px-4 py-6", isCollapsed && "px-0 flex justify-center")}>
          <div className={cn(
            "relative group overflow-hidden transition-all duration-300",
            isCollapsed 
              ? "w-10 h-10 rounded-xl" 
              : "p-3 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/[0.08] hover:border-white/20"
          )}>
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-gradient-to-br from-white/10 to-transparent">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[12px] font-black text-white">
                    {initials}
                  </div>
                )}
                {/* Online status indicator */}
                <div className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[hsl(var(--sm-sidebar))] bg-emerald-500" />
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-bold text-white tracking-tight">{user.name}</div>
                  <div className="truncate text-[10px] font-medium text-[hsl(var(--ng-indigo))] uppercase tracking-wider opacity-80">
                    {user.role}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 overflow-y-auto py-2 custom-scrollbar px-3 space-y-1">
          {groups.map((g, idx) => (
            <div key={idx} className="space-y-1">
              {g.name && !isCollapsed && (
                <div className="px-3 pb-2 pt-4 text-[10px] font-black uppercase tracking-[0.2em] text-white/30">
                  {g.name}
                </div>
              )}
              {g.items.map((item) => {
                const active = item.end
                  ? location.pathname === item.to
                  : location.pathname === item.to ||
                    location.pathname.startsWith(item.to + "/");
                const Icon = item.icon;

                const link = (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={cn(
                      "group relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
                      active 
                        ? "bg-[hsl(var(--secondary)/0.12)] text-white" 
                        : "text-white/55 hover:text-white hover:bg-white/5",
                      isCollapsed && "justify-center px-0 h-11 w-11 mx-auto"
                    )}
                  >
                    {/* Active glow background — gold aurora */}
                    {active && (
                      <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-[hsl(var(--secondary)/0.18)] via-[hsl(var(--secondary)/0.05)] to-transparent border border-[hsl(var(--secondary)/0.28)] shadow-[0_0_18px_-4px_hsl(var(--secondary)/0.45)]" />
                    )}
                    
                    <Icon className={cn(
                      "h-4.5 w-4.5 shrink-0 transition-transform duration-300 relative z-10",
                      active ? "text-[hsl(var(--secondary))] scale-110 drop-shadow-[0_0_6px_hsl(var(--secondary)/0.6)]" : "group-hover:scale-110 group-hover:text-white"
                    )} strokeWidth={active ? 2.5 : 2} />
                    
                    {!isCollapsed && (
                      <span className={cn(
                        "truncate text-[13.5px] font-medium tracking-tight relative z-10",
                        active ? "text-white" : "text-white/70 group-hover:text-white"
                      )}>
                        {item.label}
                      </span>
                    )}

                    {/* Active indicator dot — gold */}
                    {active && !isCollapsed && (
                      <div className="ml-auto h-1.5 w-1.5 rounded-full bg-[hsl(var(--secondary))] shadow-[0_0_8px_hsl(var(--secondary))] relative z-10" />
                    )}
                  </NavLink>
                );

                if (isCollapsed) {
                  return (
                    <Tooltip key={item.to}>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right" className="bg-[hsl(var(--sm-sidebar))] border-white/10 text-white text-[11px] font-bold">
                        {item.label}
                      </TooltipContent>
                    </Tooltip>
                  );
                }
                return link;
              })}
            </div>
          ))}
        </nav>

        {/* System footer */}
        {!isCollapsed && (
          <div className="px-6 py-6 border-t border-white/5 mt-auto">
            <div className="flex items-center justify-between opacity-30 group hover:opacity-100 transition-opacity duration-300">
              <span className="text-[10px] font-bold tracking-widest uppercase">Smart UMS</span>
              <span className="text-[10px] font-medium opacity-50 font-mono">v2.6.0</span>
            </div>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
