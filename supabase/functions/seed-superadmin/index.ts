// Creates / repairs the super admin account (idempotent).
// SECURITY: only an authenticated super_admin may call this, and the password
// is never hardcoded or returned — it is read from the SEED_SUPERADMIN_PASSWORD
// secret. Without that secret an existing account is left untouched.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL = "superadmin@smartums.tj";

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const ANON_KEY = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

  const sb = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  try {
    // 1) Caller must be signed in.
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: { user: caller }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !caller) return json({ error: "Unauthorized" }, 401);

    // 2) Caller must hold super_admin.
    const { data: callerRoles } = await sb
      .from("user_roles").select("role").eq("user_id", caller.id).is("revoked_at", null);
    if (!(callerRoles ?? []).some((r) => r.role === "super_admin")) {
      return json({ error: "Forbidden" }, 403);
    }

    const password = Deno.env.get("SEED_SUPERADMIN_PASSWORD") ?? null;

    const { data: list } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    let user = list.users.find((u) => u.email?.toLowerCase() === EMAIL);

    if (!user) {
      if (!password) return json({ error: "SEED_SUPERADMIN_PASSWORD секрет танзим нашудааст" }, 400);
      const { data, error } = await sb.auth.admin.createUser({
        email: EMAIL,
        password,
        email_confirm: true,
        user_metadata: { first_name: "Супер", last_name: "Администратор", locale: "tg" },
      });
      if (error) throw error;
      user = data.user!;
    } else if (password) {
      await sb.auth.admin.updateUserById(user.id, { password, email_confirm: true });
    }

    await sb.from("profiles").upsert(
      {
        user_id: user.id,
        email: EMAIL,
        first_name: "Супер",
        last_name: "Администратор",
        locale: "tg",
        status: "active",
        must_change_password: false,
      },
      { onConflict: "user_id" },
    );

    const { data: existingRole } = await sb
      .from("user_roles")
      .select("id")
      .eq("user_id", user.id)
      .eq("role", "super_admin")
      .is("revoked_at", null)
      .maybeSingle();

    if (!existingRole) {
      await sb.from("user_roles").insert({ user_id: user.id, role: "super_admin", granted_by: caller.id });
    }

    // The password is never echoed back.
    return json({ ok: true, email: EMAIL, user_id: user.id, password_updated: Boolean(password) });
  } catch (e) {
    console.error("seed-superadmin error:", e);
    return json({ ok: false, error: "Амалиёт иҷро нашуд" }, 500);
  }
});
