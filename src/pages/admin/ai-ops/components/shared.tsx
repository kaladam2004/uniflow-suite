import { Loader2 } from "lucide-react";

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

export function Badge({ children, color, tone = "solid" }: { children: React.ReactNode; color: string; tone?: "solid" | "outline" }) {
  return (
    <span className="text-xs px-1.5 py-0.5 rounded-full font-medium" style={{
      background: tone === "solid" ? `${color}18` : "transparent",
      color, border: tone === "outline" ? `1px solid ${color}` : "none", fontSize: 10,
    }}>{children}</span>
  );
}

export function fmtDuration(ms: number): string {
  if (ms < 1000) return `${ms} мс`;
  return `${(ms / 1000).toFixed(1)} сон`;
}
export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString("tg-TJ", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
