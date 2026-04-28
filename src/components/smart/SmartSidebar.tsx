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
          "smart-sidebar flex flex-col transition-[width] duration-200",
          variant === "desktop"
            ? isCollapsed
              ? "hidden w-[64px] shrink-0 md:flex"
              : "hidden w-[240px] shrink-0 md:flex"
            : "w-full h-full",
        )}
      >
        {/* Brand */}
        <div className={cn("smart-sidebar-brand", isCollapsed && "justify-center px-0")}>
          <span className="smart-sidebar-brand-dot" />
          {!isCollapsed && (
            <span className="text-[14px] font-semibold tracking-wide text-white truncate">
              {brand}
            </span>
          )}
        </div>

        {/* User card */}
        <div className={cn("smart-sidebar-user", isCollapsed && "justify-center px-0")}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-[12px] font-semibold text-white">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium text-white">{user.name}</div>
              <div className="truncate text-[11px] text-[hsl(var(--sm-sidebar-muted))]">
                {user.role}
              </div>
            </div>
          )}
        </div>

        {/* Items */}
        <nav className="flex-1 overflow-y-auto py-2">
          {groups.map((g, idx) => (
            <div
              key={idx}
              className={idx > 0 ? "mt-2 pt-2 border-t border-[hsl(var(--sm-sidebar-border))]" : ""}
            >
              {g.name && !isCollapsed && (
                <div className="px-5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--sm-sidebar-muted))]">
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
                    data-active={active}
                    onClick={onNavigate}
                    className={cn(
                      "smart-sidebar-link",
                      isCollapsed && "justify-center px-0 mx-2 rounded-md",
                    )}
                  >
                    <Icon className="smart-sidebar-icon" strokeWidth={1.75} />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );

                if (isCollapsed) {
                  return (
                    <Tooltip key={item.to}>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right" className="text-xs">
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

        {/* Footer */}
        {!isCollapsed && (
          <div className="border-t border-[hsl(var(--sm-sidebar-border))] px-5 py-3">
            <div className="text-[11px] text-[hsl(var(--sm-sidebar-muted))]">© 2025 SMART UMS</div>
            <div className="text-[10px] text-[hsl(var(--sm-sidebar-muted))]">Version 2.5.0</div>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
