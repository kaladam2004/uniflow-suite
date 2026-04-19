import { ReactNode } from "react";
import { AppLogo } from "@/components/layout/AppLogo";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useState } from "react";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  const { t } = useTranslation();
  const [lang, setLang] = useState<string>(i18n.language);

  const switchLang = (lng: string) => {
    void i18n.changeLanguage(lng);
    setLang(lng);
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left visual panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-hero">
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 30%, hsl(var(--accent)) 0%, transparent 40%), radial-gradient(circle at 80% 70%, hsl(var(--primary-glow)) 0%, transparent 50%)",
          }}
        />
        <div className="ums-accent-strip absolute top-0 left-0 right-0" />
        <div className="ums-accent-strip absolute bottom-0 left-0 right-0" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-primary-foreground w-full">
          <AppLogo />

          <div className="space-y-6 max-w-md">
            <h1 className="text-4xl font-bold leading-tight">
              {t("app.name")}
            </h1>
            <p className="text-lg text-primary-foreground/85 leading-relaxed">
              {t("app.tagline")}
            </p>
            <div className="flex flex-col gap-3 text-sm text-primary-foreground/80">
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                <span>Учебный план • Расписание • Журнал</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                <span>Рейтинги • Экзамены • Транскрипт</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-accent" />
                <span>AI-помощники • Аналитика • Отчёты</span>
              </div>
            </div>
          </div>

          <div className="text-xs text-primary-foreground/60">
            © {new Date().getFullYear()} SMART UMS — Tajikistan
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col">
        <div className="flex justify-end p-4">
          <div className="flex items-center rounded-md border bg-card overflow-hidden">
            <button
              onClick={() => switchLang("tg")}
              className={`px-3 py-1.5 text-xs font-medium transition ${
                lang === "tg" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              Тоҷикӣ
            </button>
            <button
              onClick={() => switchLang("ru")}
              className={`px-3 py-1.5 text-xs font-medium transition ${
                lang === "ru" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              Русский
            </button>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 pb-12">
          <div className="w-full max-w-md space-y-6">
            <div className="lg:hidden flex justify-center mb-8">
              <AppLogo variant="light" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
              {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
