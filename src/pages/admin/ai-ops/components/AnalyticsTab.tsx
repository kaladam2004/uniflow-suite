import { useEffect, useState } from "react";
import { findAgent } from "../registry/agents";
import { fetchAiLogsSince, type AiLogRow } from "../lib/api";
import { SectionCard, Loading, Empty } from "./shared";

function daysAgoISO(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function AnalyticsTab() {
  const [rows, setRows] = useState<AiLogRow[] | null>(null);

  useEffect(() => {
    fetchAiLogsSince(daysAgoISO(14)).then(setRows).catch(() => setRows([]));
  }, []);

  if (rows === null) return <Loading />;
  if (rows.length === 0) return <div className="p-6"><Empty text="Дар 14 рӯзи охир маълумот нест — пас аз якчанд амалиёти AI ин ҷо графикҳо пайдо мешаванд" /></div>;

  const byDay: Record<string, { count: number; tokens: number; failed: number }> = {};
  for (let i = 13; i >= 0; i--) {
    const key = daysAgoISO(i).slice(0, 10);
    byDay[key] = { count: 0, tokens: 0, failed: 0 };
  }
  for (const r of rows) {
    const key = r.created_at.slice(0, 10);
    if (!byDay[key]) continue;
    byDay[key].count++;
    byDay[key].tokens += r.tokens_used ?? 0;
    if (r.status === "failed") byDay[key].failed++;
  }
  const days = Object.entries(byDay);
  const maxCount = Math.max(1, ...days.map(([, v]) => v.count));

  const byOp: Record<string, { count: number; tokens: number; totalMs: number; msN: number }> = {};
  for (const r of rows) {
    const o = byOp[r.operation] ?? { count: 0, tokens: 0, totalMs: 0, msN: 0 };
    o.count++; o.tokens += r.tokens_used ?? 0;
    if (r.duration_ms != null) { o.totalMs += r.duration_ms; o.msN++; }
    byOp[r.operation] = o;
  }
  const opRows = Object.entries(byOp).sort((a, b) => b[1].count - a[1].count);
  const maxOpCount = Math.max(1, ...opRows.map(([, v]) => v.count));

  const totalTokens = rows.reduce((s, r) => s + (r.tokens_used ?? 0), 0);
  const totalRequests = rows.length;
  const failRate = totalRequests ? Math.round((rows.filter(r => r.status === "failed").length / totalRequests) * 100) : 0;

  return (
    <div className="p-6 w-full space-y-5">
      <SectionCard title="Дархостҳо аз рӯи рӯз" subtitle={`14 рӯзи охир · ${totalRequests} дархост · ${totalTokens.toLocaleString()} токен · ${failRate}% хато`}>
        <div className="flex items-end gap-1.5 h-40">
          {days.map(([day, v]) => (
            <div key={day} className="flex-1 flex flex-col items-center gap-1 group relative">
              <div className="w-full rounded-t" style={{
                height: `${Math.max(2, (v.count / maxCount) * 130)}px`,
                background: v.failed > 0 ? "linear-gradient(to top, hsl(347 89% 61%), hsl(217 91% 60%))" : "hsl(217 91% 60%)",
              }} title={`${day}: ${v.count} дархост, ${v.failed} хато`} />
              <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 8 }}>{day.slice(8, 10)}</span>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Тақсимот аз рӯи амалиёт" subtitle="14 рӯзи охир — дархостҳо, токенҳо, миёнаи вақт">
        <div className="space-y-2">
          {opRows.map(([op, v]) => {
            const agent = findAgent(op);
            return (
              <div key={op} className="flex items-center gap-3">
                <span className="text-xs w-40 truncate flex-none" style={{ color: "hsl(var(--foreground))" }}>{agent?.label ?? op}</span>
                <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full" style={{ width: `${(v.count / maxOpCount) * 100}%`, background: agent?.color ?? "hsl(var(--primary))" }} />
                </div>
                <span className="text-xs w-16 text-right font-mono flex-none" style={{ color: "hsl(var(--muted-foreground))" }}>{v.count}</span>
                <span className="text-xs w-20 text-right font-mono flex-none" style={{ color: "hsl(var(--muted-foreground))" }}>{v.tokens.toLocaleString()} tok</span>
                <span className="text-xs w-16 text-right font-mono flex-none" style={{ color: "hsl(var(--muted-foreground))" }}>{v.msN ? Math.round(v.totalMs / v.msN) : 0} мс</span>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
