/**
 * Column-selection presets, saved per dataset key. Stored in localStorage —
 * scoped to the admin's browser/device, no backend round-trip needed for
 * what is inherently a personal "my usual column set" convenience feature.
 */
export interface ColumnPreset {
  name: string;
  columnKeys: string[]; // in export order
  createdAt: string;
}

const STORAGE_KEY = "smartums.dex.columnPresets";

type PresetStore = Record<string, ColumnPreset[]>;

function readStore(): PresetStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PresetStore) : {};
  } catch {
    return {};
  }
}
function writeStore(store: PresetStore): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch { /* storage unavailable */ }
}

export function listPresets(datasetKey: string): ColumnPreset[] {
  return readStore()[datasetKey] ?? [];
}

export function savePreset(datasetKey: string, name: string, columnKeys: string[]): void {
  const store = readStore();
  const existing = store[datasetKey] ?? [];
  const next = existing.filter(p => p.name !== name);
  next.push({ name, columnKeys, createdAt: new Date().toISOString() });
  store[datasetKey] = next;
  writeStore(store);
}

export function deletePreset(datasetKey: string, name: string): void {
  const store = readStore();
  store[datasetKey] = (store[datasetKey] ?? []).filter(p => p.name !== name);
  writeStore(store);
}
