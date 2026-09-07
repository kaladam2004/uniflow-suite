Deno.serve(async () => {
  const groqKey = Deno.env.get("GROQ_API_KEY") ?? "";
  const gemKey = Deno.env.get("Gemini_API_Key") ?? Deno.env.get("GEMINI_API_KEY") ?? "";
  const out: Record<string, unknown> = {};
  try {
    const r = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${groqKey}` },
    });
    const j = await r.json();
    out.groq = Array.isArray(j?.data) ? j.data.map((m: { id: string }) => m.id) : j;
  } catch (e) { out.groq = String(e); }
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${gemKey}`);
    const j = await r.json();
    out.gemini = Array.isArray(j?.models) ? j.models.map((m: { name: string }) => m.name) : j;
  } catch (e) { out.gemini = String(e); }
  return Response.json(out);
});
