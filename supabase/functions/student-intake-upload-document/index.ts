// Public (no auth) — the student uploads one of their admission documents
// (passport/certificate/photo/residence cert/graduation cert/health form
// 38) during the same self-service intake, before any real account
// exists. Gated purely by the token, exactly like student-intake-submit.
// File arrives as base64 in the JSON body (edge functions here don't take
// multipart) and is written with a service-role client — storage RLS never
// has to model an anonymous caller.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const DOC_TYPES = ["passport", "certificate", "photo", "residence_certificate", "graduation_certificate", "health_form38"];
const MAX_BYTES = 8 * 1024 * 1024; // 8MB decoded

// Only real scans/photos of documents are accepted, and the claimed MIME type
// must match the file's actual signature — otherwise an executable or script
// could be stored under a document content type.
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.includes(",") ? b64.split(",")[1] : b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function detectMime(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf";
  if (
    b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) return "image/webp";
  return null;
}

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json();
    const { token, doc_type, filename, mime_type, file_base64 } = body as {
      token?: string; doc_type?: string; filename?: string; mime_type?: string; file_base64?: string;
    };
    if (!token) return json({ error: "token лозим аст" }, 400);
    if (!doc_type || !DOC_TYPES.includes(doc_type)) return json({ error: "doc_type нодуруст" }, 400);
    if (!file_base64) return json({ error: "файл лозим аст" }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: intake, error: findErr } = await admin
      .from("student_intake_requests").select("id, status, expires_at").eq("token", token).maybeSingle();
    if (findErr || !intake) return json({ error: "Дархост ёфт нашуд" }, 404);
    if (intake.status !== "pending") return json({ error: "Ин пайванд аллакай истифода шудааст" }, 409);
    if (new Date(intake.expires_at) < new Date()) return json({ error: "Мӯҳлати ин пайванд гузаштааст" }, 410);

    let bytes: Uint8Array;
    try {
      bytes = base64ToBytes(file_base64);
    } catch {
      return json({ error: "Файл хондан нашуд" }, 400);
    }
    if (bytes.length > MAX_BYTES) return json({ error: "Файл хеле калон аст (ҳадди аксар 8MB)" }, 413);

    // Trust the bytes, not the caller's claimed type.
    const realMime = detectMime(bytes);
    if (!realMime || !ALLOWED_MIME.includes(realMime as typeof ALLOWED_MIME[number])) {
      return json({ error: "Танҳо файлҳои JPG, PNG, WEBP ё PDF қабул мешаванд" }, 415);
    }
    if (mime_type && mime_type !== realMime) {
      return json({ error: "Навъи файл бо мазмуни он мувофиқат намекунад" }, 415);
    }

    const baseName = (filename ?? "file").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.+/g, ".").slice(-60);
    const safeName = `${baseName.replace(/\.[^.]*$/, "") || "file"}.${EXT_BY_MIME[realMime]}`;
    const path = `intake/${intake.id}/${doc_type}_${Date.now()}_${safeName}`;
    const { error: upErr } = await admin.storage.from("student-documents").upload(path, bytes, {
      contentType: realMime,
      upsert: false,
    });
    if (upErr) return json({ error: upErr.message }, 400);

    const { data: existingDoc } = await admin.from("student_documents")
      .select("id").eq("intake_request_id", intake.id).eq("doc_type", doc_type).maybeSingle();
    const docPayload = {
      intake_request_id: intake.id,
      student_id: null,
      doc_type,
      file_path: path,
      original_filename: filename ?? null,
      mime_type: mime_type ?? null,
      status: "pending",
    };
    const { error: rowErr } = existingDoc
      ? await admin.from("student_documents").update(docPayload).eq("id", existingDoc.id)
      : await admin.from("student_documents").insert(docPayload);
    if (rowErr) return json({ error: rowErr.message }, 400);

    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
