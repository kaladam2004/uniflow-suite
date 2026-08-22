import type { ReactNode } from "react";
import { Loader2, Inbox, AlertTriangle } from "lucide-react";

/* ═══════════════════════════════════════════════════════════════════════
   360° Profile Center — design system-и мустақил, ба профилҳои кӯҳна алоқа
   надорад. Ҳама ранг тавассути hsl(var(--...)) токенҳо, барои dark mode.
   ═══════════════════════════════════════════════════════════════════════ */

export const ACCENT = {
  violet:  { bg: "hsl(258 90% 66% / 0.12)", ring: "hsl(258 90% 66% / 0.25)", fg: "hsl(258 80% 58%)" },
  blue:    { bg: "hsl(210 90% 60% / 0.12)", ring: "hsl(210 90% 60% / 0.25)", fg: "hsl(210 85% 52%)" },
  emerald: { bg: "hsl(155 70% 45% / 0.12)", ring: "hsl(155 70% 45% / 0.25)", fg: "hsl(155 65% 36%)" },
  amber:   { bg: "hsl(38 92% 55% / 0.12)",  ring: "hsl(38 92% 55% / 0.25)",  fg: "hsl(32 85% 42%)" },
  rose:    { bg: "hsl(347 85% 62% / 0.12)", ring: "hsl(347 85% 62% / 0.25)", fg: "hsl(347 75% 50%)" },
  cyan:    { bg: "hsl(190 85% 48% / 0.12)", ring: "hsl(190 85% 48% / 0.25)", fg: "hsl(190 75% 36%)" },
  slate:   { bg: "hsl(var(--muted))",       ring: "hsl(var(--border))",     fg: "hsl(var(--muted-foreground))" },
} as const;
export type AccentKey = keyof typeof ACCENT;

/* ── Panel: контейнери асосии ҳар блок (гранити нав, на PremiumCard) ── */
export function Panel({ title, icon: Icon, accent = "slate", actions, children, className = "" }: {
  title?: string; icon?: React.ElementType; accent?: AccentKey; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  const a = ACCENT[accent];
  return (
    <section className={`rounded-[28px] overflow-hidden ${className}`} style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      {title && (
        <div className="flex items-center justify-between gap-3 px-6 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3">
            {Icon && (
              <div className="h-9 w-9 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: a.bg }}>
                <Icon className="h-4 w-4" style={{ color: a.fg }} />
              </div>
            )}
            <h3 className="text-[14.5px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{title}</h3>
          </div>
          {actions}
        </div>
      )}
      <div className="p-6">{children}</div>
    </section>
  );
}

/* ── PillTabs: сегменти нав, на underline-tabs-и кӯҳна ── */
export function PillTabs({ items, active, onChange }: { items: { key: string; label: string; icon: React.ElementType }[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="flex items-center gap-1 p-1.5 rounded-[20px] overflow-x-auto no-scrollbar" style={{ background: "hsl(var(--muted)/0.6)", border: "1px solid hsl(var(--border))" }}>
      {items.map(it => {
        const isActive = it.key === active;
        return (
          <button key={it.key} onClick={() => onChange(it.key)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-[12.5px] font-semibold whitespace-nowrap transition-all flex-shrink-0"
            style={isActive
              ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 6px hsl(var(--foreground)/0.08)" }
              : { background: "transparent", color: "hsl(var(--muted-foreground))" }}>
            <it.icon className="h-3.5 w-3.5" />{it.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── KPI-tile барои дохили hero ── */
export function KpiTile({ label, value, accent = "slate", icon: Icon }: { label: string; value: ReactNode; accent?: AccentKey; icon?: React.ElementType }) {
  const a = ACCENT[accent];
  return (
    <div className="flex items-center gap-3 px-4 py-3 rounded-2xl flex-1 min-w-[140px]" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
      {Icon && <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: a.bg }}><Icon className="h-3.5 w-3.5" style={{ color: a.fg }} /></div>}
      <div className="min-w-0">
        <p className="text-[17px] font-black leading-none text-white truncate">{value}</p>
        <p className="text-[10.5px] mt-1 truncate" style={{ color: "rgba(255,255,255,0.55)" }}>{label}</p>
      </div>
    </div>
  );
}

/* ── MiniStat: рақами хурд дар грид ── */
export function MiniStat({ label, value, accent = "slate", icon: Icon, hint }: { label: string; value: ReactNode; accent?: AccentKey; icon?: React.ElementType; hint?: string }) {
  const a = ACCENT[accent];
  return (
    <div className="flex flex-col gap-2 p-4 rounded-[22px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      {Icon && <div className="h-8 w-8 rounded-xl flex items-center justify-center" style={{ background: a.bg }}><Icon className="h-3.5 w-3.5" style={{ color: a.fg }} /></div>}
      <div>
        <p className="text-[22px] font-black tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
        <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
        {hint && <p className="text-[10.5px]" style={{ color: a.fg }}>{hint}</p>}
      </div>
    </div>
  );
}

/* ── Badge ── */
export function Chip({ children, accent = "slate" }: { children: ReactNode; accent?: AccentKey }) {
  const a = ACCENT[accent];
  return <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ background: a.bg, color: a.fg }}>{children}</span>;
}

/* ── Timeline: барои таърихи академӣ/корӣ ── */
export interface TimelineEntry { id: string; date: string; title: string; subtitle?: string; accent?: AccentKey; badge?: string }
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  if (entries.length === 0) return <EmptyBlock text="Таърих сабт нашудааст" />;
  return (
    <div className="relative pl-6">
      <div className="absolute left-[7px] top-1 bottom-1 w-px" style={{ background: "hsl(var(--border))" }} />
      <div className="space-y-5">
        {entries.map(e => {
          const a = ACCENT[e.accent ?? "slate"];
          return (
            <div key={e.id} className="relative">
              <div className="absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-2" style={{ background: a.fg, borderColor: "hsl(var(--card))" }} />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{e.title}</p>
                <span className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{e.date}</span>
              </div>
              {e.subtitle && <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{e.subtitle}</p>}
              {e.badge && <span className="inline-block mt-1.5"><Chip accent={e.accent}>{e.badge}</Chip></span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── ҳолатҳои холӣ/хато/боркунӣ ── */
export function EmptyBlock({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <Inbox className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground)/0.5)" }} />
      <p className="text-[12.5px] italic" style={{ color: "hsl(var(--muted-foreground))" }}>{text}</p>
    </div>
  );
}
export function ErrorBlock({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <AlertTriangle className="h-8 w-8" style={{ color: "hsl(0 84% 60%)" }} />
      <p className="text-[12.5px]" style={{ color: "hsl(0 84% 60%)" }}>{text}</p>
    </div>
  );
}
export function LoadingBlock() {
  return (
    <div className="flex justify-center py-10">
      <Loader2 className="h-5 w-5 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
    </div>
  );
}

/* ── Progress bar-и хурд ── */
export function MiniBar({ pct, accent = "slate" }: { pct: number; accent?: AccentKey }) {
  const a = ACCENT[accent];
  return (
    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: a.fg }} />
    </div>
  );
}

/* ── Gauge-и даврашакл (SVG, бе recharts) — барои сарборӣ/фоизҳо ── */
export function RingGauge({ pct, accent = "slate", size = 108, label, value }: { pct: number; accent?: AccentKey; size?: number; label?: string; value?: ReactNode }) {
  const a = ACCENT[accent];
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  const dash = (clamped / 100) * c;
  return (
    <div className="relative flex flex-col items-center justify-center flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth={9} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={a.fg} strokeWidth={9} strokeLinecap="round" strokeDasharray={`${dash} ${c - dash}`} style={{ transition: "stroke-dasharray 0.5s ease" }} />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-[18px] font-black" style={{ color: "hsl(var(--foreground))" }}>{value ?? `${Math.round(clamped)}%`}</span>
        {label && <span className="text-[9px]" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>}
      </div>
    </div>
  );
}

/* ── Bar-и уфуқии сохта (бе recharts) — барои муқоисаи соатҳо/фанҳо ── */
export function HBar({ label, value, max, accent = "blue" }: { label: string; value: number; max: number; accent?: AccentKey }) {
  const a = ACCENT[accent];
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="text-[11.5px] w-32 flex-shrink-0 truncate" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
      <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: a.fg }} />
      </div>
      <span className="text-[11.5px] font-bold w-8 text-right flex-shrink-0" style={{ color: a.fg }}>{value}</span>
    </div>
  );
}
