import { useMemo, useState, useCallback } from "react";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, verticalListSortingStrategy, useSortable, arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Search, Check, X, Pin, Lock, GripVertical, RotateCcw, Sparkles,
  EyeOff, Plus, Save, Trash2, ChevronDown, ChevronRight,
} from "lucide-react";
import type { ColDef } from "../registry/types";
import { groupColumns, sortGroupKeys } from "../lib/columnGrouping";
import { listPresets, savePreset, deletePreset } from "../lib/columnPresets";
import { makeCalculatedColumn, extractPlaceholders, type CalculatedColumn } from "../lib/calculatedColumns";

export interface ColumnSelectorState {
  order: string[];             // selected column keys, in export order (includes calc column keys)
  pinned: string[];
  calculated: CalculatedColumn[];
}

function estimateFileSize(rowCount: number, colCount: number): number {
  return rowCount * colCount * 18; // bytes, rough — mirrors the export estimator elsewhere
}
function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

/** Simple heuristic "AI recommendation": keep human-meaningful columns, drop
 *  raw foreign-key ids / audit timestamps unless nothing else is left. */
function recommendColumns(cols: ColDef[]): string[] {
  const core = cols.filter(c => {
    const k = c.key.toLowerCase();
    if (k === "id") return false;
    if (k.endsWith("_id") && k !== cols[0]?.key) return false;
    if (["deleted_at", "updated_at"].includes(k)) return false;
    return true;
  });
  return (core.length >= 3 ? core : cols).map(c => c.key);
}

export function ColumnSelector({
  dataset, allCols, sampleRows, value, onChange,
}: {
  dataset: { key: string; color: string };
  allCols: ColDef[];
  sampleRows: Record<string, unknown>[];
  value: ColumnSelectorState;
  onChange: (next: ColumnSelectorState) => void;
}) {
  const [search, setSearch] = useState("");
  const [hideEmpty, setHideEmpty] = useState(false);
  const [showCalcForm, setShowCalcForm] = useState(false);
  const [calcName, setCalcName] = useState("");
  const [calcTemplate, setCalcTemplate] = useState("");
  const [presetName, setPresetName] = useState("");
  const [showPresets, setShowPresets] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const requiredKey = allCols[0]?.key; // natural/primary column stays locked-in
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const emptyKeys = useMemo(() => {
    if (sampleRows.length === 0) return new Set<string>();
    const empty = new Set<string>();
    for (const c of allCols) {
      const allBlank = sampleRows.every(r => r[c.key] === null || r[c.key] === undefined || r[c.key] === "");
      if (allBlank) empty.add(c.key);
    }
    return empty;
  }, [allCols, sampleRows]);

  const visibleCols = useMemo(() => {
    let cols = allCols;
    if (hideEmpty) cols = cols.filter(c => !emptyKeys.has(c.key));
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      cols = cols.filter(c => c.key.toLowerCase().includes(q) || c.label.toLowerCase().includes(q));
    }
    return cols;
  }, [allCols, hideEmpty, emptyKeys, search]);

  const grouped = useMemo(() => sortGroupKeys([...groupColumns(visibleCols).keys()]).map(g => ({
    group: g, cols: groupColumns(visibleCols).get(g)!,
  })), [visibleCols]);

  const selectedSet = new Set(value.order);
  const allColKeys = allCols.map(c => c.key);
  const selectedCount = value.order.length;
  const excludedActual = allColKeys.filter(k => !selectedSet.has(k)).length;

  const toggleCol = useCallback((key: string) => {
    if (key === requiredKey) return; // locked
    const next = selectedSet.has(key) ? value.order.filter(k => k !== key) : [...value.order, key];
    onChange({ ...value, order: next });
  }, [value, onChange, requiredKey, selectedSet]);

  const selectAll = useCallback(() => {
    onChange({ ...value, order: [...new Set([...value.order, ...allColKeys])] });
  }, [value, onChange, allColKeys]);

  const unselectAll = useCallback(() => {
    onChange({ ...value, order: requiredKey ? [requiredKey] : [] });
  }, [value, onChange, requiredKey]);

  const reset = useCallback(() => {
    onChange({ order: allColKeys, pinned: [], calculated: [] });
  }, [onChange, allColKeys]);

  const togglePin = useCallback((key: string) => {
    const next = value.pinned.includes(key) ? value.pinned.filter(k => k !== key) : [...value.pinned, key];
    onChange({ ...value, pinned: next });
  }, [value, onChange]);

  const handleAiRecommend = useCallback(() => {
    onChange({ ...value, order: recommendColumns(allCols) });
  }, [value, onChange, allCols]);

  const handleDragEnd = useCallback((e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = value.order.indexOf(String(active.id));
    const newIndex = value.order.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;
    onChange({ ...value, order: arrayMove(value.order, oldIndex, newIndex) });
  }, [value, onChange]);

  const addCalcColumn = useCallback(() => {
    if (!calcName.trim() || !calcTemplate.trim()) return;
    const col = makeCalculatedColumn(calcName.trim(), calcTemplate.trim());
    onChange({ ...value, calculated: [...value.calculated, col], order: [...value.order, col.key] });
    setCalcName(""); setCalcTemplate(""); setShowCalcForm(false);
  }, [calcName, calcTemplate, value, onChange]);

  const removeCalcColumn = useCallback((key: string) => {
    onChange({ ...value, calculated: value.calculated.filter(c => c.key !== key), order: value.order.filter(k => k !== key) });
  }, [value, onChange]);

  const presets = listPresets(dataset.key);
  const colLabel = (key: string): string => {
    const found = allCols.find(c => c.key === key);
    if (found) return found.label;
    const calc = value.calculated.find(c => c.key === key);
    return calc ? `${calc.label} (ҳисобшаванда)` : key;
  };

  const baseSize = estimateFileSize(sampleRows.length || 1, allColKeys.length);
  const currentSize = estimateFileSize(sampleRows.length || 1, value.order.length);
  const sizeDelta = currentSize - baseSize;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯи сутун..."
            className="w-full text-xs rounded-lg border pl-8 pr-3 py-2 bg-transparent"
            style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
        </div>
        <ToolbarBtn onClick={selectAll} icon={Check} label="Ҳама" />
        <ToolbarBtn onClick={unselectAll} icon={X} label="Ҳеҷ" />
        <ToolbarBtn onClick={() => setHideEmpty(v => !v)} icon={EyeOff} label="Холиро пинҳон" active={hideEmpty} />
        <ToolbarBtn onClick={handleAiRecommend} icon={Sparkles} label="AI тавсия" />
        <ToolbarBtn onClick={reset} icon={RotateCcw} label="Reset" />
        <div className="relative">
          <ToolbarBtn onClick={() => setShowPresets(v => !v)} icon={Save} label="Presets" />
          {showPresets && (
            <div className="absolute right-0 top-full mt-1 z-20 w-64 rounded-xl border p-3 space-y-2" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="flex gap-1.5">
                <input value={presetName} onChange={e => setPresetName(e.target.value)} placeholder="Номи preset"
                  className="flex-1 text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                <button onClick={() => { if (presetName.trim()) { savePreset(dataset.key, presetName.trim(), value.order); setPresetName(""); } }}
                  className="px-2 py-1.5 rounded-lg text-xs font-semibold" style={{ background: dataset.color, color: "#fff" }}>Захира</button>
              </div>
              {presets.length === 0
                ? <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Preset нест</p>
                : presets.map(p => (
                  <div key={p.name} className="flex items-center gap-1.5 text-xs">
                    <button onClick={() => onChange({ ...value, order: p.columnKeys })} className="flex-1 text-left truncate" style={{ color: "hsl(var(--foreground))" }}>{p.name}</button>
                    <span style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{p.columnKeys.length}</span>
                    <button onClick={() => deletePreset(dataset.key, p.name)}><Trash2 size={11} style={{ color: "hsl(347 89% 61%)" }} /></button>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Live stats */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl px-3 py-2" style={{ background: "hsl(var(--muted))" }}>
        <Stat label="Интихобшуда" value={String(selectedCount)} color="hsl(160 84% 39%)" />
        <Stat label="Хориҷшуда" value={String(excludedActual)} color="hsl(347 89% 61%)" />
        <Stat label="Ҳаҷм" value={`${fmtSize(currentSize)} (${sizeDelta >= 0 ? "+" : ""}${fmtSize(Math.abs(sizeDelta))})`} color={dataset.color} />
        <Stat label="Вақти тахминии сохтан" value={sampleRows.length > 5000 ? "~5-15 сония" : "~1-2 сония"} color="hsl(var(--foreground))" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* All columns, grouped */}
        <div className="rounded-xl border max-h-96 overflow-y-auto" style={{ borderColor: "hsl(var(--border))" }}>
          {grouped.map(({ group, cols }) => {
            const collapsed = collapsedGroups.has(group);
            return (
              <div key={group}>
                <button onClick={() => setCollapsedGroups(s => { const n = new Set(s); n.has(group) ? n.delete(group) : n.add(group); return n; })}
                  className="w-full flex items-center gap-1.5 px-3 py-2 text-xs font-semibold sticky top-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                  {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                  {group} <span style={{ fontSize: 10 }}>({cols.length})</span>
                </button>
                {!collapsed && cols.map(col => {
                  const on = selectedSet.has(col.key);
                  const required = col.key === requiredKey;
                  const pinned = value.pinned.includes(col.key);
                  const empty = emptyKeys.has(col.key);
                  return (
                    <div key={col.key} onClick={() => !required && toggleCol(col.key)}
                      className="flex items-center gap-2 px-3 py-1.5 cursor-pointer" style={{ opacity: required ? 0.9 : 1 }}>
                      <div className="w-4 h-4 rounded border flex items-center justify-center flex-none"
                        style={{ background: on ? dataset.color : "transparent", borderColor: on ? dataset.color : "hsl(var(--border))" }}>
                        {on && <Check size={9} color="#fff" />}
                      </div>
                      <span className="text-xs flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{col.label}</span>
                      {empty && <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 9 }}>холӣ</span>}
                      {required && <Lock size={10} style={{ color: "hsl(var(--muted-foreground))" }} />}
                      {!required && (
                        <button onClick={e => { e.stopPropagation(); togglePin(col.key); }}>
                          <Pin size={11} style={{ color: pinned ? dataset.color : "hsl(var(--muted-foreground))" }} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Selected, sortable */}
        <div className="rounded-xl border p-2 max-h-96 overflow-y-auto" style={{ borderColor: "hsl(var(--border))" }}>
          <p className="text-xs font-semibold px-1 py-1 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
            ИНТИХОБШУДА (кашед барои тартиб)
          </p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={value.order} strategy={verticalListSortingStrategy}>
              {value.order.map(key => (
                <SortableRow key={key} id={key} label={colLabel(key)}
                  locked={key === requiredKey} pinned={value.pinned.includes(key)}
                  calculated={key.startsWith("calc_")}
                  color={dataset.color}
                  onRemove={() => key.startsWith("calc_") ? removeCalcColumn(key) : toggleCol(key)} />
              ))}
            </SortableContext>
          </DndContext>
          {value.order.length === 0 && <p className="text-xs text-center py-6" style={{ color: "hsl(var(--muted-foreground))" }}>Сутун интихоб нашудааст</p>}

          {/* Calculated column */}
          <div className="mt-2 px-1">
            {!showCalcForm ? (
              <button onClick={() => setShowCalcForm(true)} className="flex items-center gap-1.5 text-xs font-medium py-1.5" style={{ color: dataset.color }}>
                <Plus size={12} />Сутуни ҳисобшаванда
              </button>
            ) : (
              <div className="space-y-1.5 py-1.5">
                <input value={calcName} onChange={e => setCalcName(e.target.value)} placeholder="Номи сутун"
                  className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                <input value={calcTemplate} onChange={e => setCalcTemplate(e.target.value)} placeholder="Масалан: {student_id_number} — {status}"
                  className="w-full text-xs rounded-lg border px-2 py-1.5 bg-transparent font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                {calcTemplate && (
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Майдонҳо: {extractPlaceholders(calcTemplate).join(", ") || "нест"}
                  </p>
                )}
                <div className="flex gap-1.5">
                  <button onClick={addCalcColumn} className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={{ background: dataset.color, color: "#fff" }}>Илова</button>
                  <button onClick={() => setShowCalcForm(false)} className="px-3 py-1.5 rounded-lg border text-xs" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SortableRow({ id, label, locked, pinned, calculated, color, onRemove }: {
  id: string; label: string; locked: boolean; pinned: boolean; calculated: boolean; color: string; onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1, background: "hsl(var(--muted))" };
  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg mb-1">
      <button {...attributes} {...listeners} className="cursor-grab touch-none"><GripVertical size={12} style={{ color: "hsl(var(--muted-foreground))" }} /></button>
      {pinned && <Pin size={10} style={{ color, flexShrink: 0 }} />}
      <span className="text-xs flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
      {calculated && <span className="text-xs px-1 rounded" style={{ background: `${color}18`, color, fontSize: 9 }}>fx</span>}
      {locked ? <Lock size={11} style={{ color: "hsl(var(--muted-foreground))" }} /> : (
        <button onClick={onRemove}><X size={11} style={{ color: "hsl(var(--muted-foreground))" }} /></button>
      )}
    </div>
  );
}

function ToolbarBtn({ onClick, icon: Icon, label, active }: { onClick: () => void; icon: React.ElementType; label: string; active?: boolean }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium"
      style={{
        borderColor: active ? "hsl(var(--primary))" : "hsl(var(--border))",
        background: active ? "hsl(var(--primary) / 0.1)" : "transparent",
        color: active ? "hsl(var(--primary))" : "hsl(var(--foreground))",
      }}>
      <Icon size={12} />{label}
    </button>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{label}:</span>
      <span className="text-xs font-semibold font-mono" style={{ color }}>{value}</span>
    </div>
  );
}
