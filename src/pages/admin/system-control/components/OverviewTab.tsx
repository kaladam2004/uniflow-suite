import { useEffect, useState } from "react";
import { Wrench, Calendar, ShieldAlert, Database } from "lucide-react";
import {
  fetchSettings, fetchAcademicSnapshot, fetchSecuritySnapshot, fetchSettingsAuditLog,
  type AcademicSnapshot, type SecuritySnapshot,
} from "../lib/api";
import { QUICK_LINKS } from "../registry/links";
import { StatCard, SectionCard, Loading, Empty, QuickLinkCard, fmtDate } from "./shared";

export function OverviewTab({ onNavigate }: { onNavigate: (tab: "institution" | "security" | "health" | "audit") => void }) {
  const [maintenance, setMaintenance] = useState(false);
  const [academic, setAcademic] = useState<AcademicSnapshot | null>(null);
  const [security, setSecurity] = useState<SecuritySnapshot | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [recentChanges, setRecentChanges] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchSettings(["maintenance_mode"]).catch(() => ({})),
      fetchAcademicSnapshot().catch(() => null),
      fetchSecuritySnapshot().catch(() => null),
      fetchSettingsAuditLog(5).catch(() => []),
    ]).then(([settings, ac, sec, changes]) => {
      const mm = (settings as Record<string, { value?: unknown }>).maintenance_mode?.value as { enabled?: boolean } | undefined;
      setMaintenance(!!mm?.enabled);
      setAcademic(ac);
      setSecurity(sec);
      setRecentChanges(changes);
      setLoading(false);
    });
  }, []);

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button onClick={() => onNavigate("security")} className="text-left">
          <StatCard label="Ҳолати таъмир" value={maintenance ? "Фаъол" : "Хомӯш"} icon={Wrench} color={maintenance ? "hsl(347 89% 61%)" : "hsl(160 84% 39%)"} />
        </button>
        <button onClick={() => onNavigate("institution")} className="text-left">
          <StatCard label="Соли таҳсил" value={academic?.currentYear?.name ?? "—"} icon={Calendar} />
        </button>
        <button onClick={() => onNavigate("security")} className="text-left">
          <StatCard label="Рӯйдодҳои амниятӣ" value={String(security?.recentEvents ?? 0)} icon={ShieldAlert} color={security && security.recentEvents > 0 ? "hsl(347 89% 61%)" : undefined} />
        </button>
        <button onClick={() => onNavigate("health")} className="text-left">
          <StatCard label="Саломатии система" value="Санҷиш" icon={Database} />
        </button>
      </div>

      <SectionCard title="Дастрасии зуд" subtitle="Марказҳои идоракунии система">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {QUICK_LINKS.map(l => <QuickLinkCard key={l.key} link={l} />)}
        </div>
      </SectionCard>

      <SectionCard title="Тағйироти охирин" actions={<button onClick={() => onNavigate("audit")} className="text-xs" style={{ color: "hsl(var(--primary))" }}>Ҳама →</button>}>
        {!recentChanges || recentChanges.length === 0 ? <Empty text="Ҳанӯз тағйирот нест" /> : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-1.5">
            {recentChanges.map(c => (
              <div key={c.id} className="flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                <span className="font-mono" style={{ color: "hsl(var(--foreground))" }}>{c.entity_id ?? c.action}</span>
                <span className="flex-1 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{c.actor_email}</span>
                <span style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDate(c.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
