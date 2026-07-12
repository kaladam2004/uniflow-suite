// Shared by every AI edge function. Reads live provider/model config from
// public.ai_config with a safe fallback to the function's own hardcoded
// default on any miss/error — so a missing/misconfigured row can never
// change behavior for the worse, only opt-in to a different model.
// deno-lint-ignore no-explicit-any
type AdminClient = any;

export async function getConfiguredModel(admin: AdminClient, provider: string, fallbackModel: string): Promise<string> {
  try {
    const { data } = await admin
      .from("ai_config")
      .select("model_name, is_active")
      .eq("api_provider", provider)
      .eq("is_active", true)
      .maybeSingle();
    const name = data?.model_name ? String(data.model_name).trim() : "";
    return name || fallbackModel;
  } catch (e) {
    console.warn("[aiConfig] model lookup failed, using fallback:", e);
    return fallbackModel;
  }
}

export async function getConfiguredParams(
  admin: AdminClient,
  provider: string,
  fallback: { temperature?: number; maxTokens?: number },
): Promise<{ temperature: number; maxTokens: number }> {
  try {
    const { data } = await admin
      .from("ai_config")
      .select("temperature, max_tokens, is_active")
      .eq("api_provider", provider)
      .eq("is_active", true)
      .maybeSingle();
    return {
      temperature: data?.is_active && typeof data?.temperature === "number" ? data.temperature : (fallback.temperature ?? 0.3),
      maxTokens: data?.is_active && typeof data?.max_tokens === "number" ? data.max_tokens : (fallback.maxTokens ?? 2048),
    };
  } catch (e) {
    console.warn("[aiConfig] params lookup failed, using fallback:", e);
    return { temperature: fallback.temperature ?? 0.3, maxTokens: fallback.maxTokens ?? 2048 };
  }
}

/** Per-provider kill switch for incident response — reuses system_settings
 *  (already exists, already RLS-gated to super_admin for writes). */
export async function isProviderDisabled(admin: AdminClient, provider: string): Promise<boolean> {
  try {
    const { data } = await admin
      .from("system_settings")
      .select("value")
      .eq("key", `ai_provider_disabled_${provider}`)
      .maybeSingle();
    const v = data?.value;
    return v === true || v?.enabled === true;
  } catch {
    return false;
  }
}
