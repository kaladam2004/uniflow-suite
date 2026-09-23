import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CreateUserBody {
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  faculty_id?: string;
  department_id?: string;
  group_id?: string;
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let p = "";
  for (let i = 0; i < 10; i++) p += chars[Math.floor(Math.random() * chars.length)];
  return p + "!1Aa";
}

serve(async (req) => {
  const headers = corsHeaders;

  if (req.method === "OPTIONS") return new Response("ok", { headers });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    if (!SERVICE_KEY) {
      return new Response(JSON.stringify({ error: "Configuration Error: Missing SERVICE_ROLE_KEY" }), { status: 500, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 1. Authenticate the caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller }, error: authErr } = await userClient.auth.getUser();
    
    if (authErr || !caller) {
      return new Response(JSON.stringify({ error: "Unauthorized: Invalid token", details: authErr }), { status: 401, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 2. Check permissions (Super Admin, Rector, Registrar, Dean, or HOD)
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: roleCheck, error: roleErr } = await admin
      .from("user_roles")
      .select("role, faculty_id, department_id")
      .eq("user_id", caller.id)
      .is("revoked_at", null);
      
    if (roleErr) {
       return new Response(JSON.stringify({ error: `Санҷиши ҳуқуқҳо ноком шуд: ${roleErr.message}` }), { status: 500, headers: { ...headers, "Content-Type": "application/json" } });
    }
      
    const userRoles = (roleCheck ?? []).map(r => r.role);
    const isSuperAdmin = userRoles.includes("super_admin");

    // Role-assignment ceiling: which roles a caller may CREATE, keyed by the
    // caller's own role(s). Mirrored in src/lib/roleAssignment.ts on the
    // frontend (that copy only drives UI filtering; THIS map is the actual
    // security boundary, since this function runs with the service-role key
    // and bypasses RLS). super_admin is intentionally never assignable by
    // anyone except super_admin itself — creating a platform-owner account
    // must stay Super Admin's exclusive act (see governance_requests, the
    // rector-escalation-only pattern used everywhere else in this codebase).
    const ASSIGNABLE_ROLES: Record<string, string[]> = {
      super_admin: [
        "super_admin", "rector", "academic_council", "dean", "vice_dean",
        "head_of_department", "teacher", "curator", "student", "parent",
        "registrar", "librarian", "dormitory_manager", "exam_manager", "test_center_admin",
      ],
      rector: [
        "rector", "academic_council", "dean", "vice_dean", "head_of_department",
        "teacher", "curator", "student", "parent", "registrar", "librarian",
        "dormitory_manager", "exam_manager", "test_center_admin",
      ],
      registrar: ["student", "parent", "teacher", "curator"],
      dean: ["teacher"],
      head_of_department: ["teacher"],
    };

    const assignableRoles = new Set<string>();
    for (const r of userRoles) {
      for (const allowed of ASSIGNABLE_ROLES[r] ?? []) assignableRoles.add(allowed);
    }

    if (assignableRoles.size === 0) {
      console.error(`Access denied for user ${caller.id}. Roles:`, userRoles);
      return new Response(JSON.stringify({
         error: "Шумо ҳуқуқи илова кардани корбаронро надоред",
         details: { user_roles: userRoles }
      }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 3. Process request
    const body = (await req.json()) as CreateUserBody;
    console.log(`Processing ${req.method} request for role ${body.role} by user ${caller.id}`);

    if (!isSuperAdmin && !assignableRoles.has(body.role)) {
       console.error(`User ${caller.id} (roles: ${userRoles.join(",")}) attempted to assign disallowed role ${body.role}`);
       return new Response(JSON.stringify({ error: "Шумо ҳуқуқи додани ин нақшро надоред" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
    }

    if (!body.email || !body.first_name || !body.last_name || !body.role) {
      return new Response(JSON.stringify({ error: "Майдонҳои ҳатмиро пур кунед" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 3b. Scope binding — a faculty-scoped caller (dean, vice_dean,
    // head_of_department, curator) may only create users inside their OWN
    // faculty/department. Without this a dean could staff another faculty.
    const GLOBAL_ROLES = ["super_admin", "rector", "academic_council", "registrar"];
    const isGlobal = userRoles.some((r) => GLOBAL_ROLES.includes(r));
    if (!isGlobal) {
      const scopedRows = (roleCheck ?? []).filter((r) => r.faculty_id);
      const allowedFaculties = new Set(scopedRows.map((r) => r.faculty_id as string));
      const allowedDepartments = new Set(
        scopedRows.filter((r) => r.department_id).map((r) => r.department_id as string),
      );
      const isHodOnly = userRoles.includes("head_of_department") && !userRoles.includes("dean") && !userRoles.includes("vice_dean");

      if (!body.faculty_id || !allowedFaculties.has(body.faculty_id)) {
        return new Response(JSON.stringify({ error: "Шумо танҳо дар доираи факултети худ корбар сохта метавонед" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
      }
      if (isHodOnly && (!body.department_id || !allowedDepartments.has(body.department_id))) {
        return new Response(JSON.stringify({ error: "Шумо танҳо дар доираи кафедраи худ корбар сохта метавонед" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
      }
      // The department and group must really belong to the allowed faculty.
      if (body.department_id) {
        const { data: dep } = await admin.from("departments").select("faculty_id").eq("id", body.department_id).maybeSingle();
        if (!dep || !allowedFaculties.has(dep.faculty_id)) {
          return new Response(JSON.stringify({ error: "Кафедра ба факултети шумо тааллуқ надорад" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
        }
      }
      if (body.group_id) {
        const { data: grp } = await admin.from("groups").select("faculty_id").eq("id", body.group_id).maybeSingle();
        if (!grp || !allowedFaculties.has(grp.faculty_id)) {
          return new Response(JSON.stringify({ error: "Гурӯҳ ба факултети шумо тааллуқ надорад" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
        }
      }
    }



    const tempPassword = generateTempPassword();

    // 4. Create Auth User
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: body.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        first_name: body.first_name,
        last_name: body.last_name,
      },
    });

    if (createErr || !created.user) {
      console.error("Auth creation error:", createErr);
      const isDuplicate = createErr?.message?.toLowerCase().includes("already registered") || createErr?.status === 422;
      return new Response(
        JSON.stringify({ 
          error: isDuplicate ? "Ин почтаи электронӣ аллакай дар система мавҷуд аст" : (createErr?.message ?? "Хатогӣ ҳангоми сохтани корбар дар Auth"),
          code: isDuplicate ? "duplicate_email" : "auth_error"
        }), 
        { status: 400, headers: { ...headers, "Content-Type": "application/json" } }
      );
    }

    const newUserId = created.user.id;

    // 5. Update Profile (trigger creates it, we refine it)
    const { error: profErr } = await admin.from("profiles").update({
      first_name: body.first_name,
      last_name: body.last_name,
      must_change_password: true,
      status: "active",
    }).eq("user_id", newUserId);

    if (profErr) {
      console.error("Profile update error:", profErr);
      // We continue as the profile exists, but log it
    }

    // 6. Assign Role
    const { error: assignErr } = await admin.from("user_roles").insert({
      user_id: newUserId,
      role: body.role,
      faculty_id: body.faculty_id || null,
      department_id: body.department_id || null,
      group_id: body.group_id || null,
      granted_by: caller.id,
    });

    if (assignErr) {
      // Rollback auth user if role assignment fails
      await admin.auth.admin.deleteUser(newUserId);
      return new Response(JSON.stringify({ error: `Хатогӣ ҳангоми вобаста кардани рол: ${assignErr.message}` }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 7. Success
    return new Response(
      JSON.stringify({ 
        user_id: newUserId, 
        temp_password: tempPassword, 
        email: body.email,
        message: "Корбар бо муваффақият сохта шуд" 
      }),
      { headers: { ...headers, "Content-Type": "application/json" } },
    );

  } catch (e) {
    console.error("Edge function error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
