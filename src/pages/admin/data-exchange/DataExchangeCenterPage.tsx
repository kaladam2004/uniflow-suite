/**
 * SMART UMS — Enterprise Data Exchange Center
 * Маркази корпоративии мубодилаи маълумот
 *
 * Layout: Header + Toolbar (tabs + mega filter) + Main Workspace only —
 * no second sidebar. The app's own SmartLayout sidebar is the only nav.
 */
import { useMemo, useState } from "react";
import { Search, Database, Download as DownloadIcon, Upload as UploadIcon, Clock, History as HistoryIcon } from "lucide-react";
import { DOMAINS } from "./registry/domains";
import { EXPORT_DATASETS, datasetsByDomain } from "./registry/exportDatasets";
import { IMPORT_DATASETS, findImportDataset } from "./registry/importDatasets";
import type { DomainKey } from "./registry/types";
import { DatasetPicker } from "./components/DatasetPicker";
import { ExportStepper } from "./components/ExportStepper";
import { BulkExportPanel, BULK_MODES, type BulkMode } from "./components/BulkExportPanel";
import { ImportWizard } from "./components/ImportWizard";
import { HistoryPanel } from "./components/HistoryPanel";
import { ScheduleManager } from "./components/ScheduleManager";

type MainTab = "export" | "import" | "schedules" | "history";
type SingleMode = "full" | "filtered" | "incremental" | "differential";
type ExportModeKey = SingleMode | BulkMode;

const SINGLE_MODES: { key: SingleMode; label: string }[] = [
  { key: "full", label: "Якто (муфассал)" },
];

export default function DataExchangeCenterPage() {
  const [mainTab, setMainTab] = useState<MainTab>("export");
  const [activeDomain, setActiveDomain] = useState<DomainKey | "all">("all");
  const [search, setSearch] = useState("");
  const [exportModeKey, setExportModeKey] = useState<ExportModeKey>("full");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [pickedDatasetKey, setPickedDatasetKey] = useState<string | null>(null);
  const [importKey, setImportKey] = useState<string | null>(null);
  const [scheduleSeed, setScheduleSeed] = useState<string[] | undefined>(undefined);

  const isSingleMode = exportModeKey === "full" || exportModeKey === "filtered" || exportModeKey === "incremental" || exportModeKey === "differential";
  const isMultiMode = exportModeKey === "multi" || exportModeKey === "zip";
  const isAllMode = exportModeKey === "backup" || exportModeKey === "archive";
  const isScheduledMode = exportModeKey === "scheduled";

  const filteredDatasets = useMemo(() => {
    let list = activeDomain === "all" ? EXPORT_DATASETS : datasetsByDomain(activeDomain);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(d => d.label.toLowerCase().includes(q) || d.desc.toLowerCase().includes(q) || d.table.includes(q));
    }
    return list;
  }, [activeDomain, search]);

  const pickedDataset = pickedDatasetKey ? EXPORT_DATASETS.find(d => d.key === pickedDatasetKey) ?? null : null;

  const handlePick = (key: string) => {
    if (isSingleMode) {
      setPickedDatasetKey(key);
    } else if (isMultiMode) {
      setSelectedKeys(s => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n; });
    }
  };

  const handleModeChange = (m: ExportModeKey) => {
    setExportModeKey(m);
    setPickedDatasetKey(null);
    setSelectedKeys(new Set());
  };

  const pickerTitle = activeDomain === "all" ? "Ҳамаи маҷмӯаҳо" : DOMAINS.find(d => d.key === activeDomain)!.label;
  const pickerIcon = activeDomain === "all" ? Database : DOMAINS.find(d => d.key === activeDomain)!.icon;
  const pickerColor = activeDomain === "all" ? "hsl(var(--primary))" : DOMAINS.find(d => d.key === activeDomain)!.color;

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ height: "calc(100vh - 56px)", background: "hsl(var(--background))", overflow: "hidden" }}>
      {/* Header */}
      <header className="flex-none px-6 py-4 border-b" style={{ borderColor: "hsl(var(--border))" }}>
        <h1 className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>Маркази мубодилаи маълумот</h1>
        <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          {EXPORT_DATASETS.length} маҷмӯа барои содирот · {IMPORT_DATASETS.length} намуд барои воридот
        </p>
      </header>

      {/* Toolbar: tabs */}
      <div className="flex-none px-6 border-b flex items-center gap-1" style={{ borderColor: "hsl(var(--border))" }}>
        {([
          ["export", DownloadIcon, "Содирот"],
          ["import", UploadIcon, "Воридот"],
          ["schedules", Clock, "Ҷадвалбандӣ"],
          ["history", HistoryIcon, "Таърих"],
        ] as const).map(([key, Icon, label]) => (
          <button key={key} onClick={() => setMainTab(key)}
            className="flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors"
            style={{
              color: mainTab === key ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
              borderBottom: mainTab === key ? "2px solid hsl(var(--primary))" : "2px solid transparent",
            }}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>

      {/* Toolbar: mega filter (export tab only) */}
      {mainTab === "export" && !pickedDataset && (
        <div className="flex-none px-6 py-3 border-b space-y-2.5" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center gap-2 flex-wrap">
            <select value={exportModeKey} onChange={e => handleModeChange(e.target.value as ExportModeKey)}
              className="text-xs rounded-lg border px-2.5 py-2 bg-transparent font-medium" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
              {SINGLE_MODES.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
              {BULK_MODES.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯи маҷмӯа..."
                className="w-full text-xs rounded-lg border pl-8 pr-3 py-2 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
          </div>
          {(isSingleMode || isMultiMode) && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <Chip active={activeDomain === "all"} onClick={() => setActiveDomain("all")} label="Ҳама" count={EXPORT_DATASETS.length} />
              {DOMAINS.map(d => (
                <Chip key={d.key} active={activeDomain === d.key} onClick={() => setActiveDomain(d.key)} label={d.label} count={datasetsByDomain(d.key).length} color={d.color} icon={d.icon} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto flex flex-col">
        {mainTab === "export" && (
          <>
            {isSingleMode && pickedDataset && (
              <ExportStepper dataset={pickedDataset} onBack={() => setPickedDatasetKey(null)} />
            )}
            {isSingleMode && !pickedDataset && (
              <div className="overflow-y-auto">
                <DatasetPicker title={pickerTitle} icon={pickerIcon} color={pickerColor} datasets={filteredDatasets} selectedKeys={selectedKeys} multi={false} onToggle={handlePick} />
              </div>
            )}
            {isMultiMode && (
              <div className="overflow-y-auto flex flex-col">
                <DatasetPicker title={pickerTitle} icon={pickerIcon} color={pickerColor} datasets={filteredDatasets} selectedKeys={selectedKeys} multi onToggle={handlePick} />
                <div className="border-t" style={{ borderColor: "hsl(var(--border))" }}>
                  <BulkExportPanel mode={exportModeKey as BulkMode} selectedKeys={selectedKeys} onClear={() => setSelectedKeys(new Set())} onScheduleRequest={() => {}} />
                </div>
              </div>
            )}
            {(isAllMode || isScheduledMode) && (
              <BulkExportPanel mode={exportModeKey as BulkMode} selectedKeys={selectedKeys} onClear={() => setSelectedKeys(new Set())}
                onScheduleRequest={() => { setScheduleSeed([...selectedKeys]); setMainTab("schedules"); }} />
            )}
          </>
        )}

        {mainTab === "import" && (
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex-none px-6 py-3 border-b flex items-center gap-1.5 overflow-x-auto" style={{ borderColor: "hsl(var(--border))" }}>
              {IMPORT_DATASETS.map(cfg => (
                <button key={cfg.key} onClick={() => setImportKey(cfg.key)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium flex-none"
                  style={{
                    background: importKey === cfg.key ? `${cfg.color}15` : "transparent",
                    borderColor: importKey === cfg.key ? cfg.color : "hsl(var(--border))",
                    color: importKey === cfg.key ? cfg.color : "hsl(var(--foreground))",
                  }}>
                  <cfg.icon size={12} />{cfg.label}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto">
              <ImportWizard cfg={importKey ? findImportDataset(importKey) ?? null : null} />
            </div>
          </div>
        )}

        {mainTab === "schedules" && <ScheduleManager preselectedKeys={scheduleSeed} />}
        {mainTab === "history" && <HistoryPanel />}
      </main>
    </div>
  );
}

function Chip({ active, onClick, label, count, color, icon: Icon }: {
  active: boolean; onClick: () => void; label: string; count: number; color?: string; icon?: React.ElementType;
}) {
  const c = color ?? "hsl(var(--primary))";
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium flex-none whitespace-nowrap"
      style={{ background: active ? `${c}15` : "transparent", borderColor: active ? c : "hsl(var(--border))", color: active ? c : "hsl(var(--foreground))" }}>
      {Icon && <Icon size={11} />}{label}
      <span className="text-xs" style={{ fontSize: 10, opacity: 0.7 }}>{count}</span>
    </button>
  );
}
