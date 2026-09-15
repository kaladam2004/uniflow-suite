import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw, CheckCircle2 } from "lucide-react";
import { INTEGRATION_CONNECTORS } from "../registry/integrations";
import {
  fetchIntegrationState, setIntegrationEnabled, recordIntegrationDemoSync,
  logOpsAudit, type IntegrationConnectorState,
} from "../lib/api";
import { SectionCard, Badge, fmtDate } from "./shared";

export function IntegrationsTab() {
  const [states, setStates] = useState<Record<string, IntegrationConnectorState>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const entries = await Promise.all(
        INTEGRATION_CONNECTORS.map(async c => [c.key, await fetchIntegrationState(c.key)] as const),
      );
      setStates(Object.fromEntries(entries));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const toggle = async (connectorKey: string, label: string, next: boolean) => {
    setBusy(connectorKey);
    try {
      await setIntegrationEnabled(connectorKey, next, label);
      setStates(s => ({ ...s, [connectorKey]: { ...s[connectorKey], enabled: next } }));
      await logOpsAudit(next ? "integration_connector_enabled" : "integration_connector_disabled", null, { connector: connectorKey });
      toast.success(next ? `${label} фаъол карда шуд (режими демо)` : `${label} хомӯш карда шуд`);
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setBusy(null);
    }
  };

  const sync = async (connectorKey: string, label: string) => {
    setBusy(connectorKey);
    try {
      const next = await recordIntegrationDemoSync(connectorKey, label);
      setStates(s => ({ ...s, [connectorKey]: next }));
      await logOpsAudit("integration_connector_demo_sync", null, { connector: connectorKey, recordsSynced: next.recordsSynced });
      toast.success(`${label}: ${next.recordsSynced} сабт синхрон карда шуд (демо)`);
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard
        title="Пайвастшавӣ бо низомҳои беруна"
        subtitle="Синхронизатсияи маълумот бо E-Donish, E-Khonish, бонкҳо, Microsoft Office ва Google Sheets — ҳоло дар РЕЖИМИ ДЕМО (бе калиди воқеии API)"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {INTEGRATION_CONNECTORS.map(c => {
            const st = states[c.key];
            const isBusy = busy === c.key;
            return (
              <div key={c.key} className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none" style={{ background: `${c.color}18` }}>
                    <c.icon size={17} style={{ color: c.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{c.label}</span>
                      <Badge color="hsl(38 92% 50%)">демо</Badge>
                      {st?.enabled && <Badge color="hsl(160 84% 39%)">фаъол</Badge>}
                    </div>
                    <p className="text-xs mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{c.desc}</p>

                    <div className="flex items-center gap-2 mt-2 text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {st?.lastSyncedAt ? (
                        <span className="flex items-center gap-1">
                          <CheckCircle2 size={11} style={{ color: "hsl(160 84% 39%)" }} />
                          Синхрони охирин: {fmtDate(st.lastSyncedAt)} · {st.recordsSynced} сабт
                        </span>
                      ) : (
                        <span>Ҳанӯз синхронизатсия нашудааст</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-3 pt-3 border-t" style={{ borderColor: "hsl(var(--border))" }}>
                      <label className="flex items-center gap-1.5 text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <input
                          type="checkbox"
                          checked={!!st?.enabled}
                          disabled={isBusy || loading}
                          onChange={e => toggle(c.key, c.label, e.target.checked)}
                        />
                        Пайваст (демо)
                      </label>
                      <button
                        onClick={() => sync(c.key, c.label)}
                        disabled={isBusy || loading || !st?.enabled}
                        title={st?.enabled ? undefined : "Аввал пайваст кунед"}
                        className="ml-auto flex items-center gap-1 text-xs px-2 py-1 rounded-lg border disabled:opacity-40"
                        style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}
                      >
                        {isBusy ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                        Синхронизатсия
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
