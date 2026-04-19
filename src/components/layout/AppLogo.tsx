import { GraduationCap } from "lucide-react";
import { useTranslation } from "react-i18next";

interface AppLogoProps {
  collapsed?: boolean;
  variant?: "light" | "dark";
}

export function AppLogo({ collapsed = false, variant = "dark" }: AppLogoProps) {
  const { t } = useTranslation();
  const textColor = variant === "light" ? "text-foreground" : "text-sidebar-foreground";
  const subColor = variant === "light" ? "text-muted-foreground" : "text-sidebar-foreground/70";

  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-primary shadow-elegant">
        <GraduationCap className="h-5 w-5 text-primary-foreground" strokeWidth={2.5} />
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-sidebar" />
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span className={`text-sm font-bold ${textColor}`}>{t("app.name")}</span>
          <span className={`text-[10px] ${subColor} truncate max-w-[140px]`}>
            {t("app.tagline")}
          </span>
        </div>
      )}
    </div>
  );
}
