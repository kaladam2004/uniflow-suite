import { useTranslation } from "react-i18next";
import { Bell, LogOut, Moon, Sun, User as UserIcon } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";

export function AppTopbar() {
  const { t } = useTranslation();
  const { profile, primaryRole, signOut, user } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    (localStorage.getItem("ums-theme") as "light" | "dark") || "light",
  );
  const [lang, setLang] = useState<string>(i18n.language);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "unread")
      .then(({ count }) => setUnreadCount(count ?? 0));
  }, [user]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("ums-theme", theme);
  }, [theme]);

  const fullName =
    [profile?.last_name, profile?.first_name].filter(Boolean).join(" ") || profile?.email || "—";
  const initials =
    (profile?.first_name?.[0] ?? "") + (profile?.last_name?.[0] ?? "") || "U";

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const switchLang = (lng: string) => {
    void i18n.changeLanguage(lng);
    setLang(lng);
  };

  const today = new Date().toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <header className="h-14 border-b border-gray-200 bg-white flex items-center justify-between px-4 sticky top-0 z-30 shadow-sm">
      <div className="flex items-center gap-3">
        <SidebarTrigger className="text-gray-500" />
        <span className="hidden sm:block text-sm text-gray-400 border border-gray-200 rounded-lg px-3 py-1.5 bg-gray-50">
          📅 {today}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {/* Language switcher */}
        <div className="flex items-center rounded-lg border border-gray-200 bg-gray-50 overflow-hidden">
          <button
            onClick={() => switchLang("tg")}
            className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
              lang === "tg" ? "bg-[#1e3a8a] text-white" : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            ТҶ
          </button>
          <button
            onClick={() => switchLang("ru")}
            className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
              lang === "ru" ? "bg-[#1e3a8a] text-white" : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            РУ
          </button>
        </div>

        <button
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          className="h-9 w-9 flex items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors"
          aria-label={t("common.theme")}
        >
          {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        <button
          aria-label={t("nav.notifications")}
          onClick={() => navigate("/notifications")}
          className="relative h-9 w-9 flex items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center leading-none">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-100 transition-colors border border-transparent hover:border-gray-200">
              <Avatar className="h-7 w-7">
                <AvatarImage src={profile?.avatar_url ?? undefined} />
                <AvatarFallback className="bg-[#1e3a8a] text-white text-xs font-semibold">
                  {initials.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="hidden md:flex flex-col items-start leading-tight">
                <span className="text-xs font-semibold text-gray-700">{fullName}</span>
                {primaryRole && (
                  <span className="text-[10px] text-gray-400">
                    {t(`roles.${primaryRole}`)}
                  </span>
                )}
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="flex flex-col gap-1">
              <span className="text-sm">{fullName}</span>
              {primaryRole && (
                <Badge variant="secondary" className="w-fit text-[10px]">
                  {t(`roles.${primaryRole}`)}
                </Badge>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/profile")}>
              <UserIcon className="mr-2 h-4 w-4" />
              {t("common.profile")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              {t("common.logout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
