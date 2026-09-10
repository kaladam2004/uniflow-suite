// Public (no auth) — a student who scanned the QR loads /intake/{token}
// on their own phone. Returns just enough context to render the form:
// the pre-assigned student_id_number and the human-readable group/faculty
// they're registering into. Access is gated purely by knowing the random
// token (a UUID) — there is no listing/enumeration endpoint.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    if (!token) return new Response(JSON.stringify({ error: "token лозим аст" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: row, error } = await admin
      .from("student_intake_requests")
      .select("status, student_id_number, admission_year, course, specialty, expires_at, group:groups(name), faculty:faculties(name_tg)")
      .eq("token", token)
      .maybeSingle();

    if (error || !row) return new Response(JSON.stringify({ error: "Дархост ёфт нашуд" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (new Date(row.expires_at) < new Date() && row.status === "pending") {
      return new Response(JSON.stringify({ error: "Мӯҳлати ин пайванд гузаштааст" }), { status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (row.status !== "pending") {
      return new Response(JSON.stringify({ error: "already_used", status: row.status }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({
      student_id_number: row.student_id_number,
      admission_year: row.admission_year,
      course: row.course,
      specialty: row.specialty ?? null,
      group_name: (row as any).group?.name ?? null,
      faculty_name: (row as any).faculty?.name_tg ?? null,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
