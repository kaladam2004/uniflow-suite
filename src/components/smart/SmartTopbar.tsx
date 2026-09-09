import { Bell, Calendar as CalendarIcon, Clock, LogOut, Moon, Search, Sun, User as UserIcon, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "next-themes";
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
    "dean",
    "vice_dean",
    "head_of_department",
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
    const refetchUnread = () => {
      void supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "unread")
        .then(({ count }) => setUnread(count ?? 0));
    };
    refetchUnread();

    // Live badge: re-count on every INSERT/UPDATE affecting this user's own
    // notifications (a new one arriving, or one being marked read elsewhere),
    // instead of only ever fetching once on mount.
    const channel = supabase
      .channel(`topbar-notifications-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        refetchUnread,
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const dateStr = now.toLocaleDateString(lang === "tg" ? "tg-TJ" : "ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // A person can hold several assignment rows of the *same* role (e.g. a
  // curator of two groups) — the switcher operates at the role-type level
  // (see useCuratorGroup: "curators see only one group, no selector"), so
  // duplicates by role would just show the identical label twice for no
  // reason. Show each distinct role once.
  const switchableRoles = Array.from(new Map(roles.map((r) => [r.role, r])).values());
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
    <header className="flex h-14 items-center gap-2 sm:gap-3 px-2 sm:px-4 w-full min-w-0">
      {/* Search trigger — icon-only on mobile, full pill from sm: up */}
      <button
        type="button"
        onClick={onSearchClick}
        aria-label={lang === "ru" ? "Поиск по системе" : "Ҷустуҷӯ дар система"}
        className="relative group flex h-9 w-9 sm:w-auto flex-shrink-0 sm:flex-1 sm:max-w-md items-center justify-center sm:justify-start gap-3 rounded-xl sm:px-4 text-left text-[13px] transition-all duration-300"
        style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}
      >
        <Search className="h-4 w-4 group-hover:opacity-100 opacity-60 transition-colors flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} strokeWidth={2.5} />
        <span className="hidden sm:block flex-1 truncate font-medium">
          {lang === "ru" ? "Поиск по системе..." : "Ҷустуҷӯ дар система..."}
        </span>
        <div className="hidden sm:flex items-center gap-1 opacity-50">
          <kbd className="h-5 px-1.5 rounded font-mono text-[9px] font-bold" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>⌘</kbd>
          <kbd className="h-5 px-1.5 rounded font-mono text-[9px] font-bold" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>K</kbd>
        </div>
      </button>

      <div className="flex-1 min-w-0" />

      {/* Date / time */}
      <div className="hidden items-center gap-5 lg:flex">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
          <CalendarIcon className="h-3.5 w-3.5 opacity-60" strokeWidth={2} />
          <span>{dateStr}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[12px] font-black" style={{ color: "hsl(var(--primary))" }}>
          <Clock className="h-3.5 w-3.5 opacity-60" strokeWidth={2} />
          <span className="font-mono tabular-nums">{timeStr}</span>
        </div>
      </div>

      <div className="h-4 w-px mx-1 hidden lg:block" style={{ background: "hsl(var(--border))" }} />

      {/* Language switcher */}
      <div className="flex items-center p-0.5 rounded-xl flex-shrink-0" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.6)" }}>
        <button
          type="button"
          onClick={() => switchLang("tg")}
          className="px-3 py-1 text-[10px] font-black tracking-tighter rounded-lg transition-all duration-300"
          style={lang === "tg" ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" } : { color: "hsl(var(--muted-foreground))" }}
        >
          TJ
        </button>
        <button
          type="button"
          onClick={() => switchLang("ru")}
          className="px-3 py-1 text-[10px] font-black tracking-tighter rounded-lg transition-all duration-300"
          style={lang === "ru" ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" } : { color: "hsl(var(--muted-foreground))" }}
        >
          RU
        </button>
      </div>

      {/* Dark mode toggle */}
      <button
        type="button"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="group grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl transition-all duration-300 hover:opacity-80"
        style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}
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
        className="relative group grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl transition-all duration-300 hover:opacity-80"
        style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4 group-hover:scale-110 transition-transform" strokeWidth={2} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-black text-white shadow-[0_0_10px_hsla(346,84%,61%,0.5)]" style={{ background: "hsl(var(--destructive))" }}>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* User menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-3 rounded-xl p-1.5 pr-1.5 lg:pr-3 transition-all duration-300 hover:opacity-90 flex-shrink-0"
            style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.6)" }}
          >
            <div className="relative h-7 w-7 shrink-0 rounded-lg p-0.5" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={displayName} className="h-full w-full rounded-md object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[10px] font-black uppercase" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {initials}
                </div>
              )}
            </div>
            <div className="hidden lg:block text-left">
              <div className="truncate text-[12px] font-bold tracking-tight leading-none" style={{ color: "hsl(var(--foreground))" }}>
                {displayName}
              </div>
              <div className="truncate text-[9px] font-black uppercase tracking-[0.1em] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                {primaryRole ? t(`roles.${primaryRole}`) : "Корбар"}
              </div>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 p-2 rounded-2xl shadow-xl" style={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }}>
          <DropdownMenuLabel className="px-3 py-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>{displayName}</span>
              <span className="text-[11px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{user?.email}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator style={{ background: "hsl(var(--border))" }} className="mx-1" />
          <div className="space-y-0.5 mt-1">
            <DropdownMenuItem onClick={() => navigate(profilePathFor(primaryRole))} className="rounded-xl px-3 py-2 cursor-pointer" style={{ color: "hsl(var(--foreground))" }}>
              <UserIcon className="mr-3 h-4 w-4 opacity-50" />
              <span className="text-xs font-semibold">{t("common.profile") || "Профил"}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate(notificationsPathFor(primaryRole))} className="rounded-xl px-3 py-2 cursor-pointer" style={{ color: "hsl(var(--foreground))" }}>
              <Bell className="mr-3 h-4 w-4 opacity-50" />
              <span className="text-xs font-semibold">{t("nav.notifications") || "Огоҳиҳо"}</span>
              {unread > 0 && <span className="ml-auto text-[9px] font-black px-1.5 py-0.5 rounded-full text-white" style={{ background: "hsl(var(--destructive))" }}>{unread > 9 ? "9+" : unread}</span>}
            </DropdownMenuItem>
            {primaryRole === "super_admin" && (
              <DropdownMenuItem onClick={() => navigate("/super-admin/settings")} className="rounded-xl px-3 py-2 cursor-pointer" style={{ color: "hsl(var(--foreground))" }}>
                <Settings className="mr-3 h-4 w-4 opacity-50" />
                <span className="text-xs font-semibold">{t("nav.settings") || "Танзимот"}</span>
              </DropdownMenuItem>
            )}

            {/* Role Switcher */}
            {switchableRoles.length > 1 && (
              <>
                <DropdownMenuSeparator style={{ background: "hsl(var(--border))" }} className="mx-1" />
                <DropdownMenuLabel className="px-3 py-2 text-[10px] font-black uppercase tracking-[0.15em]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {t("common.switchRole") || "Ивази нақш"}
                </DropdownMenuLabel>
                {switchableRoles.map((r) => (
                  <DropdownMenuItem
                    key={r.id}
                    onClick={() => {
                      setActiveRole(r.role);
                      navigate(getRoleDashboardPath(r.role));
                    }}
                    className="rounded-xl px-3 py-2 cursor-pointer"
                    style={activeRole === r.role ? { background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" } : { color: "hsl(var(--foreground))" }}
                  >
                    <div className="mr-3 h-2 w-2 rounded-full" style={{ background: activeRole === r.role ? "hsl(var(--primary))" : "hsl(var(--muted))" }} />
                    <span className="text-xs font-semibold">{t(`roles.${r.role}`)}</span>
                  </DropdownMenuItem>
                ))}
              </>
            )}
          </div>
          <DropdownMenuSeparator style={{ background: "hsl(var(--border))" }} className="mx-1" />
          <DropdownMenuItem onClick={handleSignOut} className="rounded-xl px-3 py-2 cursor-pointer mt-1" style={{ color: "hsl(var(--destructive))" }}>
            <LogOut className="mr-3 h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-widest">{t("common.logout") || "Баромад"}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
