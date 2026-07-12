/** Multi-dataset / full-backup / archive / scheduled-redirect export flows.
 *  Single-dataset exports go through ExportStepper instead (with the full
 *  Column Selector). These bulk modes always use every column of every
 *  table they touch, so the elaborate column selector doesn't apply here. */
import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { format as fmtDate } from "date-fns";
import { toast } from "sonner";
import {
  Download, Loader2, FileSpreadsheet, Table2, FileJson, FileText, FileCode,
  Database, FileArchive, GitCompare,
} from "lucide-react";
import type { DatasetConfig, ExportFmt } from "../registry/types";
import { EXPORT_DATASETS, findDataset } from "../registry/exportDatasets";
import { fetchRows, recordExportJob, logExchangeAudit } from "../lib/api";
import { buildBlob, saveSqlite, saveZip } from "../lib/generators";

export type BulkMode = "multi" | "zip" | "backup" | "archive" | "scheduled";
export const BULK_MODES: { key: BulkMode; label: string }[] = [
  { key: "multi", label: "Якчанд маҷмӯа" },
  { key: "zip", label: "Бастаи ZIP" },
  { key: "backup", label: "Нусхаи эҳтиётӣ (ҳама)" },
  { key: "archive", label: "Бойгонӣ (ҳама)" },
  { key: "scheduled", label: "Ҷадвалбандӣ" },
];

const FMT_ICONS: Record<ExportFmt, React.ElementType> = {
  xlsx: FileSpreadsheet, csv: Table2, pdf: FileText, json: FileJson, xml: FileCode, sql: Database, sqlite: FileArchive,
};
const FMT_LABELS: Record<ExportFmt, string> = { xlsx: "Excel", csv: "CSV", pdf: "PDF", json: "JSON", xml: "XML", sql: "SQL", sqlite: "SQLite" };

export function BulkExportPanel({
  mode, selectedKeys, onClear, onScheduleRequest,
}: {
  mode: BulkMode;
  selectedKeys: Set<string>;
  onClear: () => void;
  onScheduleRequest: () => void;
}) {
  const multiDatasets = [...selectedKeys].map(findDataset).filter((d): d is DatasetConfig => !!d);
  const [format, setFormat] = useState<ExportFmt>("xlsx");
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);

  const handleMultiExport = useCallback(async () => {
    if (multiDatasets.length === 0) return;
    setIsExporting(true);
    setProgress({ current: 0, total: multiDatasets.length });
    try {
      const files: { name: string; blob: Blob }[] = [];
      let totalRows = 0;
      for (let i = 0; i < multiDatasets.length; i++) {
        const ds = multiDatasets[i];
        const rows = await fetchRows(ds.table, { cols: ds.cols?.map(c => c.key) });
        totalRows += rows.length;
        const f = format === "pdf" || format === "sqlite" ? "xlsx" : format;
        files.push({ name: `${ds.key}.${f}`, blob: buildBlob(f, rows, ds.table, ds.label) });
        setProgress({ current: i + 1, total: multiDatasets.length });
      }
      const zipName = `smartums_${mode}_${fmtDate(new Date(), "yyyy-MM-dd_HHmm")}`;
      await saveZip(zipName, files);
      await recordExportJob({ dataset_keys: multiDatasets.map(d => d.key), mode, format: "zip", row_count: totalRows, size_bytes: files.reduce((s, f) => s + f.blob.size, 0) });
      await logExchangeAudit("export", null, { datasets: multiDatasets.map(d => d.key), mode, format });
      toast.success(`${multiDatasets.length} маҷмӯа дар як ZIP содир шуд`);
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  }, [multiDatasets, format, mode]);

  const handleFullBackup = useCallback(async () => {
    setIsExporting(true);
    setProgress({ current: 0, total: EXPORT_DATASETS.length });
    try {
      if (format === "sqlite") {
        const tables: { name: string; rows: Record<string, unknown>[] }[] = [];
        for (let i = 0; i < EXPORT_DATASETS.length; i++) {
          const ds = EXPORT_DATASETS[i];
          try {
            const rows = await fetchRows(ds.table, { cols: ds.cols?.map(c => c.key), limit: 20000 });
            tables.push({ name: ds.table, rows });
          } catch { /* skip tables the current session can't read */ }
          setProgress({ current: i + 1, total: EXPORT_DATASETS.length });
        }
        await saveSqlite(`smartums_${mode}_${fmtDate(new Date(), "yyyy-MM-dd")}`, tables);
        const total = tables.reduce((s, t) => s + t.rows.length, 0);
        await recordExportJob({ dataset_keys: EXPORT_DATASETS.map(d => d.key), mode, format, row_count: total, size_bytes: 0 });
      } else {
        const files: { name: string; blob: Blob }[] = [];
        let totalRows = 0;
        for (let i = 0; i < EXPORT_DATASETS.length; i++) {
          const ds = EXPORT_DATASETS[i];
          try {
            const rows = await fetchRows(ds.table, { cols: ds.cols?.map(c => c.key), limit: 20000 });
            totalRows += rows.length;
            const f = format === "pdf" ? "xlsx" : (format as "xlsx" | "csv" | "json" | "xml" | "sql");
            files.push({ name: `${ds.key}.${f}`, blob: buildBlob(f, rows, ds.table, ds.label) });
          } catch { /* skip unreadable tables */ }
          setProgress({ current: i + 1, total: EXPORT_DATASETS.length });
        }
        await saveZip(`smartums_${mode}_${fmtDate(new Date(), "yyyy-MM-dd_HHmm")}`, files);
        await recordExportJob({ dataset_keys: EXPORT_DATASETS.map(d => d.key), mode, format: "zip", row_count: totalRows, size_bytes: files.reduce((s, f) => s + f.blob.size, 0) });
      }
      await logExchangeAudit("export", null, { mode, format, scope: "all_datasets" });
      toast.success("Нусхаи эҳтиётии пурраи система тайёр шуд");
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  }, [format, mode]);

  if (mode === "scheduled") {
    return (
      <div className="max-w-md mx-auto p-10 flex flex-col items-center text-center gap-3">
        <GitCompare size={28} style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-sm" style={{ color: "hsl(var(--foreground))" }}>
          Содироти ҷадвалбандишуда дар варақаи «Ҷадвалбандӣ» танзим карда мешавад.
        </p>
        <button onClick={onScheduleRequest} className="px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
          Гузариш ба Ҷадвалбандӣ
        </button>
      </div>
    );
  }

  if (mode === "backup" || mode === "archive") {
    return (
      <div className="max-w-lg mx-auto p-6">
        <h3 className="text-sm font-semibold mb-1" style={{ color: "hsl(var(--foreground))" }}>
          {mode === "backup" ? "Нусхаи эҳтиётии пурра" : "Бойгонии система"}
        </h3>
        <p className="text-xs mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>
          Ҳамаи {EXPORT_DATASETS.length} маҷмӯаи маълумот содир мешавад
        </p>
        <FormatPicker format={format} setFormat={setFormat} formats={["xlsx", "csv", "json", "xml", "sql", "sqlite"]} />
        {progress && (
          <div className="mt-4">
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
              <motion.div className="h-full" style={{ background: "hsl(var(--primary))" }} animate={{ width: `${(progress.current / progress.total) * 100}%` }} />
            </div>
            <p className="text-xs mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{progress.current}/{progress.total} маҷмӯа коркард шуд</p>
          </div>
        )}
        <button onClick={handleFullBackup} disabled={isExporting}
          className="w-full mt-5 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
          {isExporting ? <><Loader2 size={14} className="animate-spin" />Тайёр мешавад...</> : <><Download size={14} />Сохтан ва зеркашӣ</>}
        </button>
      </div>
    );
  }

  // multi / zip
  if (multiDatasets.length === 0) {
    return <p className="text-sm text-center py-10" style={{ color: "hsl(var(--muted-foreground))" }}>Аз рӯйхати боло якчанд маҷмӯаро интихоб кунед</p>;
  }
  return (
    <div className="max-w-lg mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{multiDatasets.length} маҷмӯа интихоб шуд</h3>
        <button onClick={onClear} className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Пок кардани интихоб</button>
      </div>
      <div className="space-y-1 max-h-40 overflow-y-auto mb-4">
        {multiDatasets.map(ds => (
          <div key={ds.key} className="flex items-center gap-2 text-xs px-2 py-1.5 rounded" style={{ background: "hsl(var(--muted))" }}>
            <ds.icon size={12} style={{ color: ds.color }} /><span style={{ color: "hsl(var(--foreground))" }}>{ds.label}</span>
          </div>
        ))}
      </div>
      <FormatPicker format={format} setFormat={setFormat} formats={["xlsx", "csv", "json", "xml", "sql"]} />
      {progress && (
        <div className="mt-4">
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
            <motion.div className="h-full" style={{ background: "hsl(var(--primary))" }} animate={{ width: `${(progress.current / progress.total) * 100}%` }} />
          </div>
          <p className="text-xs mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{progress.current}/{progress.total}</p>
        </div>
      )}
      <button onClick={handleMultiExport} disabled={isExporting}
        className="w-full mt-5 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
        {isExporting ? <><Loader2 size={14} className="animate-spin" />Тайёр мешавад...</> : <><FileArchive size={14} />ZIP сохтан ва зеркашӣ</>}
      </button>
    </div>
  );
}

function FormatPicker({ format, setFormat, formats }: { format: ExportFmt; setFormat: (f: ExportFmt) => void; formats: ExportFmt[] }) {
  return (
    <div>
      <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>ФОРМАТИ ФАЙЛ</p>
      <div className="grid grid-cols-2 gap-1.5">
        {formats.map(f => {
          const Icon = FMT_ICONS[f];
          return (
            <button key={f} onClick={() => setFormat(f)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all"
              style={{
                background: format === f ? "hsl(var(--primary) / 0.12)" : "transparent",
                borderColor: format === f ? "hsl(var(--primary))" : "hsl(var(--border))",
                color: format === f ? "hsl(var(--primary))" : "hsl(var(--foreground))",
              }}>
              <Icon size={13} />{FMT_LABELS[f]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
