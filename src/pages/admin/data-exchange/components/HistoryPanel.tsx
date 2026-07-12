import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { format as fmtDate } from "date-fns";
import { Download, RotateCcw, Loader2, FileDown, FileUp, Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { findDataset } from "../registry/exportDatasets";
import {
  listExportJobs, listImportJobs, runImportRollback, bumpDownloadCount,
  fetchRows, type ExportJobRow, type ImportJobRow,
} from "../lib/api";
import { buildBlob, saveZip, savePdf, triggerDownload, colsOrAuto } from "../lib/generators";

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function HistoryPanel() {
  const [tab, setTab] = useState<"export" | "import">("export");
  const [exportJobs, setExportJobs] = useState<ExportJobRow[]>([]);
  const [importJobs, setImportJobs] = useState<ImportJobRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [ex, im] = await Promise.all([listExportJobs(), listImportJobs()]);
      setExportJobs(ex);
      setImportJobs(im);
    } catch (err) {
      toast.error(`Хатои боркунии таърих: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const redownload = useCallback(async (job: ExportJobRow) => {
    setBusyId(job.id);
    try {
      if (job.storage_path) {
        const { data, error } = await supabase.storage.from("data-exchange").createSignedUrl(job.storage_path, 60);
        if (error) throw error;
        window.open(data.signedUrl, "_blank");
      } else {
        const datasets = job.dataset_keys.map(findDataset).filter((d): d is NonNullable<typeof d> => !!d);
        if (datasets.length === 0) { toast.error("Ин маҷмӯаҳо дигар мавҷуд нестанд"); return; }
        if (datasets.length === 1 && job.format !== "zip") {
          const ds = datasets[0];
          const rows = await fetchRows(ds.table, { cols: ds.cols?.map(c => c.key) });
          const filename = `${ds.key}_${fmtDate(new Date(), "yyyy-MM-dd")}`;
          if (job.format === "pdf") {
            savePdf({ filename: `${filename}.pdf`, title: `SMART UMS — ${ds.label}`, rows, columns: colsOrAuto(rows, ds.cols).map(c => ({ key: c.key, label: c.label })) });
          } else {
            const blob = buildBlob(job.format as "xlsx" | "csv" | "json" | "xml" | "sql", rows, ds.table, ds.label);
            triggerDownload(blob, `${filename}.${job.format}`);
          }
        } else {
          const files = await Promise.all(datasets.map(async ds => {
            const rows = await fetchRows(ds.table, { cols: ds.cols?.map(c => c.key), limit: 20000 });
            const f = job.format === "pdf" || job.format === "zip" || job.format === "sqlite" ? "xlsx" : (job.format as "xlsx" | "csv" | "json" | "xml" | "sql");
            return { name: `${ds.key}.${f}`, blob: buildBlob(f, rows, ds.table, ds.label) };
          }));
          await saveZip(`smartums_${job.mode}_${fmtDate(new Date(), "yyyy-MM-dd_HHmm")}`, files);
        }
      }
      await bumpDownloadCount(job.id, job.download_count);
      refresh();
      toast.success("Зеркашӣ оғоз шуд");
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setBusyId(null);
    }
  }, [refresh]);

  const rollback = useCallback(async (job: ImportJobRow) => {
    setBusyId(job.id);
    try {
      const r = await runImportRollback(job.id);
      toast.success(`Бекор шуд: ${r.deleted} нест шуд, ${r.restored} барқарор шуд`);
      refresh();
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setBusyId(null);
    }
  }, [refresh]);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex gap-2 mb-5">
        {(["export", "import"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className="px-4 py-2 rounded-lg text-sm font-medium"
            style={{ background: tab === t ? "hsl(var(--primary))" : "hsl(var(--muted))", color: tab === t ? "#fff" : "hsl(var(--foreground))" }}>
            {t === "export" ? "Таърихи содирот" : "Таърихи воридот"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 size={20} className="animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : tab === "export" ? (
        <div className="space-y-2">
          {exportJobs.length === 0 && <EmptyRow text="Ҳанӯз содиротеро иҷро накардаед" />}
          {exportJobs.map(job => (
            <div key={job.id} className="flex items-center gap-3 px-4 py-3 rounded-xl border" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <FileDown size={16} style={{ color: "hsl(var(--primary))", flexShrink: 0 }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>
                  {job.dataset_keys.map(k => findDataset(k)?.label ?? k).join(", ")}
                </p>
                <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {job.mode} · {job.format.toUpperCase()} · {job.row_count.toLocaleString()} сабт · {fmtSize(job.size_bytes)} · {fmtDate(new Date(job.created_at), "dd.MM.yyyy HH:mm")}
                  {job.download_count > 0 && ` · ${job.download_count}× зеркашӣ шуд`}
                </p>
              </div>
              <button onClick={() => redownload(job)} disabled={busyId === job.id}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-50"
                style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                {busyId === job.id ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                Боз зеркашӣ
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {importJobs.length === 0 && <EmptyRow text="Ҳанӯз воридотеро иҷро накардаед" />}
          {importJobs.map(job => (
            <div key={job.id} className="flex items-center gap-3 px-4 py-3 rounded-xl border" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <FileUp size={16} style={{ color: "hsl(var(--primary))", flexShrink: 0 }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>
                  {findDataset(job.dataset_key)?.label ?? job.dataset_key}
                  <StatusBadge status={job.status} />
                </p>
                <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {job.success_rows} муваффақ · {job.skipped_rows} гузаронда · {job.error_rows} хато · {fmtDate(new Date(job.created_at), "dd.MM.yyyy HH:mm")}
                </p>
              </div>
              {job.status === "committed" && (
                <button onClick={() => rollback(job)} disabled={busyId === job.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-50"
                  style={{ borderColor: "hsl(347 89% 61%)", color: "hsl(347 89% 61%)" }}>
                  {busyId === job.id ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                  Бекор кардан
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    committed: { label: "тасдиқшуда", color: "hsl(160 84% 39%)", icon: Check },
    rolled_back: { label: "бекоршуда", color: "hsl(347 89% 61%)", icon: X },
    dry_run: { label: "санҷиш", color: "hsl(38 92% 50%)", icon: Loader2 },
  };
  const m = map[status] ?? map.dry_run;
  return (
    <span className="ml-2 inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full" style={{ background: `${m.color}18`, color: m.color, fontSize: 10 }}>
      <m.icon size={9} />{m.label}
    </span>
  );
}
function EmptyRow({ text }: { text: string }) {
  return <p className="text-sm text-center py-10" style={{ color: "hsl(var(--muted-foreground))" }}>{text}</p>;
}
