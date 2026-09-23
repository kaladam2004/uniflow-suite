// Smart UMS — voice command router.
// Takes a spoken command plus the list of routes the CALLER's role already has
// in its own menu, and returns which of those routes to open (plus optional
// filters). It can never invent a route: the answer is validated against the
// allowed list before it is returned.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getGeminiApiKey, callGeminiChat } from "../_shared/geminiClient.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface RouteOption { to: string; label: string; labelRu?: string }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // This endpoint spends the project's AI budget, so only signed-in users
    // may reach the model.
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: authErr } = await callerClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { command, routes } = (await req.json()) as { command?: string; routes?: RouteOption[] };

    if (!command || !Array.isArray(routes) || routes.length === 0) {
      return new Response(JSON.stringify({ route: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return new Response(JSON.stringify({ route: null }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const list = routes.map((r) => `${r.to} — ${r.label}${r.labelRu ? ` / ${r.labelRu}` : ""}`).join("\n");

    const system = [
      "Ту қисми дохилии Smart UMS ҳастӣ. Ту фармони овозии корбарро ба як саҳифаи система мувофиқ мекунӣ.",
      "Ҳеҷ гоҳ дар бораи модел, провайдер ё технологияи худ чизе нагӯй.",
      "Танҳо JSON бармегардон, бе матни иловагӣ.",
      'Шакл: {"route": "<яке аз роҳҳои иҷозатдодашуда ё null>", "filters": {"role": "...", "status": "...", "q": "..."}}',
      "Агар фармон ба ҳеҷ саҳифа мувофиқ набошад — route = null.",
      "Филтрҳо ихтиёрӣ: role (teacher, student, curator, parent, dean, registrar, librarian ...), status (active, blocked), q (матни ҷустуҷӯ).",
      "Роҳҳои иҷозатдодашуда:",
      list,
    ].join("\n");

    const result = await callGeminiChat(
      apiKey,
      Deno.env.get("VOICE_COMMAND_MODEL") ?? "gemini-3.7-flash",
      [
        { role: "system", content: system },
        { role: "user", content: command },
      ],
      { temperature: 0, maxOutputTokens: 256, jsonMode: true },
    );

    let route: string | null = null;
    let filters: Record<string, string> = {};
    if (result.ok) {
      try {
        const parsed = JSON.parse(result.text.replace(/```json|```/g, "").trim());
        if (typeof parsed?.route === "string" && routes.some((r) => r.to === parsed.route)) {
          route = parsed.route;
        }
        if (parsed?.filters && typeof parsed.filters === "object") {
          for (const [k, v] of Object.entries(parsed.filters)) {
            if (typeof v === "string" && v.trim()) filters[k] = v.trim();
          }
        }
      } catch {
        route = null;
      }
    }

    return new Response(JSON.stringify({ route, filters }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("voice-command error:", e);
    return new Response(JSON.stringify({ route: null, filters: {} }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
