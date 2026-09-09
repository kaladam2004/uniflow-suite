// Registrar creates a one-time QR intake invite: picks a
// group/faculty/course/study_form/funding_type/admission_year, gets back a
// real auto-generated student_id_number + a random token. The student
// scans a QR encoding /intake/{token} and fills in the rest themselves via
// student-intake-get/-submit (both public, no auth).
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const ALLOWED_ORIGINS = [
  Deno.env.get("FRONTEND_URL") ?? "http://localhost:5173",
  "http://localhost:5173",
  "http://localhost:8080",
];

function corsHeaders(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

interface Body {
  group_id: string;
  faculty_id: string;
  department_id?: string;
  course: number;
  study_form: string;
  funding_type: string;
  admission_year: number;
  education_level?: string;
}

serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);
  if (req.method === "OPTIONS") return new Response(null, { headers });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...headers, "Content-Type": "application/json" } });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...headers, "Content-Type": "application/json" } });

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE);
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id).is("revoked_at", null);
    const allowed = (roles ?? []).some((r: any) => ["super_admin", "rector", "registrar", "dean"].includes(r.role));
    if (!allowed) return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });

    const body = (await req.json()) as Body;
    if (!body.group_id || !body.faculty_id || !body.course || !body.admission_year) {
      return new Response(JSON.stringify({ error: "group_id, faculty_id, course, admission_year лозиманд" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // Real generator (none existed before this feature): S{admission_year}{4-digit sequence within that year}.
    // Looks at both real students and any not-yet-confirmed intake requests for that year to avoid collisions.
    const prefix = `S${body.admission_year}`;
    const [{ count: studentsCount }, { count: intakeCount }] = await Promise.all([
      admin.from("students").select("id", { count: "exact", head: true }).like("student_id_number", `${prefix}%`),
      admin.from("student_intake_requests").select("id", { count: "exact", head: true }).like("student_id_number", `${prefix}%`),
    ]);
    let seq = (studentsCount ?? 0) + (intakeCount ?? 0) + 1;
    let studentIdNumber = `${prefix}${String(seq).padStart(4, "0")}`;
    // Retry on the (rare) unique-constraint race instead of trusting the count alone.
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data: row, error } = await admin.from("student_intake_requests").insert({
        student_id_number: studentIdNumber,
        group_id: body.group_id,
        faculty_id: body.faculty_id,
        department_id: body.department_id || null,
        course: body.course,
        study_form: body.study_form || "full_time",
        funding_type: body.funding_type || "budget",
        admission_year: body.admission_year,
        education_level: body.education_level || "bachelor",
        created_by: user.id,
      }).select("id, token, student_id_number").single();
      if (!error) {
        return new Response(JSON.stringify(row), { headers: { ...headers, "Content-Type": "application/json" } });
      }
      if (error.code === "23505") {
        seq += 1;
        studentIdNumber = `${prefix}${String(seq).padStart(4, "0")}`;
        continue;
      }
      return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ error: "Тавлиди рақами донишҷӯ ноком шуд" }), { status: 500, headers: { ...headers, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders(null), "Content-Type": "application/json" } });
  }
});
