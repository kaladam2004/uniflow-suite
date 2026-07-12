import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(table: string) { return (supabase as any).from(table); }

// ── generic system_settings access ──────────────────────────────────────
export interface SettingRow {
  key: string;
  value: unknown;
  description: string | null;
  updated_at: string | null;
}
export async function fetchSettings(keys: string[]): Promise<Record<string, SettingRow>> {
  const { data, error } = await fromTable("system_settings").select("key, value, description, updated_at").in("key", keys);
  if (error) throw error;
  const out: Record<string, SettingRow> = {};
  for (const row of (data ?? []) as SettingRow[]) out[row.key] = row;
  return out;
}
export async function upsertSetting(key: string, value: unknown, description?: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await fromTable("system_settings").upsert({
    key, value, description, updated_by: user?.id ?? null, updated_at: new Date().toISOString(),
  }, { onConflict: "key" });
  if (error) throw error;
}

// ── audit trail (scoped to this feature, entity_type='system_settings') ─
export async function logSettingsAudit(action: string, settingKey: string | null, details: Record<string, unknown>): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    await fromTable("audit_logs").insert({
      actor_id: user?.id ?? null, actor_email: user?.email ?? null,
      action, entity_type: "system_settings", entity_id: settingKey, new_values: details,
    });
  } catch { /* resilient — never block a settings save */ }
}
export async function fetchSettingsAuditLog(limit = 60) {
  const { data, error } = await fromTable("audit_logs").select("*").eq("entity_type", "system_settings").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data ?? [];
}

// ── academic snapshot (read-only — real CRUD lives elsewhere) ──────────
export interface AcademicSnapshot {
  currentYear: { id: string; name: string; start_date: string; end_date: string } | null;
  currentSemester: { id: string; type: string; start_date: string; end_date: string } | null;
  activeRatingPeriods: number;
}
export async function fetchAcademicSnapshot(): Promise<AcademicSnapshot> {
  const [{ data: year }, { data: semester }, { count }] = await Promise.all([
    fromTable("academic_years").select("id, name, start_date, end_date").eq("is_current", true).maybeSingle(),
    fromTable("semesters").select("id, type, start_date, end_date").eq("is_current", true).maybeSingle(),
    fromTable("rating_periods").select("*", { count: "exact", head: true }).eq("status", "active"),
  ]);
  return { currentYear: year ?? null, currentSemester: semester ?? null, activeRatingPeriods: count ?? 0 };
}

// ── finance snapshot (read-only) ────────────────────────────────────────
export interface FinanceSnapshot {
  contractCount: number;
  totalBalance: number;
  totalPaid: number;
}
export async function fetchFinanceSnapshot(): Promise<FinanceSnapshot> {
  const { data, error } = await fromTable("student_contracts").select("balance_amount, paid_amount").limit(20000);
  if (error) throw error;
  const rows = (data ?? []) as { balance_amount: number; paid_amount: number }[];
  return {
    contractCount: rows.length,
    totalBalance: rows.reduce((s, r) => s + Number(r.balance_amount ?? 0), 0),
    totalPaid: rows.reduce((s, r) => s + Number(r.paid_amount ?? 0), 0),
  };
}

// ── security snapshot (read-only) ───────────────────────────────────────
export interface SecuritySnapshot {
  recentEvents: number;
  failedLogins24h: number;
}
export async function fetchSecuritySnapshot(): Promise<SecuritySnapshot> {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [{ count: events }, { count: failed }] = await Promise.all([
    fromTable("security_events").select("*", { count: "exact", head: true }).eq("resolved", false),
    fromTable("login_history").select("*", { count: "exact", head: true }).eq("status", "failed").gte("created_at", dayAgo),
  ]);
  return { recentEvents: events ?? 0, failedLogins24h: failed ?? 0 };
}

// ── system health ────────────────────────────────────────────────────────
export interface HealthStats {
  db_size_bytes: number;
  db_size_pretty: string;
  table_counts: Record<string, number>;
  checked_at: string;
}
export async function fetchSystemHealth(): Promise<HealthStats> {
  const { data, error } = await supabase.rpc("get_system_health_stats" as never);
  if (error) throw error;
  return data as unknown as HealthStats;
}

export interface BucketStat { bucket: string; fileCount: number }
const STORAGE_BUCKETS = ["book-files", "check-uploads", "data-exchange", "homework-files", "quiz-pdfs"];
export async function fetchStorageStats(): Promise<BucketStat[]> {
  const results = await Promise.all(STORAGE_BUCKETS.map(async bucket => {
    try {
      const { data, error } = await supabase.storage.from(bucket).list(undefined, { limit: 1000 });
      if (error) return { bucket, fileCount: 0 };
      return { bucket, fileCount: (data ?? []).length };
    } catch {
      return { bucket, fileCount: 0 };
    }
  }));
  return results;
}

// ── roles / permissions summary (read-only) ─────────────────────────────
export async function fetchRolePermissionsSummary(): Promise<{ role: string; grantedCount: number }[]> {
  const { data, error } = await fromTable("role_permissions").select("role, granted").eq("granted", true);
  if (error) throw error;
  const rows = (data ?? []) as { role: string }[];
  const byRole: Record<string, number> = {};
  for (const r of rows) byRole[r.role] = (byRole[r.role] ?? 0) + 1;
  return Object.entries(byRole).map(([role, grantedCount]) => ({ role, grantedCount }));
}
