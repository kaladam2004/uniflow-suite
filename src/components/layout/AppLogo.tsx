import { useTranslation } from "react-i18next";

const LOGO_SRC = "/logoUMS.jpg";

interface AppLogoProps {
  collapsed?: boolean;
  variant?: "light" | "dark";
}

export function AppLogo({ collapsed = false, variant = "dark" }: AppLogoProps) {
  const { t } = useTranslation();
  const textColor = variant === "light" ? "text-foreground" : "text-sidebar-foreground";
  const subColor = variant === "light" ? "text-muted-foreground" : "text-sidebar-foreground/70";
  const frame =
    variant === "light"
      ? "ring-1 ring-border/70 bg-background shadow-sm"
      : "ring-1 ring-white/20 bg-white/5 shadow-sm";

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-md ${frame}`}
      >
        <img
          src={LOGO_SRC}
          alt={collapsed ? t("app.name") : ""}
          aria-hidden={!collapsed}
          width={160}
          height={40}
          decoding="async"
          className={
            collapsed
              ? "h-9 w-9 object-contain p-0.5"
              : "h-9 max-h-9 w-auto max-w-[min(9rem,calc(100vw-8rem))] object-contain px-0.5 py-0.5"
          }
        />
      </div>
      {!collapsed && (
        <div className="min-w-0 flex flex-col leading-tight">
          <span className={`truncate text-sm font-bold ${textColor}`}>{t("app.name")}</span>
          <span className={`max-w-[140px] truncate text-[10px] ${subColor}`}>{t("app.tagline")}</span>
        </div>
      )}
    </div>
  );
}
