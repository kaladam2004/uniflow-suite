import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { format as fmtDate } from "date-fns";
import { Plus, Trash2, Loader2, Clock, Check } from "lucide-react";
import { EXPORT_DATASETS } from "../registry/exportDatasets";
import { listSchedules, createSchedule, toggleSchedule, deleteSchedule, type ScheduleRow } from "../lib/api";

const FREQ_LABELS = { daily: "Ҳар рӯз", weekly: "Ҳар ҳафта", monthly: "Ҳар моҳ" } as const;

export function ScheduleManager({ preselectedKeys }: { preselectedKeys?: string[] }) {
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formKeys, setFormKeys] = useState<Set<string>>(new Set(preselectedKeys ?? []));
  const [formFormat, setFormFormat] = useState("xlsx");
  const [formFreq, setFormFreq] = useState<"daily" | "weekly" | "monthly">("daily");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setSchedules(await listSchedules()); }
    catch (err) { toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (preselectedKeys && preselectedKeys.length > 0) { setFormKeys(new Set(preselectedKeys)); setShowForm(true); } }, [preselectedKeys]);

  const handleCreate = useCallback(async () => {
    if (formKeys.size === 0) { toast.error("Ҳадди ақал як маҷмӯаро интихоб кунед"); return; }
    setSaving(true);
    try {
      await createSchedule([...formKeys], formFormat, formFreq);
      toast.success("Ҷадвал сохта шуд");
      setShowForm(false);
      setFormKeys(new Set());
      refresh();
    } catch (err) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`);
    } finally {
      setSaving(false);
    }
  }, [formKeys, formFormat, formFreq, refresh]);

  const handleToggle = useCallback(async (s: ScheduleRow) => {
    setBusyId(s.id);
    try { await toggleSchedule(s.id, !s.is_active); refresh(); }
    finally { setBusyId(null); }
  }, [refresh]);

  const handleDelete = useCallback(async (s: ScheduleRow) => {
    setBusyId(s.id);
    try { await deleteSchedule(s.id); refresh(); toast.success("Ҷадвал нест шуд"); }
    finally { setBusyId(null); }
  }, [refresh]);

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>Содироти ҷадвалбандишуда</h2>
          <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Файлҳо худкор сохта ва дар Таърих захира мешаванд</p>
        </div>
        <button onClick={() => setShowForm(v => !v)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
          <Plus size={14} />Ҷадвали нав
        </button>
      </div>

      {showForm && (
        <div className="mb-5 border rounded-xl p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
          <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>МАҶМӮАҲО</p>
          <div className="flex flex-wrap gap-1.5 mb-4 max-h-32 overflow-y-auto">
            {EXPORT_DATASETS.map(ds => {
              const on = formKeys.has(ds.key);
              return (
                <button key={ds.key} onClick={() => setFormKeys(s => { const n = new Set(s); n.has(ds.key) ? n.delete(ds.key) : n.add(ds.key); return n; })}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded-full border"
                  style={{ background: on ? `${ds.color}18` : "transparent", borderColor: on ? ds.color : "hsl(var(--border))", color: on ? ds.color : "hsl(var(--foreground))" }}>
                  {on && <Check size={9} />}{ds.label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <p className="text-xs font-semibold mb-1 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>ФОРМАТ</p>
              <select value={formFormat} onChange={e => setFormFormat(e.target.value)} className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                <option value="xlsx">Excel</option><option value="csv">CSV</option><option value="json">JSON</option>
              </select>
            </div>
            <div>
              <p className="text-xs font-semibold mb-1 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>ДАВРА</p>
              <select value={formFreq} onChange={e => setFormFreq(e.target.value as typeof formFreq)} className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                <option value="daily">Ҳар рӯз</option><option value="weekly">Ҳар ҳафта</option><option value="monthly">Ҳар моҳ</option>
              </select>
            </div>
          </div>
          <button onClick={handleCreate} disabled={saving} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Clock size={13} />}Сохтани ҷадвал
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 size={20} className="animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : schedules.length === 0 ? (
        <p className="text-sm text-center py-10" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз ягон ҷадвал сохта нашудааст</p>
      ) : (
        <div className="space-y-2">
          {schedules.map(s => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3 rounded-xl border" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <Clock size={16} style={{ color: s.is_active ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))", flexShrink: 0 }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>
                  {s.dataset_keys.length} маҷмӯа · {s.format.toUpperCase()} · {FREQ_LABELS[s.frequency]}
                </p>
                <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Иҷрои навбатӣ: {fmtDate(new Date(s.next_run_at), "dd.MM.yyyy HH:mm")}
                  {s.last_run_at && ` · Охирин: ${fmtDate(new Date(s.last_run_at), "dd.MM.yyyy HH:mm")}`}
                </p>
              </div>
              <button onClick={() => handleToggle(s)} disabled={busyId === s.id}
                className="text-xs px-2.5 py-1.5 rounded-lg border font-medium disabled:opacity-50"
                style={{ borderColor: s.is_active ? "hsl(160 84% 39%)" : "hsl(var(--border))", color: s.is_active ? "hsl(160 84% 39%)" : "hsl(var(--muted-foreground))" }}>
                {s.is_active ? "Фаъол" : "Хомӯш"}
              </button>
              <button onClick={() => handleDelete(s)} disabled={busyId === s.id} className="p-1.5 rounded-lg" style={{ color: "hsl(347 89% 61%)" }}>
                {busyId === s.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
