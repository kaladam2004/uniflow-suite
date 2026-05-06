import { LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export interface SmartSidebarItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  group?: string;
}

interface SmartSidebarProps {
  brand: string;
  user: { name: string; role: string; avatarUrl?: string | null };
  items: SmartSidebarItem[];
  variant?: "desktop" | "drawer";
  onNavigate?: () => void;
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
          "flex flex-col transition-all duration-500 ease-in-out relative z-40",
          variant === "desktop"
            ? isCollapsed
              ? "hidden w-[72px] shrink-0 md:flex h-full"
              : "hidden w-[260px] shrink-0 md:flex h-full"
            : "w-full h-full",
        )}
        style={{
          background: "linear-gradient(180deg, hsl(252 60% 18%) 0%, hsl(248 55% 14%) 100%)",
          borderRight: "1px solid hsl(252 50% 24%)",
        }}
      >
        {/* Brand */}
        <div className={cn(
          "flex items-center h-[60px] px-5 gap-3 flex-shrink-0",
          "border-b border-white/10",
          isCollapsed && "justify-center px-0"
        )}>
          <div
            className="h-8 w-8 flex-shrink-0 flex items-center justify-center rounded-xl shadow-lg"
            style={{ background: "var(--gradient-primary)" }}
          >
            <span className="text-[11px] font-black text-white">S</span>
          </div>
          {!isCollapsed && (
            <span
              className="text-[15px] font-black tracking-tight text-white truncate"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              {brand}
            </span>
          )}
        </div>

        {/* User profile */}
        {!isCollapsed ? (
          <div
            className="mx-3 mt-4 mb-2 p-3 rounded-xl flex items-center gap-3"
            style={{ background: "hsl(252 50% 24%)", border: "1px solid hsl(252 45% 30%)" }}
          >
            <div className="relative h-9 w-9 flex-shrink-0">
              <div
                className="h-9 w-9 rounded-lg overflow-hidden flex items-center justify-center text-[12px] font-black text-white"
                style={{ background: "var(--gradient-primary)" }}
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                ) : initials}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[hsl(252_55%_16%)] bg-[hsl(var(--success))]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-white leading-tight">{user.name}</p>
              <p
                className="truncate text-[10px] font-bold uppercase tracking-wider mt-0.5"
                style={{ color: "hsl(var(--primary-glow))" }}
              >
                {user.role}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex justify-center mt-4 mb-2">
            <div className="relative h-9 w-9">
              <div
                className="h-9 w-9 rounded-lg overflow-hidden flex items-center justify-center text-[12px] font-black text-white"
                style={{ background: "var(--gradient-primary)" }}
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                ) : initials}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[hsl(252_55%_16%)] bg-[hsl(var(--success))]" />
            </div>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 pt-2 pb-4 space-y-0.5 custom-scrollbar">
          {groups.map((g, idx) => (
            <div key={idx} className={cn("mb-1", idx > 0 && "mt-4")}>
              {g.name && !isCollapsed && (
                <p
                  className="px-3 pb-1.5 pt-2 text-[9.5px] font-black uppercase tracking-[0.25em]"
                  style={{ color: "hsl(252 40% 65%)" }}
                >
                  {g.name}
                </p>
              )}
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const active = item.end
                    ? location.pathname === item.to
                    : location.pathname === item.to || location.pathname.startsWith(item.to + "/");
                  const Icon = item.icon;

                  const link = (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={cn(
                        "group relative flex items-center gap-3 py-2.5 rounded-xl transition-all duration-200",
                        isCollapsed ? "justify-center w-11 h-11 mx-auto px-0" : "px-3",
                      )}
                      style={
                        active
                          ? { background: "var(--gradient-primary)", boxShadow: "0 4px 14px hsl(262 83% 58% / 0.35)" }
                          : {}
                      }
                    >
                      {/* Hover overlay for inactive */}
                      {!active && (
                        <span className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                          style={{ background: "hsl(252 50% 30%)" }}
                        />
                      )}

                      <Icon
                        className={cn(
                          "relative shrink-0 transition-all duration-200",
                          isCollapsed ? "h-5 w-5" : "h-4 w-4",
                        )}
                        style={{ color: active ? "white" : "hsl(252 40% 72%)" }}
                        strokeWidth={active ? 2.5 : 2}
                      />

                      {!isCollapsed && (
                        <span
                          className="relative truncate text-[13px] transition-all duration-200"
                          style={{
                            fontWeight: active ? 600 : 500,
                            color: active ? "white" : "hsl(252 30% 78%)",
                          }}
                        >
                          {item.label}
                        </span>
                      )}
                    </NavLink>
                  );

                  if (isCollapsed) {
                    return (
                      <Tooltip key={item.to}>
                        <TooltipTrigger asChild>{link}</TooltipTrigger>
                        <TooltipContent side="right" className="text-[11px] font-semibold">
                          {item.label}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }
                  return link;
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        {!isCollapsed && (
          <div
            className="px-5 py-4 mt-auto flex items-center justify-between"
            style={{ borderTop: "1px solid hsl(252 45% 24%)" }}
          >
            <span className="text-[9.5px] font-black tracking-[0.25em] uppercase" style={{ color: "hsl(252 35% 50%)" }}>
              SMART UMS
            </span>
            <span className="text-[9px] font-bold font-mono" style={{ color: "hsl(var(--primary-glow))" }}>
              v3.0.0
            </span>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
