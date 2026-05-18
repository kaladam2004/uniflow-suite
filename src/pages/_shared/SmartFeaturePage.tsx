import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { LucideIcon, ChevronRight, Sparkles } from "lucide-react";
import { SmartCard, SmartStatCard, SmartTable, SmartBadge } from "@/components/smart";
import { useTranslation } from "react-i18next";

export type Tone = "blue" | "green" | "amber" | "violet" | "rose" | "cyan" | "orange" | "slate";

export interface FeatureStat {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: Tone;
}

export interface FeatureAction {
  to: string;
  label: string;
  icon: LucideIcon;
  variant?: "primary" | "ghost";
}

export interface FeatureSection {
  title: string;
  number?: string;
  description?: string;
  /** Bullet list of capabilities (Tajik) per Prompt.md */
  bullets?: string[];
  /** Optional table preview */
  table?: {
    columns: { key: string; header: string; width?: string; numeric?: boolean }[];
    rows: Array<Record<string, ReactNode>>;
    emptyMessage?: string;
  };
  /** Footer link */
  link?: { to: string; label: string };
}

export interface SmartFeaturePageProps {
  hero: {
    eyebrow: string;
    title: string;
    subtitle?: string;
    actions?: FeatureAction[];
  };
  stats?: FeatureStat[];
  sections?: FeatureSection[];
  /** Free-form custom blocks (e.g. real charts, real DB-bound widgets) */
  children?: ReactNode;
}

/**
 * Universal "feature" page that follows the Navy SmartShell look.
 * Use it for sub-pages of every role workspace (Curator/Parent/Registrar/...)
 * to present a real, branded UI even when the underlying module is still
 * being wired to the database.
 *
 * Pages built with SmartFeaturePage list the exact capabilities defined in
 * Prompt.md so nothing from the legacy app is silently dropped.
 */
export function SmartFeaturePage({ hero, stats, sections, children }: SmartFeaturePageProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="smart-card relative overflow-hidden bg-gradient-to-r from-[hsl(var(--sm-navy))] to-[hsl(var(--sm-navy-soft))] text-white">
        <div className="relative z-10 p-6 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider opacity-80">
              <Sparkles className="h-3.5 w-3.5" />
              {hero.eyebrow}
            </div>
            <h2 className="mt-1 text-2xl font-bold truncate">{hero.title}</h2>
            {hero.subtitle && (
              <p className="text-sm opacity-80 mt-1">{hero.subtitle}</p>
            )}
          </div>
          {hero.actions && hero.actions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {hero.actions.map((a) => (
                <Link
                  key={a.to}
                  to={a.to}
                  className="smart-pill bg-white/10 hover:bg-white/20 text-white border-white/20"
                >
                  <a.icon className="h-3.5 w-3.5 mr-1" />
                  {a.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      {stats && stats.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {stats.map((s, i) => (
            <SmartStatCard
              key={i}
              label={s.label}
              value={s.value}
              icon={s.icon}
              tone={s.tone ?? "blue"}
            />
          ))}
        </div>
      )}

      {/* Custom child blocks (real DB-bound widgets) */}
      {children}

      {/* Sections */}
      {sections && sections.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {sections.map((sec, i) => (
            <SmartCard
              key={i}
              title={sec.title}
              number={sec.number ?? String(i + 1).padStart(2, "0")}
              action={
                sec.link ? (
                  <Link
                    to={sec.link.to}
                    className="text-xs font-semibold text-[hsl(var(--sm-blue))] hover:underline inline-flex items-center"
                  >
                    {sec.link.label} <ChevronRight className="h-3 w-3" />
                  </Link>
                ) : undefined
              }
            >
              <div className="space-y-3">
                {sec.description && (
                  <p className="text-[13px] text-[hsl(var(--sm-text-muted))]">
                    {sec.description}
                  </p>
                )}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="space-y-1.5">
                    {sec.bullets.map((b, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-[13px] text-[hsl(var(--sm-text))]"
                      >
                        <SmartBadge variant="info" className="mt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, "0")}
                        </SmartBadge>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {sec.table && (
                  <SmartTable
                    rows={sec.table.rows}
                    rowKey={(_, idx) => String(idx)}
                    emptyMessage={sec.table.emptyMessage ?? t('common.noData')}
                    columns={sec.table.columns.map((c) => ({
                      key: c.key,
                      header: c.header,
                      width: c.width,
                      numeric: c.numeric,
                      render: (row) => (row as Record<string, ReactNode>)[c.key],
                    }))}
                  />
                )}
              </div>
            </SmartCard>
          ))}
        </div>
      )}
    </div>
  );
}
