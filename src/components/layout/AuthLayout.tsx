import { ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";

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
    <div className="flex min-h-[100dvh] w-full bg-background">

      {/* ── Left visual panel ─────────────────────────────── */}
      <div
        className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col"
        style={{ background: "hsl(240 8% 11%)" }}
      >
        {/* Video background */}
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.14]"
          src="/hero-bg.mp4"
        />

        {/* Crimson glow — top right */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full"
          style={{ background: "radial-gradient(circle, hsl(354 78% 52% / 0.2), transparent 70%)" }}
        />
        {/* Navy depth — bottom left */}
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full"
          style={{ background: "radial-gradient(circle, hsl(218 60% 38% / 0.15), transparent 70%)" }}
        />

        {/* Tajik flag accent strips */}
        <div className="ums-accent-strip absolute top-0 left-0 right-0" />
        <div className="ums-accent-strip absolute bottom-0 left-0 right-0" />

        {/* Content */}
        <div className="relative z-10 flex w-full flex-1 flex-col justify-between p-12 text-white">

          {/* Logo */}
          <div>
            <img
              src="/logoUMS.jpg"
              alt="SMART UMS"
              className="h-16 w-auto rounded-xl object-contain"
              style={{ filter: "drop-shadow(0 4px 20px hsl(0 0% 0% / 0.4))" }}
            />
          </div>

          {/* Brand copy */}
          <div className="max-w-md space-y-6">
            <h1 className="text-4xl font-bold leading-tight tracking-tight">
              {t("app.name")}
            </h1>
            <p className="text-lg leading-relaxed" style={{ color: "hsl(0 0% 100% / 0.75)" }}>
              {t("app.tagline")}
            </p>
            <div className="flex flex-col gap-3 text-sm" style={{ color: "hsl(0 0% 100% / 0.65)" }}>
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--accent))]" />
                <span>Учебный план · Расписание · Журнал</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--accent))]" />
                <span>Рейтинги · Экзамены · Транскрипт</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--accent))]" />
                <span>AI-помощники · Аналитика · Отчёты</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="text-xs" style={{ color: "hsl(0 0% 100% / 0.38)" }}>
            © {new Date().getFullYear()} SMART UMS — Tajikistan
          </div>
        </div>
      </div>

      {/* ── Right form panel ──────────────────────────────── */}
      <div className="flex flex-1 flex-col">

        {/* Language switcher */}
        <div className="flex justify-end p-4">
          <div className="flex items-center overflow-hidden rounded-md border border-[hsl(var(--sm-border))] bg-card shadow-sm">
            <button
              type="button"
              onClick={() => switchLang("tg")}
              className={`px-3 py-1.5 text-xs font-semibold transition ${
                lang === "tg"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              Тоҷикӣ
            </button>
            <button
              type="button"
              onClick={() => switchLang("ru")}
              className={`px-3 py-1.5 text-xs font-semibold transition ${
                lang === "ru"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              Русский
            </button>
          </div>
        </div>

        {/* Form content */}
        <div className="flex flex-1 items-center justify-center px-6 pb-12">
          <div className="w-full max-w-md space-y-6">

            {/* Logo — mobile only */}
            <div className="flex justify-center mb-6 lg:hidden">
              <img
                src="/logoUMS.jpg"
                alt="SMART UMS"
                className="h-12 w-auto rounded-lg object-contain"
              />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">{title}</h2>
              {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
