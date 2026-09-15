import { useEffect, useState } from "react";
import { Shield, Gauge, Database as DatabaseIcon } from "lucide-react";
import { AGENTS, displayProviderName } from "../registry/agents";
import { fetchAiLogsSince, summarize, type AiLogsSummary } from "../lib/api";
import { Loading, Badge } from "./shared";

function sevenDaysAgoISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString();
}

export function AgentsTab() {
  const [summary, setSummary] = useState<AiLogsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAiLogsSince(sevenDaysAgoISO()).then(rows => setSummary(summarize(rows))).catch(() => setSummary(null)).finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-4">
      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
        {AGENTS.filter(a => a.isAi).length} агенти AI + 1 функсияи ғайри-AI (номаш гумроҳкунанда). Омори 7 рӯзи охир.
      </p>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      {AGENTS.map(a => {
        const stat = summary?.byOperation[a.key];
        return (
          <div key={a.key} className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none" style={{ background: `${a.color}18` }}>
                <a.icon size={17} style={{ color: a.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{a.label}</span>
                  <span className="text-xs font-mono" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{a.functionName}</span>
                  {!a.isAi && <Badge color="hsl(var(--muted-foreground))">на AI</Badge>}
                  {a.hasRateLimit && <Badge color="hsl(38 92% 50%)">rate-limit</Badge>}
                  {a.hasCache && <Badge color="hsl(187 85% 45%)">cache</Badge>}
                  {a.hasModerationLog && <Badge color="hsl(347 89% 61%)">moderation</Badge>}
                </div>
                <p className="text-xs mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{a.desc}</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                  <div>
                    <p className="text-xs font-semibold mb-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><Gauge size={10} />Хизматрасонҳо (тартиби fallback)</p>
                    {a.providers.length ? a.providers.map(p => <p key={p} className="text-xs font-mono" style={{ color: "hsl(var(--foreground))" }}>{displayProviderName(p)}</p>) : <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>—</p>}
                  </div>
                  <div>
                    <p className="text-xs font-semibold mb-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><Shield size={10} />Нақшҳои иҷозатдор</p>
                    <p className="text-xs" style={{ color: "hsl(var(--foreground))" }}>{a.roles.join(", ")}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold mb-1 flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}><DatabaseIcon size={10} />Ҷадвалҳо</p>
                    <p className="text-xs" style={{ color: "hsl(var(--foreground))" }}>{a.tables.join(", ")}</p>
                  </div>
                </div>

                {a.persistsMeta && (
                  <p className="text-xs mt-2" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>Метаданные захира мешавад дар: <span className="font-mono">{a.persistsMeta}</span></p>
                )}

                <div className="flex items-center gap-4 mt-3 pt-3 border-t" style={{ borderColor: "hsl(var(--border))" }}>
                  {stat ? (
                    <>
                      <StatMini label="Дархостҳо" value={stat.count} />
                      <StatMini label="Хато" value={stat.failed} color={stat.failed > 0 ? "hsl(347 89% 61%)" : undefined} />
                      <StatMini label="Токенҳо" value={stat.tokens} />
                      <StatMini label="Миёнаи вақт" value={`${stat.avgMs} мс`} />
                    </>
                  ) : <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Дар 7 рӯзи охир истифода нашудааст</p>}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
}

function StatMini({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div>
      <p className="text-xs font-mono font-semibold" style={{ color: color ?? "hsl(var(--foreground))" }}>{value}</p>
      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 9 }}>{label}</p>
    </div>
  );
}
