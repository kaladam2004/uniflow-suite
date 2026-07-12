import type { LucideIcon } from "lucide-react";

export type ExportFmt = "xlsx" | "csv" | "pdf" | "json" | "xml" | "sql" | "sqlite";

export type DomainKey =
  | "academic" | "people" | "grading" | "finance" | "dormitory" | "library"
  | "hr" | "curriculum" | "identity" | "ai" | "comms" | "system" | "security" | "assets";

export type ExportMode =
  | "full" | "filtered" | "incremental" | "differential"
  | "backup" | "archive" | "scheduled" | "multi" | "zip";

export interface ColDef {
  key:   string;
  label: string;
  type?: "text" | "number" | "date" | "boolean";
  /** Logical grouping shown in the Column Selector (e.g. "Асосӣ", "Тамос", "Санаҳо"). */
  group?: string;
}

export interface DomainConfig {
  key:   DomainKey;
  label: string;
  icon:  LucideIcon;
  color: string;
}

/** A single exportable dataset. `cols` omitted => columns are auto-discovered
 *  from a live preview row at export time (long-tail / system tables). */
export interface DatasetConfig {
  key:             string;
  table:           string;
  domain:          DomainKey;
  label:           string;
  desc:            string;
  icon:            LucideIcon;
  color:           string;
  cols?:           ColDef[];
  dateCol?:        string;
  formats:         ExportFmt[];
  dependencies?:   string[];
  permissionScope?: string;
}

export interface ImportColCfg {
  key:      string;
  label:    string;
  required: boolean;
  hint?:    string;
}

/** A curated, backend-whitelisted importable entity. `key` MUST match a
 *  `dataset_key` row in public.data_import_dataset_meta (see migration
 *  20260708000002_data_exchange_infra.sql) — the RPC is the source of truth
 *  for what actually gets written; this is the matching frontend UI config. */
export interface ImportDatasetConfig {
  key:        string;
  label:      string;
  desc:       string;
  icon:       LucideIcon;
  color:      string;
  domain:     DomainKey;
  cols:       ImportColCfg[];
  uniqueHint: string;
  example:    Record<string, string>[];
}
