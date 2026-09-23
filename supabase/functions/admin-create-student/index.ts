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

interface CreateStudentBody {
  email: string;
  first_name: string;
  last_name: string;
  middle_name?: string;
  phone?: string;
  student_id_number: string;
  group_id: string;
  faculty_id: string;
  course: number;
  study_form: string;
  funding_type: string;
  admission_year: number;
  birth_date?: string;
  passport_number?: string;
  address?: string;
  citizenship?: string;
  pin?: string;
  specialty?: string;
  education_level?: string;
  department_id?: string;
  gender?: string;
  graduation_year?: number;
  social_category?: string;
  previous_institution_name?: string;
  previous_institution_type?: string;
  previous_graduation_year?: number;
  previous_education_level?: string;
  certificate_number?: string;
  residence_country?: string;
  residence_region?: string;
  residence_district?: string;
  residence_city_village?: string;
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let p = "";
  for (let i = 0; i < 10; i++) p += chars[Math.floor(Math.random() * chars.length)];
  return p + "!1";
}

serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  if (req.method === "OPTIONS") return new Response(null, { headers });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

    // Authenticated client to verify caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...headers, "Content-Type": "application/json" } });

    // Check caller has permission
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: roleCheck } = await admin
      .from("user_roles")
      .select("role, faculty_id")
      .eq("user_id", user.id)
      .is("revoked_at", null);
    const allowed = (roleCheck ?? []).some((r) =>
      ["super_admin", "rector", "registrar", "dean"].includes(r.role),
    );
    if (!allowed) return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });

    const body = (await req.json()) as CreateStudentBody;

    // Scope binding: a dean may only enrol students into their own faculty,
    // and the group/department must really belong to that faculty.
    const isGlobal = (roleCheck ?? []).some((r: any) => ["super_admin", "rector", "registrar"].includes(r.role));
    if (!isGlobal) {
      const allowedFaculties = new Set((roleCheck ?? []).filter((r: any) => r.faculty_id).map((r: any) => r.faculty_id as string));
      if (!body.faculty_id || !allowedFaculties.has(body.faculty_id)) {
        return new Response(JSON.stringify({ error: "Шумо танҳо дар доираи факултети худ донишҷӯ сохта метавонед" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
      }
    }
    if (body.group_id) {
      const { data: grp } = await admin.from("groups").select("faculty_id").eq("id", body.group_id).maybeSingle();
      if (!grp || (body.faculty_id && grp.faculty_id !== body.faculty_id)) {
        return new Response(JSON.stringify({ error: "Гурӯҳ ба ин факултет тааллуқ надорад" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
      }
    }
    if (body.department_id) {
      const { data: dep } = await admin.from("departments").select("faculty_id").eq("id", body.department_id).maybeSingle();
      if (!dep || (body.faculty_id && dep.faculty_id !== body.faculty_id)) {
        return new Response(JSON.stringify({ error: "Кафедра ба ин факултет тааллуқ надорад" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
      }
    }

    const tempPassword = generateTempPassword();


    // Create auth user
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: body.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        first_name: body.first_name,
        last_name: body.last_name,
        locale: "tg",
      },
    });
    if (createErr || !created.user) {
      return new Response(JSON.stringify({ error: createErr?.message ?? "Create user failed" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    }
    const newUserId = created.user.id;

    // Update profile (handle_new_user trigger created it) with extra fields and force password change
    await admin.from("profiles").update({
      middle_name: body.middle_name ?? null,
      phone: body.phone ?? null,
      must_change_password: true,
    }).eq("user_id", newUserId);

    // Insert students record
    const { data: studentRow, error: studErr } = await admin.from("students").insert({
      user_id: newUserId,
      student_id_number: body.student_id_number,
      group_id: body.group_id,
      faculty_id: body.faculty_id,
      course: body.course,
      study_form: body.study_form,
      funding_type: body.funding_type,
      admission_year: body.admission_year,
      birth_date: body.birth_date ?? null,
      passport_number: body.passport_number ?? null,
      address: body.address ?? null,
      citizenship: body.citizenship ?? null,
      pin: body.pin ?? null,
      specialty: body.specialty ?? null,
      education_level: body.education_level ?? null,
      department_id: body.department_id ?? null,
      gender: body.gender || null,
      graduation_year: body.graduation_year ?? null,
      social_category: body.social_category || "none",
      previous_institution_name: body.previous_institution_name ?? null,
      previous_institution_type: body.previous_institution_type ?? null,
      previous_graduation_year: body.previous_graduation_year ?? null,
      previous_education_level: body.previous_education_level ?? null,
      certificate_number: body.certificate_number ?? null,
      residence_country: body.residence_country ?? "TJ",
      residence_region: body.residence_region ?? null,
      residence_district: body.residence_district ?? null,
      residence_city_village: body.residence_city_village ?? null,
    }).select("id").single();
    if (studErr) {
      // rollback auth user
      await admin.auth.admin.deleteUser(newUserId);
      return new Response(JSON.stringify({ error: studErr.message }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // Assign student role
    await admin.from("user_roles").insert({
      user_id: newUserId,
      role: "student",
      faculty_id: body.faculty_id,
      group_id: body.group_id,
      granted_by: user.id,
    });

    return new Response(
      JSON.stringify({ user_id: newUserId, student_id: studentRow.id, temp_password: tempPassword, email: body.email }),
      { headers: { ...headers, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
