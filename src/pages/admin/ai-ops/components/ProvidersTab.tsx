import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Loader2, Save, Power, Zap, CheckCircle2, XCircle } from "lucide-react";
import { PROVIDERS, displayProviderName } from "../registry/agents";
import {
  fetchAiConfig, updateAiConfig, fetchProviderDisabled, setProviderDisabled,
  fetchOpsStatus, logOpsAudit, type AiConfigRow,
} from "../lib/api";
import { SectionCard, Loading, Badge } from "./shared";

export function ProvidersTab() {
  const [rows, setRows] = useState<AiConfigRow[]>([]);
  const [disabled, setDisabled] = useState<Record<string, boolean>>({});
  const [secrets, setSecrets] = useState<{ provider: string; configured: boolean }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; latencyMs: number; message: string }>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, status] = await Promise.all([
        fetchAiConfig().catch(() => []),
        fetchOpsStatus().catch(() => null),
      ]);
      setRows(cfg);
      if (status) setSecrets(status.secrets);
      const d: Record<string, boolean> = {};
      for (const p of PROVIDERS) d[p.key] = await fetchProviderDisabled(p.key).catch(() => false);
      setDisabled(d);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const save = async (row: AiConfigRow) => {
    setSaving(row.id);
    try {
      await updateAiConfig(row.id, {
        model_name: row.model_name, temperature: row.temperature, max_tokens: row.max_tokens, is_active: row.is_active,
      });
      await logOpsAudit("ai_config_updated", row.id, { provider: row.api_provider, model: row.model_name });
      toast.success(`Танзимоти ${displayProviderName(row.api_provider)} захира шуд`);
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setSaving(null);
    }
  };

  const toggleKillSwitch = async (provider: string) => {
    const next = !disabled[provider];
    try {
      await setProviderDisabled(provider, next);
      setDisabled(d => ({ ...d, [provider]: next }));
      await logOpsAudit(next ? "ai_provider_disabled" : "ai_provider_enabled", null, { provider });
      toast.success(next ? `${displayProviderName(provider)} хомӯш карда шуд` : `${displayProviderName(provider)} фаъол карда шуд`);
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    }
  };

  const runTest = async (provider: string) => {
    setTesting(provider);
    try {
      const res = await fetchOpsStatus(provider);
      if (res.test) setTestResults(t => ({ ...t, [provider]: res.test! }));
    } catch (err) {
      toast.error(`Санҷиш ноком шуд: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setTesting(null);
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Провайдерҳо ва secret-ҳо" subtitle="Ҳолати мавҷудияти калидҳо (арзиш ҳеҷ гоҳ дар клиент нишон дода намешавад)">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {PROVIDERS.map(p => {
            const secret = secrets.find(s => s.provider === p.key);
            const test = testResults[p.key];
            return (
              <div key={p.key} className="flex items-center gap-3 px-3 py-2.5 rounded-lg flex-wrap" style={{ background: "hsl(var(--muted))" }}>
                <span className="text-sm font-medium flex-1" style={{ color: "hsl(var(--foreground))" }}>{p.label}</span>
                {secret ? (
                  secret.configured
                    ? <Badge color="hsl(160 84% 39%)">калид ёфт шуд</Badge>
                    : <Badge color="hsl(347 89% 61%)">калид нест</Badge>
                ) : <Badge color="hsl(var(--muted-foreground))">номаълум</Badge>}
                {test && (
                  <span className="text-xs flex items-center gap-1" style={{ color: test.ok ? "hsl(160 84% 39%)" : "hsl(347 89% 61%)" }}>
                    {test.ok ? <CheckCircle2 size={11} /> : <XCircle size={11} />} {test.latencyMs}мс
                  </span>
                )}
                <button onClick={() => runTest(p.key)} disabled={testing === p.key}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border disabled:opacity-50" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                  {testing === p.key ? <Loader2 size={11} className="animate-spin" /> : <Zap size={11} />}Санҷиш
                </button>
                <button onClick={() => toggleKillSwitch(p.key)}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border" style={{
                    borderColor: disabled[p.key] ? "hsl(347 89% 61%)" : "hsl(var(--border))",
                    color: disabled[p.key] ? "hsl(347 89% 61%)" : "hsl(var(--foreground))",
                  }}>
                  <Power size={11} />{disabled[p.key] ? "Хомӯш" : "Фаъол"}
                </button>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="Танзимоти модел" subtitle="Тағйир додани model_name/temperature/max_tokens фавран ба edge functions таъсир мерасонад (фаллбэк-модел тағйир намеёбад)">
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
          {rows.length === 0 && <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>ai_config холист — миграцияро иҷро кунед</p>}
          {rows.map(row => (
            <div key={row.id} className="rounded-lg border p-3 space-y-2" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{displayProviderName(row.api_provider)}</span>
                <label className="flex items-center gap-1.5 text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <input type="checkbox" checked={row.is_active} onChange={e => setRows(rs => rs.map(r => r.id === row.id ? { ...r, is_active: e.target.checked } : r))} />
                  фаъол
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input value={row.model_name} onChange={e => setRows(rs => rs.map(r => r.id === row.id ? { ...r, model_name: e.target.value } : r))}
                  className="text-xs rounded-lg border px-2 py-1.5 bg-transparent font-mono sm:col-span-3" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} placeholder="model_name" />
                <input type="number" step="0.1" value={row.temperature} onChange={e => setRows(rs => rs.map(r => r.id === row.id ? { ...r, temperature: Number(e.target.value) } : r))}
                  className="text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} placeholder="temperature" />
                <input type="number" value={row.max_tokens} onChange={e => setRows(rs => rs.map(r => r.id === row.id ? { ...r, max_tokens: Number(e.target.value) } : r))}
                  className="text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} placeholder="max_tokens" />
              </div>
              <button onClick={() => save(row)} disabled={saving === row.id}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
                {saving === row.id ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}Захира
              </button>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
