import { Bell, Calendar as CalendarIcon, Clock, LogOut, Search, User as UserIcon, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { ROLE_URL_PREFIX, getRoleDashboardPath } from "@/lib/role-utils";

function profilePathFor(role: string | null | undefined) {
  if (!role) return "/";
  const prefix = ROLE_URL_PREFIX[role as keyof typeof ROLE_URL_PREFIX];
  return prefix ? `${prefix}/profile` : "/";
}

function notificationsPathFor(role: string | null | undefined) {
  if (!role) return "/";
  const prefix = ROLE_URL_PREFIX[role as keyof typeof ROLE_URL_PREFIX];
  if (!prefix) return "/";
  const notificationsEnabledRoles = new Set([
    "academic_council",
    "student",
    "parent",
    "registrar",
    "librarian",
    "dormitory_manager",
    "exam_manager",
    "test_center_admin",
  ]);
  return notificationsEnabledRoles.has(role) ? `${prefix}/notifications` : `${prefix}/announcements`;
}

export function SmartTopbar({ onSearchClick }: { onSearchClick?: () => void } = {}) {
  const { t } = useTranslation();
  const { user, profile, roles, primaryRole, activeRole, setActiveRole, signOut } = useAuth();
  const navigate = useNavigate();
  const [now, setNow] = useState(new Date());
  const [lang, setLang] = useState<string>(i18n.language);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "unread")
      .then(({ count }) => setUnread(count ?? 0));
  }, [user]);

  const dateStr = now.toLocaleDateString(lang === "tg" ? "tg-TJ" : "ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });

  const displayName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "—";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const switchLang = (lng: "tg" | "ru") => {
    void i18n.changeLanguage(lng);
    setLang(lng);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <header className="flex h-14 items-center gap-6 px-4 w-full">
      {/* Search trigger - Premium Glass Search */}
      <button
        type="button"
        onClick={onSearchClick}
        className="relative group flex h-9 flex-1 max-w-md items-center gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-4 text-left text-[13px] text-white/40 transition-all duration-300 hover:bg-white/[0.06] hover:border-white/10"
      >
        <Search className="h-4 w-4 text-white/20 group-hover:text-[hsl(var(--nx-indigo))] transition-colors" strokeWidth={2.5} />
        <span className="flex-1 truncate font-medium">
          {lang === "ru" ? "Поиск по системе..." : "Ҷустуҷӯ дар система..."}
        </span>
        <div className="hidden sm:flex items-center gap-1 opacity-40">
          <kbd className="h-5 px-1.5 rounded border border-white/10 bg-white/5 font-mono text-[9px] font-bold">⌘</kbd>
          <kbd className="h-5 px-1.5 rounded border border-white/10 bg-white/5 font-mono text-[9px] font-bold">K</kbd>
        </div>
      </button>

      <div className="flex-1" />

      {/* Date / time - Premium Minimal */}
      <div className="hidden items-center gap-6 lg:flex">
        <div className="flex items-center gap-2 text-[12px] font-bold text-white/30 uppercase tracking-widest">
          <CalendarIcon className="h-3.5 w-3.5 opacity-50" strokeWidth={2.5} />
          <span>{dateStr}</span>
        </div>
        <div className="flex items-center gap-2 text-[12px] font-black text-[hsl(var(--nx-indigo))] tracking-widest">
          <Clock className="h-3.5 w-3.5 opacity-50" strokeWidth={2.5} />
          <span className="font-mono tabular-nums">{timeStr}</span>
        </div>
      </div>

      <div className="h-4 w-px bg-white/5 mx-2 hidden lg:block" />

      {/* Language switcher - Modern Toggle */}
      <div className="flex items-center p-0.5 rounded-xl border border-white/5 bg-white/[0.02]">
        <button
          type="button"
          onClick={() => switchLang("tg")}
          className={cn(
            "px-3 py-1 text-[10px] font-black tracking-tighter rounded-lg transition-all duration-300",
            lang === "tg"
              ? "bg-[hsl(var(--nx-indigo))] text-white shadow-[0_0_15px_hsla(239,84%,67%,0.4)]"
              : "text-white/30 hover:text-white/60"
          )}
        >
          TJ
        </button>
        <button
          type="button"
          onClick={() => switchLang("ru")}
          className={cn(
            "px-3 py-1 text-[10px] font-black tracking-tighter rounded-lg transition-all duration-300",
            lang === "ru"
              ? "bg-[hsl(var(--nx-indigo))] text-white shadow-[0_0_15px_hsla(239,84%,67%,0.4)]"
              : "text-white/30 hover:text-white/60"
          )}
        >
          RU
        </button>
      </div>

      {/* Notifications - Neon Pulse */}
      <button
        type="button"
        onClick={() => navigate(notificationsPathFor(primaryRole))}
        className="relative group grid h-9 w-9 place-items-center rounded-xl border border-white/5 bg-white/[0.02] text-white/40 hover:text-white hover:bg-white/[0.06] transition-all duration-300"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4 group-hover:scale-110 transition-transform" strokeWidth={2} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[hsl(var(--nx-rose))] px-1 text-[9px] font-black text-white shadow-[0_0_10px_hsla(346,84%,61%,0.5)]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* User menu - Glass Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-1.5 pr-3 hover:bg-white/[0.06] hover:border-white/10 transition-all duration-300"
          >
            <div className="relative h-7 w-7 shrink-0 rounded-lg border border-white/10 bg-gradient-to-br from-white/10 to-transparent p-0.5">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={displayName} className="h-full w-full rounded-md object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[10px] font-black text-white/80 uppercase">
                  {initials}
                </div>
              )}
            </div>
            <div className="hidden lg:block text-left">
              <div className="truncate text-[12px] font-bold text-white tracking-tight leading-none">
                {displayName}
              </div>
              <div className="truncate text-[9px] font-black text-white/30 uppercase tracking-[0.1em] mt-1">
                {primaryRole ? t(`roles.${primaryRole}`) : "Корбар"}
              </div>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 bg-[#0D1120]/90 backdrop-blur-2xl border-white/5 shadow-2xl p-2 rounded-2xl">
          <DropdownMenuLabel className="px-3 py-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-white">{displayName}</span>
              <span className="text-[11px] font-medium text-white/40">{user?.email}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-white/5 mx-1" />
          <div className="space-y-0.5 mt-1">
            <DropdownMenuItem onClick={() => navigate(profilePathFor(primaryRole))} className="rounded-xl px-3 py-2 text-white/70 focus:bg-white/5 focus:text-white transition-colors cursor-pointer">
              <UserIcon className="mr-3 h-4 w-4 opacity-40" />
              <span className="text-xs font-semibold">{t("common.profile") || "Профил"}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate(notificationsPathFor(primaryRole))} className="rounded-xl px-3 py-2 text-white/70 focus:bg-white/5 focus:text-white transition-colors cursor-pointer">
              <Bell className="mr-3 h-4 w-4 opacity-40" />
              <span className="text-xs font-semibold">{t("nav.notifications") || "Огоҳиҳо"}</span>
            </DropdownMenuItem>
            {primaryRole === "super_admin" && (
              <DropdownMenuItem onClick={() => navigate("/admin/settings")} className="rounded-xl px-3 py-2 text-white/70 focus:bg-white/5 focus:text-white transition-colors cursor-pointer">
                <Settings className="mr-3 h-4 w-4 opacity-40" />
                <span className="text-xs font-semibold">{t("nav.settings") || "Танзимот"}</span>
              </DropdownMenuItem>
            )}

            {/* Role Switcher */}
            {roles.length > 1 && (
              <>
                <DropdownMenuSeparator className="bg-white/5 mx-1" />
                <DropdownMenuLabel className="px-3 py-2 text-[10px] font-black text-white/30 uppercase tracking-[0.15em]">
                  {t("common.switchRole") || "Ивази нақш"}
                </DropdownMenuLabel>
                {roles.map((r) => (
                  <DropdownMenuItem
                    key={r.id}
                    onClick={() => {
                      setActiveRole(r.role);
                      navigate(getRoleDashboardPath(r.role));
                    }}
                    className={cn(
                      "rounded-xl px-3 py-2 transition-colors cursor-pointer",
                      activeRole === r.role 
                        ? "bg-[hsl(var(--nx-indigo)/0.15)] text-[hsl(var(--nx-indigo))]" 
                        : "text-white/70 focus:bg-white/5 focus:text-white"
                    )}
                  >
                    <div className={cn(
                      "mr-3 h-2 w-2 rounded-full",
                      activeRole === r.role ? "bg-[hsl(var(--nx-indigo))]" : "bg-white/20"
                    )} />
                    <span className="text-xs font-semibold">{t(`roles.${r.role}`)}</span>
                  </DropdownMenuItem>
                ))}
              </>
            )}
          </div>
          <DropdownMenuSeparator className="bg-white/5 mx-1" />
          <DropdownMenuItem onClick={handleSignOut} className="rounded-xl px-3 py-2 text-[hsl(var(--nx-rose))] focus:bg-[hsl(var(--nx-rose)/0.1)] focus:text-[hsl(var(--nx-rose))] transition-all cursor-pointer mt-1">
            <LogOut className="mr-3 h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-widest">{t("common.logout") || "Баромад"}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
