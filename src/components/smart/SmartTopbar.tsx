import { Bell, Calendar as CalendarIcon, Clock, Globe, LogOut, Search, User as UserIcon, Settings, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTheme } from "next-themes";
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

const ROLE_URL_PREFIX: Record<string, string> = {
  super_admin: "/super-admin",
  rector: "/rector",
  academic_council: "/academic-council",
  dean: "/dean",
  vice_dean: "/vice-dean",
  head_of_department: "/hod",
  teacher: "/teacher",
  curator: "/curator",
  student: "/student",
  parent: "/parent",
  registrar: "/registrar",
  librarian: "/librarian",
  dormitory_manager: "/dormitory-manager",
  exam_manager: "/exam-manager",
  test_center_admin: "/test-center",
};

function profilePathFor(role: string | null | undefined) {
  if (!role) return "/";
  const prefix = ROLE_URL_PREFIX[role];
  return prefix ? `${prefix}/profile` : "/";
}

function notificationsPathFor(role: string | null | undefined) {
  if (!role) return "/";
  const prefix = ROLE_URL_PREFIX[role];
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
  const { user, profile, primaryRole, signOut } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [now, setNow] = useState(new Date());
  const [lang, setLang] = useState<string>(i18n.language);
  const [unread, setUnread] = useState(0);
  const isDark = (resolvedTheme || theme) === "dark";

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
    <header className="smart-topbar">
      {/* Search trigger (opens Cmd+K palette) */}
      <button
        type="button"
        onClick={onSearchClick}
        className="relative flex h-9 flex-1 max-w-md items-center gap-2 rounded-md border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface-2))] px-3 text-left text-[12.5px] text-[hsl(var(--sm-text-subtle))] transition hover:bg-[hsl(var(--sm-surface))] hover:border-[hsl(var(--sm-border-strong,var(--sm-border)))]"
      >
        <Search className="h-4 w-4" strokeWidth={2} />
        <span className="flex-1 truncate">
          {lang === "ru" ? "Поиск..." : "Ҷустуҷӯ..."}
        </span>
        <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface))] px-1.5 font-mono text-[10px] text-[hsl(var(--sm-text-muted))]">
          ⌘K
        </kbd>
      </button>

      {/* Date / time */}
      <div className="hidden items-center gap-1 text-[12.5px] text-[hsl(var(--sm-text-muted))] lg:flex">
        <CalendarIcon className="h-3.5 w-3.5" strokeWidth={2} />
        <span>{dateStr}</span>
      </div>
      <div className="hidden items-center gap-1 text-[12.5px] text-[hsl(var(--sm-text-muted))] lg:flex">
        <Clock className="h-3.5 w-3.5" strokeWidth={2} />
        <span className="font-mono tabular-nums">{timeStr}</span>
      </div>

      {/* Language switcher */}
      <div className="flex items-center overflow-hidden rounded-md border border-[hsl(var(--sm-border))] bg-[hsl(var(--sm-surface))]">
        <button
          type="button"
          onClick={() => switchLang("tg")}
          className={`px-2.5 py-1 text-[11px] font-semibold transition ${
            lang === "tg"
              ? "bg-[hsl(var(--sm-sidebar))] text-white"
              : "text-[hsl(var(--sm-text-muted))] hover:bg-[hsl(var(--sm-surface-2))]"
          }`}
        >
          ТҶ
        </button>
        <button
          type="button"
          onClick={() => switchLang("ru")}
          className={`px-2.5 py-1 text-[11px] font-semibold transition ${
            lang === "ru"
              ? "bg-[hsl(var(--sm-sidebar))] text-white"
              : "text-[hsl(var(--sm-text-muted))] hover:bg-[hsl(var(--sm-surface-2))]"
          }`}
        >
          РУ
        </button>
      </div>

      {/* Theme toggle */}
      <button
        type="button"
        onClick={() => setTheme(isDark ? "light" : "dark")}
        aria-label="Toggle theme"
        title={isDark ? "Light mode" : "Dark mode"}
        className="grid h-9 w-9 place-items-center rounded-md text-[hsl(var(--sm-text-muted))] hover:bg-[hsl(var(--sm-surface-2))] hover:text-[hsl(var(--secondary))] transition"
      >
        {isDark ? <Sun className="h-4 w-4" strokeWidth={2} /> : <Moon className="h-4 w-4" strokeWidth={2} />}
      </button>

      {/* Notifications */}
      <button
        type="button"
        onClick={() => navigate(notificationsPathFor(primaryRole))}
        className="relative grid h-9 w-9 place-items-center rounded-md text-[hsl(var(--sm-text-muted))] hover:bg-[hsl(var(--sm-surface-2))]"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" strokeWidth={2} />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[hsl(var(--sm-danger))] px-1 text-[9px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* User menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-[hsl(var(--sm-surface-2))] transition"
          >
            <div className="grid h-7 w-7 place-items-center rounded-full bg-[hsl(var(--sm-sidebar))] text-[11px] font-semibold text-white">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={displayName} className="h-7 w-7 rounded-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div className="hidden min-w-0 leading-tight sm:block">
              <div className="truncate text-[12px] font-medium text-[hsl(var(--sm-text))]">
                {displayName}
              </div>
              <div className="truncate text-[10.5px] text-[hsl(var(--sm-text-muted))]">
                {primaryRole ? t(`roles.${primaryRole}`) : user?.email}
              </div>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <div className="flex flex-col">
              <span className="text-sm">{displayName}</span>
              <span className="text-[11px] font-normal text-muted-foreground">{user?.email}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate(profilePathFor(primaryRole))}>
            <UserIcon className="mr-2 h-4 w-4" />
            {t("common.profile") || "Профил"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate(notificationsPathFor(primaryRole))}>
            <Bell className="mr-2 h-4 w-4" />
            {t("nav.notifications") || "Огоҳиҳо"}
          </DropdownMenuItem>
          {primaryRole === "super_admin" && (
            <DropdownMenuItem onClick={() => navigate("/admin/settings")}>
              <Settings className="mr-2 h-4 w-4" />
              {t("nav.settings") || "Танзимот"}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => switchLang(lang === "tg" ? "ru" : "tg")}>
            <Globe className="mr-2 h-4 w-4" />
            {lang === "tg" ? "Русский" : "Тоҷикӣ"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
            <LogOut className="mr-2 h-4 w-4" />
            {t("common.logout") || "Баромад"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
