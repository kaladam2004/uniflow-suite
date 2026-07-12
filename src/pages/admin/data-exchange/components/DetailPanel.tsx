import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format as fmtDate } from "date-fns";
import { Database, Clock, Link2, HardDrive, CheckCircle2, AlertTriangle, Layers } from "lucide-react";
import type { DatasetConfig } from "../registry/types";
import { findDataset } from "../registry/exportDatasets";
import { domainOf } from "../registry/domains";
import { fetchRowCount, fetchLastUpdated, fetchPreview } from "../lib/api";

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function DetailPanel({ dataset, selectedColCount }: { dataset: DatasetConfig; selectedColCount: number }) {
  const { data: rowCount, isFetching: countLoading } = useQuery({
    queryKey: ["dex-count", dataset.key],
    queryFn: () => fetchRowCount(dataset.table),
    staleTime: 15_000,
  });
  const { data: lastUpdated } = useQuery({
    queryKey: ["dex-lastupdated", dataset.key],
    queryFn: () => fetchLastUpdated(dataset.table, dataset.dateCol),
    staleTime: 15_000,
  });
  const [miniPreview, setMiniPreview] = useState<Record<string, unknown>[]>([]);
  useEffect(() => {
    fetchPreview(dataset.table, dataset.cols?.map(c => c.key) ?? null, 4).then(setMiniPreview).catch(() => setMiniPreview([]));
  }, [dataset.key, dataset.table, dataset.cols]);

  const est = (rowCount ?? 0) * (selectedColCount || 1) * 18;
  const deps = (dataset.dependencies ?? []).map(findDataset).filter((d): d is DatasetConfig => !!d);
  const relatedModules = [...new Set(deps.map(d => d.domain))].map(domainOf);

  const validations: { ok: boolean; label: string }[] = [
    { ok: (rowCount ?? 0) > 0, label: (rowCount ?? 0) > 0 ? "Ҷадвал маълумот дорад" : "Ҷадвал холист" },
    { ok: selectedColCount > 0, label: selectedColCount > 0 ? `${selectedColCount} сутун интихоб шуд` : "Ягон сутун интихоб нашуд" },
    { ok: true, label: `Сатҳи иҷозат: ${dataset.permissionScope ?? "Мувофиқи нақши шумо"}` },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b flex-none" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="flex items-center gap-2 mb-1">
          <dataset.icon size={16} style={{ color: dataset.color }} />
          <h3 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dataset.label}</h3>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>{dataset.desc}</p>
        <p className="text-xs mt-1 font-mono" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>ҷадвал: {dataset.table}</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <MiniStat icon={Database} label="Сабтҳо" value={countLoading ? "…" : (rowCount ?? 0).toLocaleString()} color={dataset.color} />
          <MiniStat icon={Clock} label="Навсозии охирин" value={lastUpdated ? fmtDate(new Date(lastUpdated), "dd.MM.yyyy") : "Номаълум"} color={dataset.color} />
          <MiniStat icon={HardDrive} label="Ҳаҷми тахминӣ" value={fmtSize(est)} color={dataset.color} />
          <MiniStat icon={Layers} label="Сутунҳо" value={String(selectedColCount)} color={dataset.color} />
        </div>

        <div>
          <SectionTitle>ВОБАСТАГӢ (Related Tables)</SectionTitle>
          {deps.length === 0
            ? <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Вобастагӣ нест</p>
            : (
              <div className="flex flex-wrap gap-1.5">
                {deps.map(d => (
                  <span key={d.key} className="text-xs px-2 py-1 rounded-full flex items-center gap-1" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                    <d.icon size={10} />{d.label}
                  </span>
                ))}
              </div>
            )}
        </div>

        <div>
          <SectionTitle>МОДУЛҲОИ ВОБАСТА (Related Modules)</SectionTitle>
          {relatedModules.length === 0
            ? <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Нест</p>
            : (
              <div className="flex flex-wrap gap-1.5">
                {relatedModules.map(m => (
                  <span key={m.key} className="text-xs px-2 py-1 rounded-full flex items-center gap-1" style={{ background: `${m.color}18`, color: m.color }}>
                    <m.icon size={10} />{m.label}
                  </span>
                ))}
              </div>
            )}
        </div>

        <div>
          <SectionTitle>ПЕШНАМОИШ (мухтасар)</SectionTitle>
          {miniPreview.length === 0
            ? <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p>
            : (
              <div className="overflow-x-auto rounded-lg border" style={{ borderColor: "hsl(var(--border))" }}>
                <table className="w-full" style={{ fontSize: 10 }}>
                  <tbody>
                    {miniPreview.slice(0, 3).map((r, i) => (
                      <tr key={i} style={{ borderTop: i > 0 ? "1px solid hsl(var(--border))" : "none" }}>
                        {Object.keys(r).slice(0, 3).map(k => (
                          <td key={k} className="px-2 py-1 max-w-16 truncate" style={{ color: "hsl(var(--foreground))" }}>{String(r[k] ?? "—")}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>

        <div>
          <SectionTitle>САНҶИШ (Validation)</SectionTitle>
          <div className="space-y-1">
            {validations.map((v, i) => (
              <div key={i} className="flex items-center gap-1.5">
                {v.ok ? <CheckCircle2 size={12} style={{ color: "hsl(160 84% 39%)", flexShrink: 0 }} /> : <AlertTriangle size={12} style={{ color: "hsl(38 92% 50%)", flexShrink: 0 }} />}
                <span className="text-xs" style={{ color: "hsl(var(--foreground))" }}>{v.label}</span>
              </div>
            ))}
          </div>
        </div>

        {dataset.permissionScope && (
          <div className="flex items-center gap-1.5">
            <Link2 size={11} style={{ color: "hsl(var(--muted-foreground))" }} />
            <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{dataset.permissionScope}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{children}</p>;
}
function MiniStat({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg p-2" style={{ background: "hsl(var(--muted))" }}>
      <div className="flex items-center gap-1 mb-0.5">
        <Icon size={10} style={{ color }} />
        <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 9 }}>{label}</span>
      </div>
      <p className="text-xs font-semibold font-mono truncate" style={{ color: "hsl(var(--foreground))" }}>{value}</p>
    </div>
  );
}
