import { Check, ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { DatasetConfig } from "../registry/types";

export function DatasetPicker({
  title, icon: Icon, color, datasets, selectedKeys, multi, onToggle,
}: {
  title: string;
  icon: LucideIcon;
  color: string;
  datasets: DatasetConfig[];
  selectedKeys: Set<string>;
  multi: boolean;
  onToggle: (key: string) => void;
}) {
  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none" style={{ background: `${color}20` }}>
          <Icon size={17} style={{ color }} />
        </div>
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{title}</h2>
          <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
            {datasets.length} намуди маълумот
          </p>
        </div>
      </div>
      {datasets.length === 0 && (
        <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳеҷ маҷмӯа ёфт нашуд</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {datasets.map(ds => {
          const selected = selectedKeys.has(ds.key);
          return (
            <button
              key={ds.key}
              onClick={() => onToggle(ds.key)}
              className="w-full text-left rounded-xl border p-4 transition-all"
              style={{
                background: selected ? `${ds.color}10` : "hsl(var(--card))",
                borderColor: selected ? ds.color : "hsl(var(--border))",
                boxShadow: selected ? `0 0 0 2px ${ds.color}30` : "none",
              }}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none" style={{ background: `${ds.color}18` }}>
                  <ds.icon size={17} style={{ color: ds.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{ds.label}</p>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{
                    color: "hsl(var(--muted-foreground))", display: "-webkit-box",
                    WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
                  }}>{ds.desc}</p>
                  <p className="text-xs mt-1.5 font-mono" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>
                    {ds.table}{!ds.cols ? " · авто-сутун" : ""}
                  </p>
                </div>
                {multi
                  ? (
                    <div className="w-4 h-4 rounded border flex items-center justify-center flex-none mt-0.5"
                      style={{ background: selected ? ds.color : "transparent", borderColor: selected ? ds.color : "hsl(var(--border))" }}>
                      {selected && <Check size={9} color="#fff" />}
                    </div>
                  )
                  : <ChevronRight size={13} style={{ color: selected ? ds.color : "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                }
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
