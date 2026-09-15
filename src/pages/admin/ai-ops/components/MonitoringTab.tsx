import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Clock } from "lucide-react";
import { findAgent, displayModelName } from "../registry/agents";
import { fetchRecentAiLogs, fetchCacheStats, type AiLogRow } from "../lib/api";
import { StatCard, SectionCard, Loading, Empty, fmtDate } from "./shared";

export function MonitoringTab() {
  const [logs, setLogs] = useState<AiLogRow[] | null>(null);
  const [cache, setCache] = useState<{ totalEntries: number; totalHits: number } | null>(null);

  useEffect(() => {
    fetchRecentAiLogs(60).then(setLogs).catch(() => setLogs([]));
    fetchCacheStats().then(setCache).catch(() => setCache(null));
  }, []);

  if (logs === null) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Cache — сабтҳо" value={String(cache?.totalEntries ?? 0)} />
        <StatCard label="Cache — hit-ҳо" value={String(cache?.totalHits ?? 0)} color="hsl(160 84% 39%)" />
        <StatCard label="Амалиётҳои охирин" value={String(logs.length)} />
        <StatCard label="Хатоҳо (охирин 60)" value={String(logs.filter(l => l.status === "failed").length)} color="hsl(347 89% 61%)" />
      </div>

      <SectionCard title="Ҷараёни зинда" subtitle="60 амалиёти охирини AI">
        {logs.length === 0 ? <Empty text="Ҳанӯз амалиёт нест" /> : (
          <div className="space-y-1 max-h-[520px] overflow-y-auto">
            {logs.map(l => {
              const agent = findAgent(l.operation);
              return (
                <div key={l.id} className="flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  {l.status === "success" ? <CheckCircle2 size={11} style={{ color: "hsl(160 84% 39%)", flexShrink: 0 }} /> : <XCircle size={11} style={{ color: "hsl(347 89% 61%)", flexShrink: 0 }} />}
                  <span className="flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{agent?.label ?? l.operation}</span>
                  {l.model && <span className="font-mono" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{displayModelName(l.model)}</span>}
                  {l.error_msg && <span style={{ color: "hsl(347 89% 61%)", fontSize: 10 }}>{l.error_msg}</span>}
                  <span className="flex items-center gap-0.5" style={{ color: "hsl(var(--muted-foreground))" }}><Clock size={9} />{l.duration_ms ?? "—"}мс</span>
                  <span style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{fmtDate(l.created_at)}</span>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
