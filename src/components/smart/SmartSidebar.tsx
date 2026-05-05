import { motion } from "framer-motion";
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
          "flex flex-col transition-all duration-500 ease-in-out relative z-40 bg-[#02040A]/80 backdrop-blur-2xl border-r border-white/5",
          variant === "desktop"
            ? isCollapsed
              ? "hidden w-[78px] shrink-0 md:flex"
              : "hidden w-[280px] shrink-0 md:flex"
            : "w-full h-full",
        )}
      >
        {/* Brand with animated glow */}
        <div className={cn("flex items-center h-16 px-6", isCollapsed && "justify-center px-0")}>
          <div className="relative h-7 w-7 flex items-center justify-center mr-3 ml-0.5">
            <div className="absolute inset-0 bg-[hsl(var(--nx-indigo))] blur-[12px] opacity-40 animate-pulse rounded-full" />
            <div className="relative h-3 w-3 rounded-full bg-white shadow-[0_0_15px_white]" />
          </div>
          {!isCollapsed && (
            <span className="text-[14px] font-black tracking-[0.2em] text-white uppercase truncate">
              {brand}
            </span>
          )}
        </div>

        {/* User profile - Refined Premium style */}
        <div className={cn("px-4 py-8", isCollapsed && "px-0 flex justify-center")}>
          <div className={cn(
            "relative group transition-all duration-500",
            isCollapsed 
              ? "w-11 h-11 rounded-2xl" 
              : "p-4 rounded-3xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] hover:border-white/10"
          )}>
            <div className="flex items-center gap-4">
              <div className="relative h-11 w-11 shrink-0 rounded-2xl border border-white/10 bg-gradient-to-br from-white/10 to-transparent p-0.5">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-full w-full object-cover rounded-[14px]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[13px] font-black text-white bg-white/5 rounded-[14px]">
                    {initials}
                  </div>
                )}
                {/* AI-Active status indicator */}
                <div className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-[3px] border-[#080B14] bg-[hsl(var(--nx-cyan))] shadow-[0_0_8px_hsl(var(--nx-cyan))]" />
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-white tracking-tight">{user.name}</div>
                  <div className="truncate text-[10px] font-black text-[hsl(var(--nx-indigo))] uppercase tracking-widest mt-0.5 opacity-80">
                    {user.role}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Navigation items - Minimal & Powerful */}
        <nav className="flex-1 overflow-y-auto py-4 custom-scrollbar px-3 space-y-1">
          {groups.map((g, idx) => (
            <div key={idx} className="space-y-1 mb-6">
              {g.name && !isCollapsed && (
                <div className="px-4 pb-3 pt-2 text-[10px] font-black uppercase tracking-[0.3em] text-white/20">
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
                      "group relative flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-all duration-500",
                      active 
                        ? "bg-white/[0.05] text-white" 
                        : "text-white/40 hover:text-white hover:bg-white/[0.03]",
                      isCollapsed && "justify-center px-0 h-12 w-12 mx-auto"
                    )}
                  >
                    {/* Active glow side indicator */}
                    {active && (
                      <div className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-[hsl(var(--nx-indigo))] rounded-full shadow-[0_0_15px_hsl(var(--nx-indigo))]" />
                    )}
                    
                    <Icon className={cn(
                      "h-5 w-5 shrink-0 transition-all duration-500",
                      active ? "text-[hsl(var(--nx-indigo))] drop-shadow-[0_0_8px_hsla(239,84%,67%,0.5)]" : "group-hover:text-white group-hover:scale-110"
                    )} strokeWidth={active ? 2.5 : 2} />
                    
                    {!isCollapsed && (
                      <span className={cn(
                        "truncate text-[14px] font-semibold tracking-tight transition-all duration-300",
                        active ? "text-white" : "text-white/60 group-hover:text-white group-hover:translate-x-1"
                      )}>
                        {item.label}
                      </span>
                    )}

                    {/* Active glow background pulse */}
                    {active && (
                      <div className="absolute inset-0 rounded-2xl bg-[hsl(var(--nx-indigo)/0.03)] border border-[hsl(var(--nx-indigo)/0.1)] pointer-events-none" />
                    )}
                  </NavLink>
                );

                if (isCollapsed) {
                  return (
                    <Tooltip key={item.to}>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right" className="bg-black border-white/10 text-white text-[11px] font-bold p-2 px-3 rounded-xl">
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
          <div className="px-8 py-8 border-t border-white/5 mt-auto">
            <div className="flex items-center justify-between opacity-20 hover:opacity-100 transition-all duration-500 cursor-default">
              <span className="text-[10px] font-black tracking-[0.3em] uppercase">NexGen OS</span>
              <span className="text-[9px] font-bold opacity-40 font-mono">v3.0.0</span>
            </div>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
