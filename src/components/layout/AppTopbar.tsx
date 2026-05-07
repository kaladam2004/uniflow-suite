import { useTranslation } from "react-i18next";
import { Bell, LogOut, Moon, Sun, User as UserIcon, Search, Zap } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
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
import { cn } from "@/lib/utils";

export function AppTopbar() {
  const { t } = useTranslation();
  const { profile, primaryRole, signOut, user } = useAuth();
  const navigate = useNavigate();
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



  const fullName =
    [profile?.last_name, profile?.first_name].filter(Boolean).join(" ") ||
    profile?.email ||
    "—";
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
    <header
      className="h-14 flex items-center justify-between px-4 sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/60 shadow-sm"
    >
      {/* Left */}
      <div className="flex items-center gap-3">
        <SidebarTrigger
          className="h-8 w-8 rounded-lg transition-colors"
          style={{ color: "hsl(var(--nx-t3, 220 18% 52%))" }}
        />

        {/* Brand pill */}
        <div
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
          style={{
            background: "hsl(239 84% 67% / 0.10)",
            border: "1px solid hsl(239 84% 67% / 0.18)",
            color: "hsl(239 84% 75%)",
          }}
        >
          <Zap className="h-3 w-3" />
          SMART UMS
        </div>

        <span
          className="hidden md:inline text-xs"
          style={{ color: "hsl(var(--nx-t4, 224 14% 36%))" }}
        >
          {today}
        </span>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Lang switcher */}
        <div
          className="flex items-center overflow-hidden rounded-lg text-xs font-semibold bg-slate-100 border border-slate-200"
        >
          {["tg", "ru"].map((l) => (
            <button
              key={l}
              onClick={() => switchLang(l)}
              className={cn("px-3 py-1.5 transition-colors")}
              style={{
                background:
                  lang === l
                    ? "hsl(239 84% 67%)"
                    : "transparent",
                color: lang === l ? "white" : "hsl(220 18% 40%)",
              }}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>



        {/* Notifications */}
        <button
          aria-label={t("nav.notifications")}
          onClick={() => navigate("/notifications")}
          className="relative h-8 w-8 flex items-center justify-center rounded-lg transition-colors bg-slate-100 border border-slate-200 text-slate-500 hover:bg-slate-200"
        >
          <Bell className="h-3.5 w-3.5" />
          {unreadCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center leading-none"
              style={{
                background: "hsl(346 84% 61%)",
                boxShadow: "0 0 8px hsl(346 84% 61% / 0.6)",
              }}
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {/* Avatar dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors"
              style={{
                border: "1px solid transparent",
              }}
            >
              <Avatar className="h-7 w-7 ring-2" style={{ "--tw-ring-color": "hsl(239 84% 67% / 0.3)" } as any}>
                <AvatarImage src={profile?.avatar_url ?? undefined} />
                <AvatarFallback
                  className="text-xs font-semibold"
                  style={{
                    background: "hsl(239 84% 67%)",
                    color: "white",
                  }}
                >
                  {initials.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="hidden md:flex flex-col items-start leading-tight">
                <span
                  className="text-xs font-semibold text-slate-900"
                >
                  {fullName}
                </span>
                {primaryRole && (
                    <span
                      className="text-[10px] text-slate-500"
                    >
                      {t(`roles.${primaryRole}`)}
                    </span>
                )}
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 bg-white border border-slate-200 shadow-lg"
          >
            <DropdownMenuLabel className="flex flex-col gap-1">
              <span
                className="text-sm text-slate-900"
              >
                {fullName}
              </span>
              {primaryRole && (
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full w-fit"
                  style={{
                    background: "hsl(239 84% 67% / 0.12)",
                    color: "hsl(239 84% 75%)",
                    border: "1px solid hsl(239 84% 67% / 0.2)",
                  }}
                >
                  {t(`roles.${primaryRole}`)}
                </span>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator
              className="bg-slate-100"
            />
            <DropdownMenuItem
              onClick={() => navigate("/profile")}
              className="text-slate-600 focus:bg-slate-50"
            >
              <UserIcon className="mr-2 h-4 w-4" />
              {t("common.profile")}
            </DropdownMenuItem>
            <DropdownMenuSeparator
              className="bg-slate-100"
            />
            <DropdownMenuItem
              onClick={handleSignOut}
              style={{ color: "hsl(346 84% 68%)" }}
            >
              <LogOut className="mr-2 h-4 w-4" />
              {t("common.logout")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
