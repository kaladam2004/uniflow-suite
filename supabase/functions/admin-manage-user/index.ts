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
      .select("role")
      .eq("user_id", caller.id)
      .is("revoked_at", null);
      
    if (roleErr) {
       return new Response(JSON.stringify({ error: `Санҷиши ҳуқуқҳо ноком шуд: ${roleErr.message}` }), { status: 500, headers: { ...headers, "Content-Type": "application/json" } });
    }
      
    const userRoles = (roleCheck ?? []).map(r => r.role);
    const isSuperAdmin = userRoles.includes("super_admin");
    const isRector = userRoles.includes("rector");
    const isRegistrar = userRoles.includes("registrar");
    const isDean = userRoles.includes("dean");
    const isHOD = userRoles.includes("head_of_department");

    const isAllowed = isSuperAdmin || isRector || isRegistrar || isDean || isHOD;
    
    if (!isAllowed) {
      console.error(`Access denied for user ${caller.id}. Roles:`, userRoles);
      return new Response(JSON.stringify({ 
         error: "Шумо ҳуқуқи илова кардани корбаронро надоред",
         details: { user_roles: userRoles }
      }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 3. Process request
    const body = (await req.json()) as CreateUserBody;
    console.log(`Processing ${req.method} request for role ${body.role} by user ${caller.id}`);
    
    // Restricted roles can only create teachers
    const hasFullPower = isSuperAdmin || isRector || isRegistrar;
    if (!hasFullPower && body.role !== 'teacher') {
       console.error(`Restricted role attempt to create role ${body.role}`);
       return new Response(JSON.stringify({ error: "Шумо танҳо ҳуқуқи сохтани ҳисобҳои омӯзгоронро доред" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
    }

    if (!body.email || !body.first_name || !body.last_name || !body.role) {
      return new Response(JSON.stringify({ error: "Майдонҳои ҳатмиро пур кунед" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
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
    const { error: roleErr } = await admin.from("user_roles").insert({
      user_id: newUserId,
      role: body.role,
      faculty_id: body.faculty_id || null,
      department_id: body.department_id || null,
      group_id: body.group_id || null,
      granted_by: caller.id,
    });

    if (roleErr) {
      // Rollback auth user if role assignment fails
      await admin.auth.admin.deleteUser(newUserId);
      return new Response(JSON.stringify({ error: `Хатогӣ ҳангоми вобаста кардани рол: ${roleErr.message}` }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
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
