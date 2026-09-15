import { supabase } from "@/integrations/supabase/client";

// ai_logs/ai_config/ai_role_access/... aren't in the generated types.ts yet
// (same situation the Data Exchange Center already worked around).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(table: string) { return (supabase as any).from(table); }

export interface AiLogRow {
  id: string;
  user_id: string | null;
  actor_email: string | null;
  operation: string;
  entity_type: string | null;
  entity_id: string | null;
  model: string | null;
  tokens_used: number | null;
  duration_ms: number | null;
  status: "success" | "failed" | "timeout";
  error_msg: string | null;
  created_at: string;
}

export interface AiLogsSummary {
  total: number;
  success: number;
  failed: number;
  totalTokens: number;
  avgDurationMs: number;
  byOperation: Record<string, { count: number; failed: number; tokens: number; avgMs: number }>;
}

function startOfToday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function fetchAiLogsSince(sinceISO: string, limit = 5000): Promise<AiLogRow[]> {
  const { data, error } = await fromTable("ai_logs").select("*").gte("created_at", sinceISO).order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as AiLogRow[];
}

export async function fetchRecentAiLogs(limit = 100): Promise<AiLogRow[]> {
  const { data, error } = await fromTable("ai_logs").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as AiLogRow[];
}

export function summarize(rows: AiLogRow[]): AiLogsSummary {
  const byOperation: AiLogsSummary["byOperation"] = {};
  let totalTokens = 0, totalMs = 0, msCount = 0, failed = 0;
  for (const r of rows) {
    totalTokens += r.tokens_used ?? 0;
    if (r.duration_ms != null) { totalMs += r.duration_ms; msCount++; }
    if (r.status === "failed") failed++;
    const op = byOperation[r.operation] ?? { count: 0, failed: 0, tokens: 0, avgMs: 0 };
    op.count++;
    if (r.status === "failed") op.failed++;
    op.tokens += r.tokens_used ?? 0;
    byOperation[r.operation] = op;
  }
  for (const op of Object.keys(byOperation)) {
    const opRows = rows.filter(r => r.operation === op && r.duration_ms != null);
    byOperation[op].avgMs = opRows.length ? Math.round(opRows.reduce((s, r) => s + (r.duration_ms ?? 0), 0) / opRows.length) : 0;
  }
  return {
    total: rows.length, success: rows.length - failed, failed, totalTokens,
    avgDurationMs: msCount ? Math.round(totalMs / msCount) : 0, byOperation,
  };
}

export async function fetchTodaySummary(): Promise<AiLogsSummary> {
  const rows = await fetchAiLogsSince(startOfToday());
  return summarize(rows);
}

// ── ai_config ────────────────────────────────────────────────────────────
export interface AiConfigRow {
  id: string;
  api_provider: string;
  model_name: string;
  temperature: number;
  max_tokens: number;
  system_prompt: string | null;
  is_active: boolean;
  updated_at: string;
}
export async function fetchAiConfig(): Promise<AiConfigRow[]> {
  const { data, error } = await fromTable("ai_config").select("id, api_provider, model_name, temperature, max_tokens, system_prompt, is_active, updated_at").order("api_provider");
  if (error) throw error;
  return (data ?? []) as AiConfigRow[];
}
export async function updateAiConfig(id: string, patch: Partial<AiConfigRow>): Promise<void> {
  const { error } = await fromTable("ai_config").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

// ── ai_role_access ───────────────────────────────────────────────────────
export interface AiRoleAccessRow {
  id: string;
  role_name: string;
  can_access_chat: boolean;
  can_access_knowledge_base: boolean;
  can_export_chat: boolean;
  can_create_course_content: boolean;
  can_analyze_results: boolean;
  data_visibility: string;
  max_messages_per_day: number | null;
  max_tokens_per_day: number | null;
  custom_system_prompt: string | null;
}
export async function fetchAiRoleAccess(): Promise<AiRoleAccessRow[]> {
  const { data, error } = await fromTable("ai_role_access").select("*").order("role_name");
  if (error) throw error;
  return (data ?? []) as AiRoleAccessRow[];
}
export async function updateAiRoleAccess(id: string, patch: Partial<AiRoleAccessRow>): Promise<void> {
  const { error } = await fromTable("ai_role_access").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

// ── provider kill switch (system_settings) ──────────────────────────────
export async function fetchProviderDisabled(provider: string): Promise<boolean> {
  const { data } = await fromTable("system_settings").select("value").eq("key", `ai_provider_disabled_${provider}`).maybeSingle();
  const v = data?.value;
  return v === true || v?.enabled === true;
}
export async function setProviderDisabled(provider: string, disabled: boolean): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await fromTable("system_settings").upsert({
    key: `ai_provider_disabled_${provider}`, value: { enabled: disabled },
    description: `Failover kill switch барои провайдери ${provider}`,
    updated_by: user?.id ?? null, updated_at: new Date().toISOString(),
  }, { onConflict: "key" });
  if (error) throw error;
}

// ── integration connectors (demo) — same system_settings pattern as the
//    provider kill switch above; no dedicated table needed for a demo. ──
export interface IntegrationConnectorState {
  enabled: boolean;
  lastSyncedAt: string | null;
  recordsSynced: number | null;
}
const INTEGRATION_KEY = (connectorKey: string) => `integration_connector_${connectorKey}`;

export async function fetchIntegrationState(connectorKey: string): Promise<IntegrationConnectorState> {
  const { data } = await fromTable("system_settings").select("value").eq("key", INTEGRATION_KEY(connectorKey)).maybeSingle();
  const v = data?.value as Partial<IntegrationConnectorState> | undefined;
  return { enabled: v?.enabled === true, lastSyncedAt: v?.lastSyncedAt ?? null, recordsSynced: v?.recordsSynced ?? null };
}

export async function setIntegrationEnabled(connectorKey: string, enabled: boolean, label: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  const current = await fetchIntegrationState(connectorKey);
  const { error } = await fromTable("system_settings").upsert({
    key: INTEGRATION_KEY(connectorKey),
    value: { ...current, enabled },
    description: `Ҳолати демо-пайвасти ${label}`,
    updated_by: user?.id ?? null, updated_at: new Date().toISOString(),
  }, { onConflict: "key" });
  if (error) throw error;
}

export async function recordIntegrationDemoSync(connectorKey: string, label: string): Promise<IntegrationConnectorState> {
  const { data: { user } } = await supabase.auth.getUser();
  const current = await fetchIntegrationState(connectorKey);
  const next: IntegrationConnectorState = {
    enabled: true,
    lastSyncedAt: new Date().toISOString(),
    recordsSynced: 20 + Math.floor(Math.random() * 180),
  };
  const { error } = await fromTable("system_settings").upsert({
    key: INTEGRATION_KEY(connectorKey),
    value: next,
    description: `Ҳолати демо-пайвасти ${label}`,
    updated_by: user?.id ?? null, updated_at: new Date().toISOString(),
  }, { onConflict: "key" });
  if (error) throw error;
  return next;
}

// ── chat_knowledge_base ──────────────────────────────────────────────────
export interface KnowledgeBaseRow {
  id: string;
  title: string;
  content: string;
  category: string | null;
  language: string;
  visible_to_roles: string[];
  keywords: string[] | null;
  created_at: string;
}
export async function fetchKnowledgeBase(): Promise<KnowledgeBaseRow[]> {
  const { data, error } = await fromTable("chat_knowledge_base").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as KnowledgeBaseRow[];
}
export async function createKnowledgeBaseEntry(row: Partial<KnowledgeBaseRow>): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await fromTable("chat_knowledge_base").insert({ ...row, created_by: user?.id ?? null });
  if (error) throw error;
}
export async function deleteKnowledgeBaseEntry(id: string): Promise<void> {
  const { error } = await fromTable("chat_knowledge_base").delete().eq("id", id);
  if (error) throw error;
}

// ── RAG / embedding health ──────────────────────────────────────────────
export async function fetchEmbeddingHealth(): Promise<{ totalChunks: number; missingEmbeddings: number; totalBooks: number; ingestingBooks: number }> {
  const [{ count: totalChunks }, { count: missingEmbeddings }, { count: totalBooks }, { count: ingestingBooks }] = await Promise.all([
    fromTable("book_chunks").select("*", { count: "exact", head: true }),
    fromTable("book_chunks").select("*", { count: "exact", head: true }).is("embedding", null),
    fromTable("books").select("*", { count: "exact", head: true }),
    fromTable("books").select("*", { count: "exact", head: true }).in("ingestion_status", ["processing", "pending"]),
  ]);
  return { totalChunks: totalChunks ?? 0, missingEmbeddings: missingEmbeddings ?? 0, totalBooks: totalBooks ?? 0, ingestingBooks: ingestingBooks ?? 0 };
}
export async function fetchRecentIngestionJobs(limit = 20) {
  const { data, error } = await fromTable("book_ingestion_jobs").select("*, book:books(title)").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data ?? [];
}

// ── moderation ───────────────────────────────────────────────────────────
export async function fetchModerationFlags(limit = 50) {
  const { data, error } = await fromTable("ai_moderation_flags").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data ?? [];
}

// ── cache ────────────────────────────────────────────────────────────────
export async function fetchCacheStats(): Promise<{ totalEntries: number; totalHits: number }> {
  const { data, error } = await fromTable("ai_response_cache").select("hit_count");
  if (error) throw error;
  const rows = (data ?? []) as { hit_count: number }[];
  return { totalEntries: rows.length, totalHits: rows.reduce((s, r) => s + (r.hit_count ?? 0), 0) };
}

// ── prompts ──────────────────────────────────────────────────────────────
export interface PromptVersionRow {
  id: string;
  function_name: string;
  prompt_key: string;
  version_label: string;
  prompt_text: string;
  is_active_in_code: boolean;
  notes: string | null;
  created_at: string;
}
export async function fetchPromptVersions(): Promise<PromptVersionRow[]> {
  const { data, error } = await fromTable("ai_prompt_versions").select("*").order("function_name").order("prompt_key");
  if (error) throw error;
  return (data ?? []) as PromptVersionRow[];
}
export async function saveDraftPromptVersion(row: { function_name: string; prompt_key: string; version_label: string; prompt_text: string; notes?: string }): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await fromTable("ai_prompt_versions").insert({ ...row, is_active_in_code: false, created_by: user?.id ?? null });
  if (error) throw error;
}

// ── syllabus AI runs (existing real table) ──────────────────────────────
export async function fetchSyllabusRuns(limit = 20) {
  const { data, error } = await fromTable("syllabus_ai_runs").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data ?? [];
}

// ── ops-status edge function ────────────────────────────────────────────
export interface OpsStatusResult {
  secrets: { provider: string; configured: boolean }[];
  test?: { provider: string; ok: boolean; latencyMs: number; message: string };
}
export async function fetchOpsStatus(testProvider?: string): Promise<OpsStatusResult> {
  const { data, error } = await supabase.functions.invoke("ai-ops-status", {
    body: testProvider ? { test: testProvider } : {},
  });
  if (error) throw error;
  return data as OpsStatusResult;
}

// ── audit ────────────────────────────────────────────────────────────────
export async function logOpsAudit(action: string, entityId: string | null, details: Record<string, unknown>): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    await fromTable("audit_logs").insert({
      actor_id: user?.id ?? null, actor_email: user?.email ?? null,
      action, entity_type: "ai_ops", entity_id: entityId, new_values: details,
    });
  } catch { /* resilient */ }
}
export async function fetchAiAuditLogs(limit = 50) {
  const { data, error } = await fromTable("audit_logs").select("*").eq("entity_type", "ai_ops").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data ?? [];
}
