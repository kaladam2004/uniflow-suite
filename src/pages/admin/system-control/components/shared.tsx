import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, AlertTriangle, ExternalLink, Check } from "lucide-react";
import type { QuickLink } from "../registry/links";

export function StatCard({ label, value, color, icon: Icon }: { label: string; value: string; color?: string; icon?: React.ElementType }) {
  return (
    <div className="rounded-xl border p-3" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
      <div className="flex items-center gap-1.5 mb-1">
        {Icon && <Icon size={11} style={{ color: color ?? "hsl(var(--muted-foreground))" }} />}
        <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
      </div>
      <p className="text-lg font-bold font-mono" style={{ color: color ?? "hsl(var(--foreground))" }}>{value}</p>
    </div>
  );
}

export function SectionCard({ title, subtitle, children, actions }: { title: string; subtitle?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{title}</h3>
          {subtitle && <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Loading() {
  return <div className="flex justify-center py-10"><Loader2 size={20} className="animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>;
}
export function Empty({ text }: { text: string }) {
  return <p className="text-sm text-center py-6" style={{ color: "hsl(var(--muted-foreground))" }}>{text}</p>;
}
export function Badge({ children, color }: { children: React.ReactNode; color: string }) {
  return <span className="text-xs px-1.5 py-0.5 rounded-full font-medium" style={{ background: `${color}18`, color, fontSize: 10 }}>{children}</span>;
}
export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString("tg-TJ", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function QuickLinkCard({ link }: { link: QuickLink }) {
  return (
    <Link to={link.href} className="rounded-xl border p-3 flex items-start gap-3 transition-colors hover:border-current" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none" style={{ background: `${link.color}18` }}>
        <link.icon size={15} style={{ color: link.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{link.label}</p>
        <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{link.desc}</p>
      </div>
      <ExternalLink size={11} style={{ color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
    </Link>
  );
}

/** A single boolean toggle row. Dangerous toggles require typing CONFIRM
 *  before the change is applied — this is the real confirmation gate the
 *  brief asked for, not a decorative modal. */
export function ToggleRow({
  label, desc, checked, onChange, dangerous, enforcedBadge,
}: {
  label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void;
  dangerous?: boolean; enforcedBadge?: { text: string; color: string };
}) {
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const requestChange = (next: boolean) => {
    if (dangerous && next !== checked) {
      setConfirming(true);
      setConfirmText("");
    } else {
      onChange(next);
    }
  };

  return (
    <div className="rounded-lg border p-3" style={{ borderColor: dangerous && checked ? "hsl(347 89% 61% / 0.4)" : "hsl(var(--border))" }}>
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-sm font-medium" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
            {dangerous && <Badge color="hsl(347 89% 61%)">хатарнок</Badge>}
            {enforcedBadge && <Badge color={enforcedBadge.color}>{enforcedBadge.text}</Badge>}
          </div>
          {desc && <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{desc}</p>}
        </div>
        <button onClick={() => requestChange(!checked)}
          className="w-10 h-5.5 rounded-full flex-none relative transition-colors"
          style={{ background: checked ? (dangerous ? "hsl(347 89% 61%)" : "hsl(160 84% 39%)") : "hsl(var(--muted))", height: 22, width: 40 }}>
          <span className="absolute top-0.5 rounded-full bg-white transition-transform" style={{ width: 18, height: 18, left: checked ? 20 : 2 }} />
        </button>
      </div>
      {confirming && (
        <div className="mt-3 pt-3 border-t space-y-2" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-start gap-2">
            <AlertTriangle size={13} style={{ color: "hsl(347 89% 61%)", flexShrink: 0, marginTop: 1 }} />
            <p className="text-xs" style={{ color: "hsl(347 89% 61%)" }}>
              Ин танзимот воқеан таъсир мерасонад. Барои тасдиқ калимаи <strong>CONFIRM</strong>-ро нависед.
            </p>
          </div>
          <input value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder="CONFIRM"
            className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          <div className="flex gap-1.5">
            <button disabled={confirmText !== "CONFIRM"} onClick={() => { onChange(!checked); setConfirming(false); }}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg font-semibold disabled:opacity-40" style={{ background: "hsl(347 89% 61%)", color: "#fff" }}>
              <Check size={11} />Тасдиқ
            </button>
            <button onClick={() => setConfirming(false)} className="text-xs px-2.5 py-1.5 rounded-lg border" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
          </div>
        </div>
      )}
    </div>
  );
}
