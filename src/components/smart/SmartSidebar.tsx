import { LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

export interface SmartSidebarItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

interface SmartSidebarProps {
  brand: string;
  user: { name: string; role: string; avatarUrl?: string | null };
  items: SmartSidebarItem[];
}

export function SmartSidebar({ brand, user, items }: SmartSidebarProps) {
  const location = useLocation();
  const initials = user.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="smart-sidebar hidden w-[240px] shrink-0 flex-col md:flex">
      {/* Brand */}
      <div className="smart-sidebar-brand">
        <span className="smart-sidebar-brand-dot" />
        <span className="text-[14px] font-semibold tracking-wide text-white">
          {brand}
        </span>
      </div>

      {/* User card */}
      <div className="smart-sidebar-user">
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
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium text-white">
            {user.name}
          </div>
          <div className="truncate text-[11px] text-[hsl(var(--sm-sidebar-muted))]">
            {user.role}
          </div>
        </div>
      </div>

      {/* Items */}
      <nav className="flex-1 overflow-y-auto py-2">
        {items.map((item) => {
          const active = item.end
            ? location.pathname === item.to
            : location.pathname === item.to ||
              location.pathname.startsWith(item.to + "/");
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              data-active={active}
              className="smart-sidebar-link"
            >
              <Icon className="smart-sidebar-icon" strokeWidth={1.75} />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-[hsl(var(--sm-sidebar-border))] px-5 py-3">
        <div className="text-[11px] text-[hsl(var(--sm-sidebar-muted))]">
          © 2025 SMART UMS
        </div>
        <div className="text-[10px] text-[hsl(var(--sm-sidebar-muted))]">
          Version 2.5.0
        </div>
      </div>
    </aside>
  );
}
