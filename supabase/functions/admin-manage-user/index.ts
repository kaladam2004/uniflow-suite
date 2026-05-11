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
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  if (req.method === "OPTIONS") return new Response(null, { headers });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

    // 1. Authenticate the caller
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller }, error: authErr } = await userClient.auth.getUser();
    
    if (authErr || !caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 2. Check permissions (Super Admin, Rector, or Registrar)
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: roleCheck } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id)
      .is("revoked_at", null);
      
    const isAllowed = (roleCheck ?? []).some((r) =>
      ["super_admin", "rector", "registrar"].includes(r.role),
    );
    
    if (!isAllowed) {
      return new Response(JSON.stringify({ error: "Forbidden: You don't have permission to manage users" }), { status: 403, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 3. Process request
    const body = (await req.json()) as CreateUserBody;
    if (!body.email || !body.first_name || !body.last_name || !body.role) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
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
      return new Response(JSON.stringify({ error: createErr?.message ?? "Failed to create auth user" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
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
      return new Response(JSON.stringify({ error: `Role assignment failed: ${roleErr.message}` }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    }

    // 7. Success
    return new Response(
      JSON.stringify({ 
        user_id: newUserId, 
        temp_password: tempPassword, 
        email: body.email,
        message: "User created successfully" 
      }),
      { headers: { ...headers, "Content-Type": "application/json" } },
    );

  } catch (e) {
    console.error("Edge function error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500, headers: { ...corsHeaders(null), "Content-Type": "application/json" } });
  }
});
