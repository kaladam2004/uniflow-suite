// Public (no auth) — the student submits their self-filled data. Rejects
// unless status is still "pending" and not expired, which is what makes
// the token genuinely one-time-use (a second submit attempt, or a replay
// after expiry, is refused).
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Only fields the student themselves fills in — group/faculty/course/etc.
// were already fixed by the registrar at create time and are NOT
// overwritable here.
const ALLOWED_FIELDS = [
  "email", "first_name", "last_name", "middle_name", "phone",
  "birth_date", "passport_number", "address", "citizenship", "pin", "specialty", "gender",
  "graduation_year", "social_category",
  "previous_institution_name", "previous_institution_type", "previous_graduation_year",
  "previous_education_level", "certificate_number",
  "residence_country", "residence_region", "residence_district", "residence_city_village",
  "father_full_name", "father_phone", "father_occupation", "father_workplace", "father_status",
  "mother_full_name", "mother_phone", "mother_occupation", "mother_workplace", "mother_status",
  "family_size", "birth_order", "family_status",
];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json();
    const token = body.token as string | undefined;
    if (!token) return json({ error: "token лозим аст" }, 400);
    if (!body.first_name || !body.last_name || !body.email) {
      return json({ error: "Ном, насаб ва email ҳатмӣ ҳастанд" }, 400);
    }

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: existing, error: findErr } = await admin
      .from("student_intake_requests").select("id, status, expires_at").eq("token", token).maybeSingle();
    if (findErr || !existing) return json({ error: "Дархост ёфт нашуд" }, 404);
    if (existing.status !== "pending") return json({ error: "Ин пайванд аллакай истифода шудааст" }, 409);
    if (new Date(existing.expires_at) < new Date()) return json({ error: "Мӯҳлати ин пайванд гузаштааст" }, 410);

    const update: Record<string, unknown> = { status: "submitted", submitted_at: new Date().toISOString() };
    for (const f of ALLOWED_FIELDS) {
      if (body[f] !== undefined && body[f] !== "") update[f] = body[f];
    }

    const { error: updErr } = await admin.from("student_intake_requests").update(update).eq("id", existing.id).eq("status", "pending");
    if (updErr) return json({ error: updErr.message }, 400);

    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
