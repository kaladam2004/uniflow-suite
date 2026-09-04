// TEMPORARY migration helper — issues short-lived signed URLs for every
// storage object so the production migration package can capture private
// bucket files. Protected by a one-time token; delete after the export.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const TOKEN = "xKKLDJ36qY0SfquKaO6cGi948Q6PljZznI380DqlEaw";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.headers.get("x-export-token") !== TOKEN) {
    return new Response(JSON.stringify({ error: "forbidden" }), {
      status: 403,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { paths } = await req.json() as { paths: { bucket: string; name: string }[] };
  const out: Record<string, string | null> = {};

  for (const p of paths) {
    const { data, error } = await admin.storage
      .from(p.bucket)
      .createSignedUrl(p.name, 3600);
    out[`${p.bucket}/${p.name}`] = error ? null : data!.signedUrl;
  }

  return new Response(JSON.stringify({ urls: out }), {
    headers: { ...cors, "Content-Type": "application/json" },
  });
});
