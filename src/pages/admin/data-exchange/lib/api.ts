import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(table: string) { return (supabase as any).from(table); }

export async function fetchRowCount(table: string): Promise<number> {
  const { count, error } = await fromTable(table).select("*", { count: "exact", head: true });
  if (error) return 0;
  return count ?? 0;
}

export async function fetchPreview(table: string, cols: string[] | null, limit = 8): Promise<Record<string, unknown>[]> {
  const selectExpr = cols && cols.length > 0 ? cols.join(",") : "*";
  const { data, error } = await fromTable(table).select(selectExpr).limit(limit);
  if (error) throw error;
  return (data ?? []) as Record<string, unknown>[];
}

export async function fetchLastUpdated(table: string, dateCol?: string): Promise<string | null> {
  const col = dateCol ?? "updated_at";
  const { data, error } = await fromTable(table).select(col).order(col, { ascending: false }).limit(1);
  if (error || !data || data.length === 0) {
    if (!dateCol) {
      const { data: d2, error: e2 } = await fromTable(table).select("created_at").order("created_at", { ascending: false }).limit(1);
      if (!e2 && d2 && d2.length > 0) return (d2[0] as Record<string, unknown>).created_at as string;
    }
    return null;
  }
  return (data[0] as Record<string, unknown>)[col] as string;
}

export interface FetchRowsOpts {
  cols?: string[];
  dateCol?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
}
export async function fetchRows(table: string, opts: FetchRowsOpts = {}): Promise<Record<string, unknown>[]> {
  const selectExpr = opts.cols && opts.cols.length > 0 ? opts.cols.join(",") : "*";
  let q = fromTable(table).select(selectExpr);
  if (opts.dateCol && opts.dateFrom) q = q.gte(opts.dateCol, opts.dateFrom);
  if (opts.dateCol && opts.dateTo)   q = q.lte(opts.dateCol, opts.dateTo);
  q = q.limit(opts.limit ?? 50000);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Record<string, unknown>[];
}

// ── Import RPCs ──────────────────────────────────────────────────────────
export interface ImportResult {
  job_id: string | null;
  dry_run: boolean;
  total_rows: number;
  success_rows: number;
  skipped_rows: number;
  error_rows: number;
  errors: { row: number; message: string }[];
  inserted_count: number;
  updated_count: number;
}

export async function runImportCommit(
  datasetKey: string,
  rows: Record<string, unknown>[],
  conflictStrategy: "skip" | "overwrite" | "create",
  dryRun: boolean,
): Promise<ImportResult> {
  const { data, error } = await supabase.rpc("data_import_commit" as never, {
    p_dataset_key: datasetKey,
    p_rows: rows as never,
    p_conflict_strategy: conflictStrategy,
    p_dry_run: dryRun,
  } as never);
  if (error) throw error;
  return data as unknown as ImportResult;
}

export async function runImportRollback(jobId: string): Promise<{ deleted: number; restored: number }> {
  const { data, error } = await supabase.rpc("data_import_rollback" as never, { p_job_id: jobId } as never);
  if (error) throw error;
  return data as unknown as { deleted: number; restored: number };
}

// ── Job history ──────────────────────────────────────────────────────────
export interface ExportJobRow {
  id: string;
  dataset_keys: string[];
  mode: string;
  format: string;
  filters: Record<string, unknown>;
  row_count: number;
  size_bytes: number;
  status: string;
  storage_path: string | null;
  created_at: string;
  download_count: number;
}
export interface ImportJobRow {
  id: string;
  dataset_key: string;
  conflict_strategy: string;
  total_rows: number;
  success_rows: number;
  skipped_rows: number;
  error_rows: number;
  status: string;
  errors: { row: number; message: string }[];
  created_at: string;
  committed_at: string | null;
  rolled_back_at: string | null;
}

export async function recordExportJob(job: {
  dataset_keys: string[]; mode: string; format: string;
  filters?: Record<string, unknown>; row_count: number; size_bytes: number;
}): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  await fromTable("data_export_jobs").insert({
    dataset_keys: job.dataset_keys, mode: job.mode, format: job.format,
    filters: job.filters ?? {}, row_count: job.row_count, size_bytes: job.size_bytes,
    status: "completed", requested_by: user?.id ?? null, completed_at: new Date().toISOString(),
  });
}

export async function listExportJobs(limit = 50): Promise<ExportJobRow[]> {
  const { data, error } = await fromTable("data_export_jobs")
    .select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as ExportJobRow[];
}

export async function listImportJobs(limit = 50): Promise<ImportJobRow[]> {
  const { data, error } = await fromTable("data_import_jobs")
    .select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as ImportJobRow[];
}

export async function bumpDownloadCount(jobId: string, current: number): Promise<void> {
  await fromTable("data_export_jobs").update({ download_count: current + 1 }).eq("id", jobId);
}

// ── Schedules ────────────────────────────────────────────────────────────
export interface ScheduleRow {
  id: string;
  dataset_keys: string[];
  format: string;
  frequency: "daily" | "weekly" | "monthly";
  next_run_at: string;
  last_run_at: string | null;
  is_active: boolean;
  created_at: string;
}

export async function listSchedules(): Promise<ScheduleRow[]> {
  const { data, error } = await fromTable("data_export_schedules").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ScheduleRow[];
}

function nextRunFor(frequency: "daily" | "weekly" | "monthly"): string {
  const d = new Date();
  if (frequency === "daily")   d.setDate(d.getDate() + 1);
  if (frequency === "weekly")  d.setDate(d.getDate() + 7);
  if (frequency === "monthly") d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

export async function createSchedule(datasetKeys: string[], format: string, frequency: "daily" | "weekly" | "monthly"): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await fromTable("data_export_schedules").insert({
    dataset_keys: datasetKeys, format, frequency,
    next_run_at: nextRunFor(frequency), is_active: true, created_by: user?.id ?? null,
  });
  if (error) throw error;
}

export async function toggleSchedule(id: string, isActive: boolean): Promise<void> {
  await fromTable("data_export_schedules").update({ is_active: isActive }).eq("id", id);
}

export async function deleteSchedule(id: string): Promise<void> {
  await fromTable("data_export_schedules").delete().eq("id", id);
}

// ── Audit trail (scoped to this feature; see note in auditLog.ts) ──────
// src/lib/auditLog.ts inserts columns (resource_type, details, user_id) that
// don't exist on the real public.audit_logs table (actor_id, actor_email,
// action, entity_type, entity_id, old_values, new_values) — it silently
// no-ops on every call. This feature needs a working audit trail, so it logs
// directly against the real schema instead of reusing that helper.
export async function logExchangeAudit(action: string, entityId: string | null, details: Record<string, unknown>): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    await fromTable("audit_logs").insert({
      actor_id: user?.id ?? null,
      actor_email: user?.email ?? null,
      action,
      entity_type: "data_exchange",
      entity_id: entityId,
      new_values: details,
    });
  } catch {
    // resilient — audit failures must not block export/import actions
  }
}
