// AI Operations Center — provider/secret health + manual connectivity test.
// Super-admin only. Never returns actual secret values, only presence, and
// only performs a live provider call when explicitly requested (never on
// a plain status GET), so opening the Ops Center page can never itself
// burn tokens/cost.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PROVIDERS = [
  { key: "lovable", envVars: ["LOVABLE_API_KEY"] },
  { key: "groq", envVars: ["GROQ_API_KEY"] },
  { key: "gemini", envVars: ["Gemini_API_Key", "GEMINI_API_KEY", "GOOGLE_API_KEY"] },
] as const;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

async function testProvider(providerKey: string): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const t0 = Date.now();
  try {
    if (providerKey === "lovable") {
      const key = Deno.env.get("LOVABLE_API_KEY");
      if (!key) return { ok: false, latencyMs: 0, message: "LOVABLE_API_KEY танзим нашудааст" };
      const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "google/gemini-3.7-flash", messages: [{ role: "user", content: "ping" }], max_tokens: 4 }),
      });
      return { ok: r.ok, latencyMs: Date.now() - t0, message: r.ok ? "OK" : `HTTP ${r.status}` };
    }
    if (providerKey === "groq") {
      const key = Deno.env.get("GROQ_API_KEY");
      if (!key) return { ok: false, latencyMs: 0, message: "GROQ_API_KEY танзим нашудааст" };
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: "ping" }], max_tokens: 4 }),
      });
      return { ok: r.ok, latencyMs: Date.now() - t0, message: r.ok ? "OK" : `HTTP ${r.status}` };
    }
    if (providerKey === "gemini") {
      const key = Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GOOGLE_API_KEY");
      if (!key) return { ok: false, latencyMs: 0, message: "GEMINI_API_KEY/GOOGLE_API_KEY танзим нашудааст" };
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: "ping" }] }] }),
      });
      return { ok: r.ok, latencyMs: Date.now() - t0, message: r.ok ? "OK" : `HTTP ${r.status}` };
    }
    return { ok: false, latencyMs: 0, message: "Провайдери номаълум" };
  } catch (e) {
    return { ok: false, latencyMs: Date.now() - t0, message: e instanceof Error ? e.message : "Хатои номаълум" };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "super_admin").is("revoked_at", null);
    if (!roleRows || roleRows.length === 0) return json({ error: "Танҳо Супер-админ метавонад бинад" }, 403);

    const secretStatus = PROVIDERS.map((p) => ({
      provider: p.key,
      configured: p.envVars.some((v) => !!Deno.env.get(v)),
    }));

    let body: { test?: string } = {};
    if (req.method === "POST") {
      try { body = await req.json(); } catch { /* no body */ }
    }

    if (body.test) {
      const provider = PROVIDERS.find((p) => p.key === body.test);
      if (!provider) return json({ error: "Провайдери номаълум" }, 400);
      const result = await testProvider(provider.key);
      return json({ secrets: secretStatus, test: { provider: provider.key, ...result } });
    }

    return json({ secrets: secretStatus });
  } catch (e) {
    console.error("ai-ops-status fatal:", e);
    return json({ error: "Хатогии дохилӣ" }, 500);
  }
});
