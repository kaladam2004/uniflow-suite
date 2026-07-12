// Shared cache helper for library-chat's embedding lookups. Fails open —
// a cache-layer bug just means "always miss", never blocks the real call.
// deno-lint-ignore no-explicit-any
type AdminClient = any;

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function cacheKeyFor(operation: string, input: string): Promise<string> {
  const normalized = input.trim().toLowerCase().replace(/\s+/g, " ");
  return `${operation}:${await sha256Hex(normalized)}`;
}

// deno-lint-ignore no-explicit-any
export async function getCachedResponse(admin: AdminClient, cacheKey: string): Promise<any | null> {
  try {
    const { data } = await admin
      .from("ai_response_cache")
      .select("id, response, hit_count, expires_at")
      .eq("cache_key", cacheKey)
      .maybeSingle();
    if (!data) return null;
    if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) return null;
    admin.from("ai_response_cache")
      .update({ hit_count: (data.hit_count ?? 0) + 1, last_hit_at: new Date().toISOString() })
      .eq("id", data.id)
      .then(() => {}, () => {});
    return data.response;
  } catch (e) {
    console.warn("[aiCache] read failed (non-fatal):", e);
    return null;
  }
}

export async function setCachedResponse(
  admin: AdminClient,
  cacheKey: string,
  operation: string,
  payloadExcerpt: string,
  // deno-lint-ignore no-explicit-any
  response: any,
  ttlMs = 1000 * 60 * 60 * 24 * 7, // 7 days
): Promise<void> {
  try {
    await admin.from("ai_response_cache").upsert({
      cache_key: cacheKey,
      operation,
      payload_excerpt: payloadExcerpt.slice(0, 300),
      response,
      expires_at: new Date(Date.now() + ttlMs).toISOString(),
    }, { onConflict: "cache_key" });
  } catch (e) {
    console.warn("[aiCache] write failed (non-fatal):", e);
  }
}
