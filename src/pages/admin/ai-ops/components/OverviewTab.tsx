import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Activity, Zap, AlertTriangle, Clock, Database, RefreshCw } from "lucide-react";
import { AGENTS, displayProviderName } from "../registry/agents";
import { fetchTodaySummary, fetchOpsStatus, type AiLogsSummary, type OpsStatusResult } from "../lib/api";
import { StatCard, SectionCard, Loading, Badge } from "./shared";

export function OverviewTab() {
  const [summary, setSummary] = useState<AiLogsSummary | null>(null);
  const [opsStatus, setOpsStatus] = useState<OpsStatusResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, o] = await Promise.all([fetchTodaySummary(), fetchOpsStatus().catch(() => null)]);
      setSummary(s);
      setOpsStatus(o);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Хатои номаълум");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумоти имрӯза (аз нисфирӯзӣ)</p>
        <button onClick={refresh} className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
          <RefreshCw size={11} />Навсозӣ
        </button>
      </div>

      {error && (
        <div className="rounded-lg px-3 py-2 text-xs" style={{ background: "hsl(38 92% 50% / 0.1)", color: "hsl(38 92% 50%)" }}>
          {error} — эҳтимол ҷадвалҳои нав (ai_logs ва ғ.) ҳанӯз тавассути миграция иҷро нашудаанд.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3">
        <StatCard label="Хизматрасониҳои фаъол" value={`${AGENTS.filter(a => a.isAi).length}/${AGENTS.length}`} icon={Activity} color="hsl(160 84% 39%)" />
        <StatCard label="Дархостҳо (имрӯз)" value={String(summary?.total ?? 0)} icon={Zap} color="hsl(217 91% 60%)" />
        <StatCard label="Токенҳо (имрӯз)" value={(summary?.totalTokens ?? 0).toLocaleString()} icon={Database} color="hsl(258 90% 66%)" />
        <StatCard label="Хатоҳо (имрӯз)" value={String(summary?.failed ?? 0)} icon={AlertTriangle} color="hsl(347 89% 61%)" />
        <StatCard label="Миёнаи вақт" value={`${summary?.avgDurationMs ?? 0} мс`} icon={Clock} color="hsl(38 92% 50%)" />
      </div>

      <SectionCard title="Ҳолати провайдерҳо" subtitle="Мавҷудияти secret-ҳо (арзиш ҳеҷ гоҳ нишон дода намешавад)">
        {opsStatus ? (
          <div className="flex gap-2 flex-wrap">
            {opsStatus.secrets.map(s => (
              <Badge key={s.provider} color={s.configured ? "hsl(160 84% 39%)" : "hsl(347 89% 61%)"}>
                {displayProviderName(s.provider)}: {s.configured ? "танзимшуда" : "танзим нашуда"}
              </Badge>
            ))}
          </div>
        ) : <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Дастрас нест (ai-ops-status function-ро deploy кунед)</p>}
      </SectionCard>

      <SectionCard title="Хизматрасониҳо" subtitle="9 агенти AI дар система (яктоаш AI истифода намекунад)">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
          {AGENTS.map(a => {
            const stat = summary?.byOperation[a.key];
            return (
              <div key={a.key} className="rounded-lg border p-3" style={{ borderColor: "hsl(var(--border))" }}>
                <div className="flex items-center gap-2 mb-1.5">
                  <a.icon size={14} style={{ color: a.color }} />
                  <span className="text-xs font-semibold flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{a.label}</span>
                  {!a.isAi && <Badge color="hsl(var(--muted-foreground))">на AI</Badge>}
                </div>
                <p className="text-xs mb-2" style={{ color: "hsl(var(--muted-foreground))", fontSize: 11 }}>{a.desc}</p>
                {stat ? (
                  <div className="flex items-center gap-3 text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <span>{stat.count} дархост</span>
                    {stat.failed > 0 && <span style={{ color: "hsl(347 89% 61%)" }}>{stat.failed} хато</span>}
                    <span>{stat.avgMs} мс</span>
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>Имрӯз истифода нашудааст</p>
                )}
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
