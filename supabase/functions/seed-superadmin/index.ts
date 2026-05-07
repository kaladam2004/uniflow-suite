// Creates the super admin user (idempotent). Password: Smart2026
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL = "superadmin@smartums.tj";
const PASSWORD = "Smart2026";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const sb = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );

  try {
    // Find existing user
    const { data: list } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    let user = list.users.find((u) => u.email?.toLowerCase() === EMAIL);

    if (!user) {
      const { data, error } = await sb.auth.admin.createUser({
        email: EMAIL,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { first_name: "Супер", last_name: "Администратор", locale: "tg" },
      });
      if (error) throw error;
      user = data.user!;
    } else {
      // Make sure password is reset to known value
      await sb.auth.admin.updateUserById(user.id, { password: PASSWORD, email_confirm: true });
    }

    // Ensure profile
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
      { onConflict: "user_id" }
    );

    // Ensure super_admin role
    const { data: existingRole } = await sb
      .from("user_roles")
      .select("id")
      .eq("user_id", user.id)
      .eq("role", "super_admin")
      .is("revoked_at", null)
      .maybeSingle();

    if (!existingRole) {
      await sb.from("user_roles").insert({ user_id: user.id, role: "super_admin" });
    }

    return new Response(
      JSON.stringify({ ok: true, email: EMAIL, password: PASSWORD, user_id: user.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
