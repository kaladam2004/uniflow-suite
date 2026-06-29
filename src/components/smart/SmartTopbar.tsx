import { Bell, Calendar as CalendarIcon, Clock, LogOut, Moon, Search, Sun, User as UserIcon, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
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
  const { theme, setTheme } = useTheme();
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
    <header className="flex h-14 items-center gap-3 px-4 w-full">
      {/* Search trigger */}
      <button
        type="button"
        onClick={onSearchClick}
        className="relative group flex h-9 flex-1 max-w-md items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 text-left text-[13px] text-slate-400 transition-all duration-300 hover:bg-white hover:border-slate-300 hover:shadow-sm dark:border-[hsl(240_6%_22%)] dark:bg-[hsl(240_7%_13%)] dark:text-[hsl(240_5%_50%)] dark:hover:bg-[hsl(240_7%_15%)] dark:hover:border-[hsl(240_6%_26%)]"
      >
        <Search className="h-4 w-4 text-slate-300 group-hover:text-indigo-600 dark:text-[hsl(240_5%_40%)] dark:group-hover:text-[hsl(220_65%_62%)] transition-colors" strokeWidth={2.5} />
        <span className="flex-1 truncate font-medium">
          {lang === "ru" ? "Поиск по системе..." : "Ҷустуҷӯ дар система..."}
        </span>
        <div className="hidden sm:flex items-center gap-1 opacity-40">
          <kbd className="h-5 px-1.5 rounded border border-slate-200 bg-white dark:border-[hsl(240_6%_22%)] dark:bg-[hsl(240_7%_11%)] font-mono text-[9px] font-bold">⌘</kbd>
          <kbd className="h-5 px-1.5 rounded border border-slate-200 bg-white dark:border-[hsl(240_6%_22%)] dark:bg-[hsl(240_7%_11%)] font-mono text-[9px] font-bold">K</kbd>
        </div>
      </button>

      <div className="flex-1" />

      {/* Date / time */}
      <div className="hidden items-center gap-5 lg:flex">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-400 dark:text-[hsl(240_5%_45%)]">
          <CalendarIcon className="h-3.5 w-3.5 opacity-60" strokeWidth={2} />
          <span>{dateStr}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[12px] font-black text-indigo-600 dark:text-[hsl(220_65%_66%)]">
          <Clock className="h-3.5 w-3.5 opacity-60" strokeWidth={2} />
          <span className="font-mono tabular-nums">{timeStr}</span>
        </div>
      </div>

      <div className="h-4 w-px bg-slate-200 dark:bg-[hsl(240_6%_22%)] mx-1 hidden lg:block" />

      {/* Language switcher */}
      <div className="flex items-center p-0.5 rounded-xl border border-slate-200 bg-slate-100 dark:border-[hsl(240_6%_22%)] dark:bg-[hsl(240_7%_13%)]">
        <button
          type="button"
          onClick={() => switchLang("tg")}
          className={cn(
            "px-3 py-1 text-[10px] font-black tracking-tighter rounded-lg transition-all duration-300",
            lang === "tg"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-400 hover:text-slate-600 dark:text-[hsl(240_5%_50%)] dark:hover:text-white"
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
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-400 hover:text-slate-600 dark:text-[hsl(240_5%_50%)] dark:hover:text-white"
          )}
        >
          RU
        </button>
      </div>

      {/* Dark mode toggle */}
      <button
        type="button"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="group grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:border-[hsl(240_6%_22%)] dark:bg-[hsl(240_7%_13%)] dark:text-[hsl(240_5%_55%)] dark:hover:text-white dark:hover:bg-[hsl(240_6%_18%)] transition-all duration-300"
        aria-label="Ивази тема"
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4 group-hover:rotate-45 transition-transform duration-300" strokeWidth={2} />
        ) : (
          <Moon className="h-4 w-4 group-hover:rotate-12 transition-transform duration-300" strokeWidth={2} />
        )}
      </button>

      {/* Notifications */}
      <button
        type="button"
        onClick={() => navigate(notificationsPathFor(primaryRole))}
        className="relative group grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:border-[hsl(240_6%_22%)] dark:bg-[hsl(240_7%_13%)] dark:text-[hsl(240_5%_55%)] dark:hover:text-white dark:hover:bg-[hsl(240_6%_18%)] transition-all duration-300"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4 group-hover:scale-110 transition-transform" strokeWidth={2} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[hsl(var(--ng-rose))] px-1 text-[9px] font-black text-white shadow-[0_0_10px_hsla(346,84%,61%,0.5)]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* User menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-1.5 pr-3 hover:bg-slate-100 hover:border-slate-300 dark:border-[hsl(240_6%_22%)] dark:bg-[hsl(240_7%_13%)] dark:hover:bg-[hsl(240_6%_18%)] dark:hover:border-[hsl(240_6%_26%)] transition-all duration-300"
          >
            <div className="relative h-7 w-7 shrink-0 rounded-lg border border-slate-200 bg-white p-0.5">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={displayName} className="h-full w-full rounded-md object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[10px] font-black text-slate-400 uppercase">
                  {initials}
                </div>
              )}
            </div>
            <div className="hidden lg:block text-left">
              <div className="truncate text-[12px] font-bold text-slate-900 tracking-tight leading-none">
                {displayName}
              </div>
              <div className="truncate text-[9px] font-black text-slate-400 uppercase tracking-[0.1em] mt-1">
                {primaryRole ? t(`roles.${primaryRole}`) : "Корбар"}
              </div>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 bg-white dark:bg-[hsl(240_7%_11%)] border border-slate-200 dark:border-[hsl(240_6%_20%)] shadow-xl dark:shadow-[0_8px_32px_hsl(0_0%_0%/0.4)] p-2 rounded-2xl">
          <DropdownMenuLabel className="px-3 py-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-slate-900">{displayName}</span>
              <span className="text-[11px] font-medium text-slate-500">{user?.email}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="bg-slate-100 mx-1" />
          <div className="space-y-0.5 mt-1">
            <DropdownMenuItem onClick={() => navigate(profilePathFor(primaryRole))} className="rounded-xl px-3 py-2 text-slate-600 focus:bg-slate-50 transition-colors cursor-pointer">
              <UserIcon className="mr-3 h-4 w-4 opacity-40" />
              <span className="text-xs font-semibold">{t("common.profile") || "Профил"}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate(notificationsPathFor(primaryRole))} className="rounded-xl px-3 py-2 text-slate-600 focus:bg-slate-50 transition-colors cursor-pointer">
              <Bell className="mr-3 h-4 w-4 opacity-40" />
              <span className="text-xs font-semibold">{t("nav.notifications") || "Огоҳиҳо"}</span>
            </DropdownMenuItem>
            {primaryRole === "super_admin" && (
              <DropdownMenuItem onClick={() => navigate("/super-admin/settings")} className="rounded-xl px-3 py-2 text-slate-600 focus:bg-slate-50 transition-colors cursor-pointer">
                <Settings className="mr-3 h-4 w-4 opacity-40" />
                <span className="text-xs font-semibold">{t("nav.settings") || "Танзимот"}</span>
              </DropdownMenuItem>
            )}

            {/* Role Switcher */}
            {roles.length > 1 && (
              <>
                <DropdownMenuSeparator className="bg-slate-100 mx-1" />
                <DropdownMenuLabel className="px-3 py-2 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">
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
                        ? "bg-indigo-50 text-indigo-600" 
                        : "text-slate-600 focus:bg-slate-50"
                    )}
                  >
                    <div className={cn(
                      "mr-3 h-2 w-2 rounded-full",
                      activeRole === r.role ? "bg-indigo-600" : "bg-slate-200"
                    )} />
                    <span className="text-xs font-semibold">{t(`roles.${r.role}`)}</span>
                  </DropdownMenuItem>
                ))}
              </>
            )}
          </div>
          <DropdownMenuSeparator className="bg-slate-100 mx-1" />
          <DropdownMenuItem onClick={handleSignOut} className="rounded-xl px-3 py-2 text-[hsl(var(--nx-rose))] focus:bg-[hsl(var(--nx-rose)/0.1)] focus:text-[hsl(var(--nx-rose))] transition-all cursor-pointer mt-1">
            <LogOut className="mr-3 h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-widest">{t("common.logout") || "Баромад"}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
