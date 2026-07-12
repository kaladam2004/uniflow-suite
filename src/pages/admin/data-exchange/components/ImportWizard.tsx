import { useCallback, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  Upload, Download, Check, X, AlertTriangle, Loader2, ArrowRight,
  CheckCircle2, RotateCcw, ArrowLeftRight,
} from "lucide-react";
import type { ImportDatasetConfig } from "../registry/types";
import { runImportCommit, runImportRollback, type ImportResult } from "../lib/api";

type Step = 1 | 2 | 3 | 4 | 5;
const STEP_LABELS = ["Шаблон", "Мутобиқсозии сутунҳо", "Дубораҳо ва низоъ", "Пешнамоиш (Dry Run)", "Тайёр"];

function normalize(s: string): string {
  return s.toLowerCase().replace(/[\s_-]+/g, "");
}

function parseFile(file: File): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const wb = XLSX.read(ev.target?.result, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });
        const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
        resolve({ headers, rows });
      } catch {
        reject(new Error("Файл хонда нашуд"));
      }
    };
    reader.onerror = () => reject(new Error("Файл хонда нашуд"));
    reader.readAsArrayBuffer(file);
  });
}

function downloadTemplate(cfg: ImportDatasetConfig) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(cfg.example);
  XLSX.utils.book_append_sheet(wb, ws, "Намуна");
  XLSX.writeFile(wb, `shablon_${cfg.key}.xlsx`);
}

export function ImportWizard({ cfg }: { cfg: ImportDatasetConfig | null }) {
  const [step, setStep] = useState<Step>(1);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [conflictStrategy, setConflictStrategy] = useState<"skip" | "overwrite" | "create">("skip");
  const [dryResult, setDryResult] = useState<ImportResult | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [finalResult, setFinalResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setStep(1); setHeaders([]); setRawRows([]); setMapping({});
    setConflictStrategy("skip"); setDryResult(null); setFinalResult(null);
  }, []);

  const buildMappedRows = useCallback((): Record<string, unknown>[] => {
    if (!cfg) return [];
    return rawRows.map(r => {
      const out: Record<string, unknown> = {};
      for (const col of cfg.cols) {
        const src = mapping[col.key];
        if (src && r[src] !== undefined && r[src] !== "") out[col.key] = r[src];
      }
      return out;
    });
  }, [cfg, rawRows, mapping]);

  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !cfg) return;
    try {
      const { headers: hs, rows } = await parseFile(file);
      if (rows.length === 0) { toast.error("Файл холист"); return; }
      setHeaders(hs);
      setRawRows(rows);
      const guess: Record<string, string> = {};
      for (const col of cfg.cols) {
        const match = hs.find(h => normalize(h) === normalize(col.key)) ?? hs.find(h => normalize(h) === normalize(col.label));
        if (match) guess[col.key] = match;
      }
      setMapping(guess);
      setStep(2);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Файл хонда нашуд");
    }
  }, [cfg]);

  const runDryRun = useCallback(async (strategy: "skip" | "overwrite" | "create") => {
    if (!cfg) return;
    setIsBusy(true);
    try {
      const result = await runImportCommit(cfg.key, buildMappedRows(), strategy, true);
      setDryResult(result);
      setStep(3);
    } catch (err) {
      toast.error(`Хатои санҷиш: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setIsBusy(false);
    }
  }, [cfg, buildMappedRows]);

  const handleCommit = useCallback(async () => {
    if (!cfg) return;
    setIsBusy(true);
    try {
      const result = await runImportCommit(cfg.key, buildMappedRows(), conflictStrategy, false);
      setFinalResult(result);
      setStep(5);
      toast.success(`${result.success_rows} сабт бомуваффақият ворид шуд`);
    } catch (err) {
      toast.error(`Хатои воридот: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setIsBusy(false);
    }
  }, [cfg, buildMappedRows, conflictStrategy]);

  const handleRollback = useCallback(async () => {
    if (!finalResult?.job_id) return;
    setIsBusy(true);
    try {
      const r = await runImportRollback(finalResult.job_id);
      toast.success(`Бекор шуд: ${r.deleted} сабти нав нест шуд, ${r.restored} сабт барқарор шуд`);
      reset();
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setIsBusy(false);
    }
  }, [finalResult, reset]);

  if (!cfg) {
    return (
      <div className="flex items-center justify-center h-full flex-col gap-3">
        <Upload size={44} style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Аз чап намуди воридотро интихоб кунед</p>
      </div>
    );
  }

  const requiredMissing = cfg.cols.filter(c => c.required && !mapping[c.key]);

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center mb-8">
        {STEP_LABELS.map((label, i) => {
          const n = (i + 1) as Step;
          const done = step > n, cur = step === n;
          return (
            <div key={n} className="flex items-center flex-1">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-none"
                  style={{ background: done ? "hsl(160 84% 39%)" : cur ? cfg.color : "hsl(var(--muted))", color: done || cur ? "#fff" : "hsl(var(--muted-foreground))" }}>
                  {done ? <Check size={11} /> : n}
                </div>
                <span className="text-xs font-medium hidden sm:block" style={{ color: cur ? cfg.color : "hsl(var(--muted-foreground))" }}>{label}</span>
              </div>
              {i < STEP_LABELS.length - 1 && <div className="flex-1 h-px mx-2" style={{ background: step > n ? "hsl(160 84% 39%)" : "hsl(var(--border))" }} />}
            </div>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div key="s1" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <Card>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${cfg.color}18` }}>
                  <cfg.icon size={20} style={{ color: cfg.color }} />
                </div>
                <div>
                  <h3 className="font-semibold text-sm" style={{ color: "hsl(var(--foreground))" }}>{cfg.label}</h3>
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{cfg.desc}</p>
                </div>
              </div>
              <p className="text-xs mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
                Калиди муайянкунӣ (барои дубораҳо): <strong style={{ color: "hsl(var(--foreground))" }}>{cfg.uniqueHint}</strong>
              </p>
              <div className="mb-5 space-y-1">
                {cfg.cols.map(col => (
                  <div key={col.key} className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                    <span className="text-xs font-mono" style={{ color: "hsl(var(--foreground))" }}>{col.key}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{col.label}</span>
                      <Badge on={col.required} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => downloadTemplate(cfg)} className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium"
                  style={{ borderColor: cfg.color, color: cfg.color }}>
                  <Download size={13} />Шаблон зеркашӣ
                </button>
                <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold"
                  style={{ background: cfg.color, color: "#fff" }}>
                  <Upload size={13} />Файл бор кунед (.xlsx/.csv)
                </button>
              </div>
              <input ref={fileInputRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={handleFile} />
            </Card>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div key="s2" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <Card>
              <h3 className="text-sm font-semibold mb-1" style={{ color: "hsl(var(--foreground))" }}>Мутобиқсозии сутунҳо</h3>
              <p className="text-xs mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>
                {rawRows.length} сатр хонда шуд. Ҳар сутуни системаро ба сутуни файли шумо мутобиқ кунед.
              </p>
              <div className="space-y-2 mb-5 max-h-72 overflow-y-auto">
                {cfg.cols.map(col => (
                  <div key={col.key} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-medium" style={{ color: "hsl(var(--foreground))" }}>{col.label}</span>
                      <Badge on={col.required} />
                    </div>
                    <ArrowLeftRight size={12} style={{ color: "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                    <select
                      value={mapping[col.key] ?? ""}
                      onChange={e => setMapping(m => ({ ...m, [col.key]: e.target.value }))}
                      className="flex-1 min-w-0 text-xs rounded-lg border px-2 py-1.5 bg-transparent"
                      style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}
                    >
                      <option value="">— интихоб накунед —</option>
                      {headers.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              {requiredMissing.length > 0 && (
                <div className="flex items-start gap-2 mb-4 px-3 py-2.5 rounded-lg" style={{ background: "hsl(347 89% 61% / 0.1)" }}>
                  <AlertTriangle size={13} style={{ color: "hsl(347 89% 61%)", flexShrink: 0, marginTop: 1 }} />
                  <p className="text-xs" style={{ color: "hsl(347 89% 61%)" }}>
                    Сутунҳои зарурии мутобиқнашуда: {requiredMissing.map(c => c.label).join(", ")}
                  </p>
                </div>
              )}
              <div className="flex gap-2">
                <button onClick={reset} className="px-4 py-2 rounded-lg border text-sm" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бозгашт</button>
                <button onClick={() => runDryRun(conflictStrategy)} disabled={requiredMissing.length > 0 || isBusy}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50" style={{ background: cfg.color, color: "#fff" }}>
                  {isBusy ? <Loader2 size={13} className="animate-spin" /> : <ArrowRight size={13} />}
                  Санҷиши дубораҳо
                </button>
              </div>
            </Card>
          </motion.div>
        )}

        {step === 3 && dryResult && (
          <motion.div key="s3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <Card>
              <h3 className="text-sm font-semibold mb-1" style={{ color: "hsl(var(--foreground))" }}>Дубораҳо ва ҳалли низоъ</h3>
              <p className="text-xs mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷаи санҷиш (бе тағйирот дар бозаи маълумот):</p>
              <div className="grid grid-cols-4 gap-2 mb-4">
                <Stat label="Ҷамъ" value={dryResult.total_rows} color="hsl(var(--foreground))" />
                <Stat label="Нав/навсозӣ" value={dryResult.success_rows} color="hsl(160 84% 39%)" />
                <Stat label="Дубора (skip)" value={dryResult.skipped_rows} color="hsl(38 92% 50%)" />
                <Stat label="Хато" value={dryResult.error_rows} color="hsl(347 89% 61%)" />
              </div>
              <div className="mb-4">
                <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>СТРАТЕГИЯИ ДУБОРАҲО</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([["skip", "Гузарондан"], ["overwrite", "Навсозӣ"], ["create", "Ҳамеша нав"]] as const).map(([key, label]) => (
                    <button key={key} onClick={() => setConflictStrategy(key)}
                      className="px-3 py-2 rounded-lg border text-xs font-medium"
                      style={{
                        background: conflictStrategy === key ? `${cfg.color}15` : "transparent",
                        borderColor: conflictStrategy === key ? cfg.color : "hsl(var(--border))",
                        color: conflictStrategy === key ? cfg.color : "hsl(var(--foreground))",
                      }}>{label}</button>
                  ))}
                </div>
              </div>
              {dryResult.errors.length > 0 && (
                <div className="mb-4 max-h-32 overflow-y-auto rounded-lg border p-2 space-y-1" style={{ borderColor: "hsl(var(--border))" }}>
                  {dryResult.errors.slice(0, 20).map((er, i) => (
                    <p key={i} className="text-xs" style={{ color: "hsl(347 89% 61%)" }}>Сатри {er.row}: {er.message}</p>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <button onClick={() => setStep(2)} className="px-4 py-2 rounded-lg border text-sm" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бозгашт</button>
                <button onClick={() => runDryRun(conflictStrategy)} disabled={isBusy}
                  className="px-4 py-2 rounded-lg border text-sm font-medium" style={{ borderColor: cfg.color, color: cfg.color }}>
                  {isBusy ? <Loader2 size={13} className="animate-spin inline" /> : null} Санҷиши дубора
                </button>
                <button onClick={() => setStep(4)} disabled={dryResult.success_rows === 0}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 ml-auto" style={{ background: cfg.color, color: "#fff" }}>
                  <ArrowRight size={13} />Идома
                </button>
              </div>
            </Card>
          </motion.div>
        )}

        {step === 4 && dryResult && (
          <motion.div key="s4" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <Card>
              <h3 className="text-sm font-semibold mb-1" style={{ color: "hsl(var(--foreground))" }}>Пешнамоиши ниҳоӣ (Dry Run)</h3>
              <p className="text-xs mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>
                Стратегия: <strong>{conflictStrategy}</strong>. Ин амалиёт ба бозаи маълумот ҳанӯз навишта нашудааст.
              </p>
              <div className="grid grid-cols-4 gap-2 mb-5">
                <Stat label="Ҷамъ" value={dryResult.total_rows} color="hsl(var(--foreground))" />
                <Stat label="Иҷро мешавад" value={dryResult.success_rows} color="hsl(160 84% 39%)" />
                <Stat label="Гузаронда" value={dryResult.skipped_rows} color="hsl(38 92% 50%)" />
                <Stat label="Хато" value={dryResult.error_rows} color="hsl(347 89% 61%)" />
              </div>
              <div className="flex gap-2">
                <button onClick={() => setStep(3)} className="px-4 py-2 rounded-lg border text-sm" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бозгашт</button>
                <button onClick={handleCommit} disabled={isBusy || dryResult.success_rows === 0}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 ml-auto" style={{ background: cfg.color, color: "#fff" }}>
                  {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                  {dryResult.success_rows} сабтро ворид кунед
                </button>
              </div>
            </Card>
          </motion.div>
        )}

        {step === 5 && finalResult && (
          <motion.div key="s5" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="border rounded-xl p-10 text-center" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "hsl(160 84% 39% / 0.18)" }}>
                <CheckCircle2 size={28} style={{ color: "hsl(160 84% 39%)" }} />
              </div>
              <p className="font-semibold text-base" style={{ color: "hsl(var(--foreground))" }}>Воридот муваффақона анҷом ёфт!</p>
              <p className="text-sm mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                {finalResult.success_rows} сабт ба система ворид шуд ({finalResult.inserted_count} нав, {finalResult.updated_count} навсозӣшуда)
              </p>
              {finalResult.error_rows > 0 && <p className="text-sm mt-1" style={{ color: "hsl(347 89% 61%)" }}>{finalResult.error_rows} сабт бо хато нодида гирифта шуд</p>}
              <div className="flex gap-2 justify-center mt-5">
                <button onClick={reset} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                  <RotateCcw size={13} />Боз воридот
                </button>
                <button onClick={handleRollback} disabled={isBusy} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm disabled:opacity-50" style={{ borderColor: "hsl(347 89% 61%)", color: "hsl(347 89% 61%)" }}>
                  {isBusy ? <Loader2 size={13} className="animate-spin" /> : <X size={13} />}
                  Бекор кардани воридот
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="border rounded-xl p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>{children}</div>;
}
function Badge({ on }: { on: boolean }) {
  return (
    <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: on ? "hsl(347 89% 61% / 0.15)" : "hsl(var(--muted))", color: on ? "hsl(347 89% 61%)" : "hsl(var(--muted-foreground))", fontSize: 10 }}>
      {on ? "зарурӣ" : "ихтиёрӣ"}
    </span>
  );
}
function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-lg p-2 text-center" style={{ background: "hsl(var(--muted))" }}>
      <p className="text-lg font-bold font-mono" style={{ color }}>{value}</p>
      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{label}</p>
    </div>
  );
}
