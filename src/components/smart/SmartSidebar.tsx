import { LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import i18n from "@/i18n";

export interface SmartSidebarItem {
  to: string;
  label: string;
  labelRu?: string;
  icon: LucideIcon;
  end?: boolean;
  group?: string;
  groupRu?: string;
}

interface SmartSidebarProps {
  brand: string;
  user: { name: string; role: string; avatarUrl?: string | null };
  items: SmartSidebarItem[];
  variant?: "desktop" | "drawer";
  onNavigate?: () => void;
  collapsed?: boolean;
  /** hex or hsl string for active accent. Defaults to indigo */
  accentColor?: string;
}

/* ── Per-role accent colors ─────────────────────────────────── */
const ROLE_ACCENTS: Record<string, string> = {
  rector:               "hsl(239 84% 67%)", // indigo
  super_admin:          "hsl(263 80% 65%)", // violet
  dean:                 "hsl(263 70% 62%)", // violet
  vice_dean:            "hsl(217 91% 62%)", // blue
  head_of_department:   "hsl(187 75% 46%)", // teal/cyan
  teacher:              "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  curator:              "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  student:              "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  parent:               "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  registrar:            "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  librarian:            "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  dormitory_manager:    "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  exam_manager:         "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  test_center_admin:    "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
  academic_council:     "hsl(239 84% 67%)", // indigo (matches Rector — the confirmed reference standard)
};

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

  const isRu = i18n.language === "ru";

  /* extract role slug from role label or from URL prefix */
  const roleSlug = Object.keys(ROLE_ACCENTS).find((k) => {
    const path = location.pathname;
    return path.startsWith(`/${k.replace(/_/g, "-")}`) ||
           path.startsWith(`/${k}`);
  }) ?? "rector";

  const accent = ROLE_ACCENTS[roleSlug] ?? "hsl(239 84% 67%)";

  const groups: { name: string | null; displayName: string | null; items: SmartSidebarItem[] }[] = [];
  for (const item of items) {
    const key = item.group ?? null;
    const existing = groups.find((g) => g.name === key);
    if (existing) existing.items.push(item);
    else {
      const displayName = key ? (isRu ? (item.groupRu ?? key) : key) : null;
      groups.push({ name: key, displayName, items: [item] });
    }
  }

  return (
    <TooltipProvider delayDuration={150}>
      <aside
        className={cn(
          "flex flex-col transition-all duration-300 ease-in-out relative z-40",
          variant === "desktop"
            ? isCollapsed
              ? "hidden w-[68px] shrink-0 md:flex h-full"
              : "hidden w-[252px] shrink-0 md:flex h-full"
            : "w-full h-full",
        )}
        style={{
          background: "hsl(var(--sm-sidebar, 240 8% 11%))",
          borderRight: "1px solid hsl(var(--sm-sidebar-border, 240 7% 16%))",
        }}
      >
        {/* ── Brand ─────────────────────────────────────────── */}
        <div
          className={cn(
            "flex items-center h-[60px] px-4 gap-3 flex-shrink-0",
            isCollapsed && "justify-center px-0"
          )}
          style={{ borderBottom: "1px solid hsl(var(--sm-sidebar-border, 240 7% 16%))" }}
        >
          <div
            className="h-8 w-8 flex-shrink-0 flex items-center justify-center rounded-xl shadow-lg"
            style={{
              background: `linear-gradient(135deg, ${accent} 0%, ${accent.replace(")", " / 0.7)").replace("hsl(", "hsl(")} 100%)`,
            }}
          >
            <span className="text-[11px] font-black text-white">S</span>
          </div>
          {!isCollapsed && (
            <span className="text-[14px] font-bold tracking-tight text-white/90 truncate">
              {brand}
            </span>
          )}
        </div>

        {/* ── User profile ──────────────────────────────────── */}
        {!isCollapsed ? (
          <div
            className="mx-3 mt-3 mb-1 p-3 rounded-xl flex items-center gap-3"
            style={{
              background: "hsl(var(--sm-sidebar-2, 240 7% 16%))",
              border: "1px solid hsl(var(--sm-sidebar-border, 240 7% 18%))",
            }}
          >
            <div className="relative h-8 w-8 flex-shrink-0">
              <div
                className="h-8 w-8 rounded-lg overflow-hidden flex items-center justify-center text-[11px] font-black text-white"
                style={{ background: `linear-gradient(135deg, ${accent} 0%, ${accent} 100%)` }}
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                ) : initials}
              </div>
              <div
                className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-[1.5px]"
                style={{
                  background: "hsl(152 60% 42%)",
                  borderColor: "hsl(var(--sm-sidebar, 240 8% 11%))",
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold leading-tight"
                style={{ color: "hsl(var(--sm-sidebar-text, 240 5% 88%))" }}>
                {user.name}
              </p>
              <p
                className="truncate text-[9.5px] font-bold uppercase tracking-wider mt-0.5"
                style={{ color: accent }}
              >
                {user.role}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex justify-center mt-3 mb-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="relative h-8 w-8 cursor-default">
                  <div
                    className="h-8 w-8 rounded-lg overflow-hidden flex items-center justify-center text-[11px] font-black text-white"
                    style={{ background: `linear-gradient(135deg, ${accent} 0%, ${accent} 100%)` }}
                  >
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                    ) : initials}
                  </div>
                  <div
                    className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-[1.5px]"
                    style={{
                      background: "hsl(152 60% 42%)",
                      borderColor: "hsl(var(--sm-sidebar, 240 8% 11%))",
                    }}
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right" className="text-[11px] font-semibold">
                {user.name}
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* ── Nav ───────────────────────────────────────────── */}
        <nav className="flex-1 overflow-y-auto px-2 pt-2 pb-4 space-y-0.5 custom-scrollbar">
          {groups.map((g, idx) => (
            <div key={idx} className={cn("mb-0.5", idx > 0 && "mt-3")}>
              {g.displayName && !isCollapsed && (
                <p
                  className="px-3 pb-1 pt-2 text-[9px] font-black uppercase tracking-[0.22em]"
                  style={{ color: "hsl(var(--sm-sidebar-muted, 240 4% 44%))" }}
                >
                  {g.displayName}
                </p>
              )}
              {g.displayName && isCollapsed && idx > 0 && (
                <div
                  className="mx-2 my-2 h-px"
                  style={{ background: "hsl(var(--sm-sidebar-border, 240 7% 18%))" }}
                />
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
                        "group relative flex items-center gap-2.5 py-2 rounded-lg transition-all duration-150",
                        isCollapsed ? "justify-center w-10 h-10 mx-auto px-0" : "px-3",
                      )}
                      style={active ? {
                        background: accent.replace(")", " / 0.14)"),
                        borderLeft: `2px solid ${accent}`,
                      } : {
                        borderLeft: "2px solid transparent",
                      }}
                    >
                      {/* hover overlay */}
                      <span
                        className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                        style={{ background: "hsl(var(--sm-sidebar-2, 240 7% 16%))" }}
                      />

                      <Icon
                        className="relative shrink-0 transition-colors duration-150"
                        style={{
                          width: isCollapsed ? 18 : 16,
                          height: isCollapsed ? 18 : 16,
                          color: active ? accent : "hsl(var(--sm-sidebar-text, 240 5% 64%))",
                          strokeWidth: active ? 2.5 : 2,
                        }}
                      />

                      {!isCollapsed && (
                        <span
                          className="relative truncate text-[13px] transition-colors duration-150"
                          style={{
                            fontWeight: active ? 600 : 400,
                            color: active
                              ? "hsl(var(--sm-sidebar-text, 240 5% 92%))"
                              : "hsl(var(--sm-sidebar-text, 240 5% 70%))",
                          }}
                        >
                          {isRu ? (item.labelRu ?? item.label) : item.label}
                        </span>
                      )}
                    </NavLink>
                  );

                  if (isCollapsed) {
                    return (
                      <Tooltip key={item.to}>
                        <TooltipTrigger asChild>{link}</TooltipTrigger>
                        <TooltipContent
                          side="right"
                          className="text-[11px] font-semibold bg-[hsl(240_7%_11%)] border-[hsl(240_6%_20%)] text-white shadow-xl"
                        >
                          {isRu ? (item.labelRu ?? item.label) : item.label}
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

        {/* ── Footer ────────────────────────────────────────── */}
        {!isCollapsed && (
          <div
            className="px-4 py-3 mt-auto flex items-center justify-between"
            style={{ borderTop: "1px solid hsl(var(--sm-sidebar-border, 240 7% 16%))" }}
          >
            <span
              className="text-[9px] font-black tracking-[0.28em] uppercase"
              style={{ color: "hsl(var(--sm-sidebar-muted, 240 4% 38%))" }}
            >
              SMART UMS
            </span>
            <span
              className="text-[9px] font-bold font-mono"
              style={{ color: accent }}
            >
              v3.0
            </span>
          </div>
        )}
      </aside>
    </TooltipProvider>
  );
}
