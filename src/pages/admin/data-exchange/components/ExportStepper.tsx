import { useEffect, useMemo, useState, useCallback } from "react";
import { format as fmtDate } from "date-fns";
import { toast } from "sonner";
import {
  ChevronLeft, ChevronRight, Loader2, Download, CheckCircle2, AlertTriangle,
  FileSpreadsheet, Table2, FileJson, FileText, FileCode, Database, FileArchive, RotateCcw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import type { DatasetConfig, ExportFmt } from "../registry/types";
import { fetchPreview, fetchRows, recordExportJob, logExchangeAudit } from "../lib/api";
import { ColumnSelector, type ColumnSelectorState } from "./ColumnSelector";
import { DetailPanel } from "./DetailPanel";
import { colsOrAuto, buildBlob, savePdf, saveSqlite, triggerDownload } from "../lib/generators";
import { applyCalculatedColumns } from "../lib/calculatedColumns";

type Step = 1 | 2 | 3 | 4 | 5 | 6;
const STEP_LABELS = ["Сутунҳо", "Филтрҳо", "Пешнамоиш", "Санҷиш", "Танзимоти содирот", "Тавлид ва зеркашӣ"];

const FMT_ICONS: Record<ExportFmt, React.ElementType> = {
  xlsx: FileSpreadsheet, csv: Table2, pdf: FileText, json: FileJson, xml: FileCode, sql: Database, sqlite: FileArchive,
};
const FMT_LABELS: Record<ExportFmt, string> = { xlsx: "Excel", csv: "CSV", pdf: "PDF", json: "JSON", xml: "XML", sql: "SQL", sqlite: "SQLite" };
const EXPORT_MODES = [
  { key: "full", label: "Пурра" },
  { key: "filtered", label: "Филтршуда (аз рӯи сана)" },
  { key: "incremental", label: "Иловагӣ (аз содироти охирин)" },
] as const;

export function ExportStepper({ dataset, onBack }: { dataset: DatasetConfig; onBack: () => void }) {
  const [step, setStep] = useState<Step>(1);
  const [sampleRows, setSampleRows] = useState<Record<string, unknown>[]>([]);
  const [loadingSample, setLoadingSample] = useState(true);
  const [colState, setColState] = useState<ColumnSelectorState>({ order: [], pinned: [], calculated: [] });
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [mode, setMode] = useState<(typeof EXPORT_MODES)[number]["key"]>("full");
  const [format, setFormat] = useState<ExportFmt>("xlsx");
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [done, setDone] = useState<{ rows: number } | null>(null);

  const allCols = useMemo(() => colsOrAuto(sampleRows, dataset.cols), [sampleRows, dataset.cols]);

  useEffect(() => {
    setLoadingSample(true);
    fetchPreview(dataset.table, dataset.cols?.map(c => c.key) ?? null, 20)
      .then(rows => {
        setSampleRows(rows);
        const cols = colsOrAuto(rows, dataset.cols);
        setColState({ order: cols.map(c => c.key), pinned: [], calculated: [] });
        setFormat(dataset.formats[0] ?? "xlsx");
      })
      .catch(() => setSampleRows([]))
      .finally(() => setLoadingSample(false));
  }, [dataset.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const lastExportKey = `smartums.dex.lastExport.${dataset.key}`;

  const effectiveDateFrom = mode === "incremental" ? (localStorage.getItem(lastExportKey) ?? "") : dateFrom;

  const loadPreview = useCallback(async () => {
    setLoadingPreview(true);
    try {
      const realCols = colState.order.filter(k => !k.startsWith("calc_"));
      const rows = await fetchRows(dataset.table, {
        cols: realCols.length > 0 ? realCols : undefined,
        dateCol: dataset.dateCol, dateFrom: effectiveDateFrom || undefined, dateTo: dateTo || undefined,
        limit: 100,
      });
      const withCalc = applyCalculatedColumns(rows, colState.calculated);
      setPreviewRows(withCalc);
    } catch (err) {
      toast.error(`Хатои пешнамоиш: ${err instanceof Error ? err.message : "Номаълум"}`);
      setPreviewRows([]);
    } finally {
      setLoadingPreview(false);
    }
  }, [dataset, colState, effectiveDateFrom, dateTo]);

  const goToStep = useCallback((s: Step) => {
    if (s === 3) loadPreview();
    setStep(s);
  }, [loadPreview]);

  const validations = useMemo(() => {
    const list: { ok: boolean; label: string }[] = [
      { ok: colState.order.length > 0, label: colState.order.length > 0 ? `${colState.order.length} сутун интихоб шуд` : "Ягон сутун интихоб нашудааст — ба қадами 1 баргардед" },
      { ok: previewRows.length > 0 || sampleRows.length === 0, label: previewRows.length > 0 ? `${previewRows.length} сабт барои содирот тайёр аст` : "Дар филтри интихобшуда сабт ёфт нашуд" },
      { ok: !dateFrom || !dateTo || dateFrom <= dateTo, label: (!dateFrom || !dateTo || dateFrom <= dateTo) ? "Филтри сана дуруст аст" : "Санаи «аз» бояд пеш аз «то» бошад" },
    ];
    for (const c of colState.calculated) {
      list.push({ ok: true, label: `Сутуни ҳисобшаванда «${c.label}» тайёр аст` });
    }
    return list;
  }, [colState, previewRows, sampleRows, dateFrom, dateTo]);
  const dateRangeInvalid = !!dateFrom && !!dateTo && dateFrom > dateTo;
  const canProceedFromValidation = colState.order.length > 0 && !dateRangeInvalid;

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    try {
      const realCols = colState.order.filter(k => !k.startsWith("calc_"));
      const rows = await fetchRows(dataset.table, {
        cols: realCols.length > 0 ? realCols : undefined,
        dateCol: dataset.dateCol, dateFrom: effectiveDateFrom || undefined, dateTo: dateTo || undefined,
      });
      const finalRows = applyCalculatedColumns(rows, colState.calculated).map(r => {
        const ordered: Record<string, unknown> = {};
        for (const k of colState.order) ordered[k] = r[k];
        return ordered;
      });

      const filename = `${dataset.key}_${fmtDate(new Date(), "yyyy-MM-dd")}`;
      if (format === "pdf") {
        const labelOf = (k: string) => allCols.find(c => c.key === k)?.label ?? colState.calculated.find(c => c.key === k)?.label ?? k;
        savePdf({ filename: `${filename}.pdf`, title: `SMART UMS — ${dataset.label}`, subtitle: `Санаи содирот: ${fmtDate(new Date(), "dd.MM.yyyy")}`, rows: finalRows, columns: colState.order.map(k => ({ key: k, label: labelOf(k) })) });
      } else if (format === "sqlite") {
        await saveSqlite(filename, [{ name: dataset.table, rows: finalRows }]);
      } else {
        const blob = buildBlob(format, finalRows, dataset.table, dataset.label);
        triggerDownload(blob, `${filename}.${format}`);
      }

      localStorage.setItem(lastExportKey, new Date().toISOString());
      await recordExportJob({
        dataset_keys: [dataset.key], mode, format,
        filters: { dateFrom: effectiveDateFrom, dateTo, columns: colState.order },
        row_count: finalRows.length, size_bytes: finalRows.length * colState.order.length * 18,
      });
      await logExchangeAudit("export", null, { dataset: dataset.key, mode, format, columns: colState.order.length, rows: finalRows.length });

      setDone({ rows: finalRows.length });
      toast.success(`"${dataset.label}" — ${finalRows.length} сабт содир шуд`);
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setIsGenerating(false);
    }
  }, [dataset, colState, format, mode, effectiveDateFrom, dateTo, allCols, lastExportKey]);

  const restart = useCallback(() => {
    setStep(1); setDone(null); setPreviewRows([]);
  }, []);

  if (loadingSample) {
    return <div className="flex items-center justify-center h-64"><Loader2 size={24} className="animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>;
  }

  return (
    <div className="flex flex-1 min-h-0">
      <div className="flex-1 min-w-0 overflow-y-auto p-6">
        {/* Header row */}
        <div className="flex items-center gap-3 mb-5">
          <button onClick={onBack} className="p-1.5 rounded-lg border flex-none" style={{ borderColor: "hsl(var(--border))" }}>
            <ChevronLeft size={14} style={{ color: "hsl(var(--foreground))" }} />
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{dataset.label}</h2>
          </div>
        </div>

        {/* Step indicator */}
        <div className="flex items-center mb-6 flex-wrap gap-y-2">
          {STEP_LABELS.map((label, i) => {
            const n = (i + 1) as Step;
            const doneStep = step > n, cur = step === n;
            return (
              <div key={n} className="flex items-center">
                <button onClick={() => n < step && goToStep(n)} className="flex items-center gap-1.5" disabled={n >= step}>
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-none"
                    style={{ background: doneStep ? "hsl(160 84% 39%)" : cur ? dataset.color : "hsl(var(--muted))", color: doneStep || cur ? "#fff" : "hsl(var(--muted-foreground))" }}>
                    {doneStep ? <CheckCircle2 size={12} /> : n}
                  </div>
                  <span className="text-xs font-medium hidden md:block" style={{ color: cur ? dataset.color : "hsl(var(--muted-foreground))" }}>{label}</span>
                </button>
                {i < STEP_LABELS.length - 1 && <div className="w-6 md:w-10 h-px mx-1.5" style={{ background: step > n ? "hsl(160 84% 39%)" : "hsl(var(--border))" }} />}
              </div>
            );
          })}
        </div>

        {/* Step 1: Column selection */}
        {step === 1 && (
          <div>
            <ColumnSelector dataset={dataset} allCols={allCols} sampleRows={sampleRows} value={colState} onChange={setColState} />
            <StepNav onNext={() => goToStep(2)} nextDisabled={colState.order.length === 0} color={dataset.color} />
          </div>
        )}

        {/* Step 2: Filters */}
        {step === 2 && (
          <div className="max-w-md space-y-4">
            <div>
              <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>НАМУДИ СОДИРОТ</p>
              <div className="grid grid-cols-1 gap-1.5">
                {EXPORT_MODES.map(m => (
                  <button key={m.key} onClick={() => setMode(m.key)} disabled={m.key !== "full" && !dataset.dateCol}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border text-sm disabled:opacity-40"
                    style={{ borderColor: mode === m.key ? dataset.color : "hsl(var(--border))", background: mode === m.key ? `${dataset.color}12` : "transparent", color: mode === m.key ? dataset.color : "hsl(var(--foreground))" }}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            {mode === "filtered" && dataset.dateCol && (
              <div>
                <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>ФИЛТРИ САНА ({dataset.dateCol})</p>
                <div className="space-y-1.5">
                  <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ fontSize: 12, height: 34 }} />
                  <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} style={{ fontSize: 12, height: 34 }} />
                </div>
              </div>
            )}
            {mode === "incremental" && (
              <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                {localStorage.getItem(lastExportKey)
                  ? `Танҳо сабтҳои баъди ${fmtDate(new Date(localStorage.getItem(lastExportKey)!), "dd.MM.yyyy HH:mm")} содир мешаванд.`
                  : "Содироти қаблӣ ёфт нашуд — ин бор ҳамаи сабтҳо содир мешаванд."}
              </p>
            )}
            <StepBackNav onBack={() => setStep(1)} onNext={() => goToStep(3)} color={dataset.color} />
          </div>
        )}

        {/* Step 3: Preview (100 records) */}
        {step === 3 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>ПЕШНАМОИШ — то 100 сабт</p>
              {loadingPreview && <Loader2 size={13} className="animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />}
            </div>
            {previewRows.length === 0 && !loadingPreview ? (
              <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Дар ин филтр сабт ёфт нашуд.</p>
            ) : (
              <div className="overflow-auto rounded-xl border max-h-[420px]" style={{ borderColor: "hsl(var(--border))" }}>
                <table className="w-full" style={{ fontSize: 11 }}>
                  <thead>
                    <tr style={{ background: "hsl(var(--muted))" }}>
                      {colState.order.map(k => (
                        <th key={k} className="px-2 py-2 text-left font-semibold whitespace-nowrap sticky top-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                          {allCols.find(c => c.key === k)?.label ?? colState.calculated.find(c => c.key === k)?.label ?? k}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r, i) => (
                      <tr key={i} style={{ borderTop: "1px solid hsl(var(--border))" }}>
                        {colState.order.map(k => (
                          <td key={k} className="px-2 py-1.5 max-w-32 truncate" style={{ color: "hsl(var(--foreground))" }}>{String(r[k] ?? "—")}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <StepBackNav onBack={() => setStep(2)} onNext={() => setStep(4)} color={dataset.color} />
          </div>
        )}

        {/* Step 4: Validation */}
        {step === 4 && (
          <div className="max-w-md">
            <p className="text-xs font-semibold mb-3 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>САНҶИШ</p>
            <div className="space-y-2 mb-5">
              {validations.map((v, i) => (
                <div key={i} className="flex items-start gap-2 px-3 py-2 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  {v.ok ? <CheckCircle2 size={14} style={{ color: "hsl(160 84% 39%)", flexShrink: 0, marginTop: 1 }} /> : <AlertTriangle size={14} style={{ color: "hsl(347 89% 61%)", flexShrink: 0, marginTop: 1 }} />}
                  <span className="text-xs" style={{ color: "hsl(var(--foreground))" }}>{v.label}</span>
                </div>
              ))}
            </div>
            <StepBackNav onBack={() => setStep(3)} onNext={() => setStep(5)} nextDisabled={!canProceedFromValidation} color={dataset.color} />
          </div>
        )}

        {/* Step 5: Export options (format chosen here, last) */}
        {step === 5 && (
          <div className="max-w-md">
            <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>ФОРМАТИ ФАЙЛ</p>
            <div className="grid grid-cols-2 gap-1.5 mb-5">
              {dataset.formats.map(f => {
                const FIcon = FMT_ICONS[f];
                return (
                  <button key={f} onClick={() => setFormat(f)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium"
                    style={{ background: format === f ? `${dataset.color}15` : "transparent", borderColor: format === f ? dataset.color : "hsl(var(--border))", color: format === f ? dataset.color : "hsl(var(--foreground))" }}>
                    <FIcon size={13} />{FMT_LABELS[f]}
                  </button>
                );
              })}
            </div>
            <StepBackNav onBack={() => setStep(4)} onNext={() => setStep(6)} color={dataset.color} />
          </div>
        )}

        {/* Step 6: Generate + Download */}
        {step === 6 && (
          <div className="max-w-md">
            {!done ? (
              <>
                <div className="rounded-xl p-4 space-y-1.5 mb-5" style={{ background: "hsl(var(--muted))" }}>
                  <SummaryRow label="Маҷмӯа" value={dataset.label} />
                  <SummaryRow label="Сутунҳо" value={String(colState.order.length)} />
                  <SummaryRow label="Намуди содирот" value={EXPORT_MODES.find(m => m.key === mode)?.label ?? mode} />
                  <SummaryRow label="Формат" value={FMT_LABELS[format]} color={dataset.color} />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setStep(5)} className="px-4 py-2.5 rounded-lg border text-sm" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бозгашт</button>
                  <button onClick={handleGenerate} disabled={isGenerating}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ background: dataset.color, color: "#fff" }}>
                    {isGenerating ? <><Loader2 size={14} className="animate-spin" />Тавлид мешавад...</> : <><Download size={14} />Тавлид ва зеркашӣ</>}
                  </button>
                </div>
              </>
            ) : (
              <div className="border rounded-xl p-8 text-center" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3" style={{ background: "hsl(160 84% 39% / 0.18)" }}>
                  <CheckCircle2 size={24} style={{ color: "hsl(160 84% 39%)" }} />
                </div>
                <p className="font-semibold text-sm" style={{ color: "hsl(var(--foreground))" }}>Файл зеркашӣ шуд</p>
                <p className="text-xs mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{done.rows} сабт содир шуд. Дар «Таърих» дастрас аст.</p>
                <button onClick={restart} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                  <RotateCcw size={13} />Боз содирот
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail Panel — the entire right side */}
      <aside className="flex-none w-80 border-l overflow-hidden" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
        <DetailPanel dataset={dataset} selectedColCount={colState.order.length} />
      </aside>
    </div>
  );
}

function StepNav({ onNext, nextDisabled, color }: { onNext: () => void; nextDisabled?: boolean; color: string }) {
  return (
    <div className="flex justify-end mt-5">
      <button onClick={onNext} disabled={nextDisabled} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ background: color, color: "#fff" }}>
        Идома <ChevronRight size={14} />
      </button>
    </div>
  );
}
function StepBackNav({ onBack, onNext, nextDisabled, color }: { onBack: () => void; onNext: () => void; nextDisabled?: boolean; color: string }) {
  return (
    <div className="flex gap-2 mt-5">
      <button onClick={onBack} className="px-4 py-2.5 rounded-lg border text-sm" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бозгашт</button>
      <button onClick={onNext} disabled={nextDisabled} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50" style={{ background: color, color: "#fff" }}>
        Идома <ChevronRight size={14} />
      </button>
    </div>
  );
}
function SummaryRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{label}:</span>
      <span className="text-xs font-semibold" style={{ color: color ?? "hsl(var(--foreground))" }}>{value}</span>
    </div>
  );
}
