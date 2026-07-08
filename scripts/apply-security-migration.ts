/**
 * Run this script ONCE to create security center tables in Supabase cloud.
 * Usage: npx tsx scripts/apply-security-migration.ts
 *
 * You need the SERVICE ROLE KEY from:
 * https://supabase.com/dashboard/project/nswmzmrfripnoaoktcus/settings/api
 *
 * Set it as env var: SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/apply-security-migration.ts
 */

import { readFileSync } from "fs";
import { join } from "path";
import { createClient } from "@supabase/supabase-js";

const PROJECT_URL = "https://nswmzmrfripnoaoktcus.supabase.co";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SERVICE_KEY) {
  console.error("\n❌  SUPABASE_SERVICE_ROLE_KEY env var нест.");
  console.error("   Онро аз https://supabase.com/dashboard/project/nswmzmrfripnoaoktcus/settings/api гиред.");
  console.error("   Баъд иҷро кунед:");
  console.error("   SUPABASE_SERVICE_ROLE_KEY=eyJ... npx tsx scripts/apply-security-migration.ts\n");
  process.exit(1);
}

const supabase = createClient(PROJECT_URL, SERVICE_KEY, {
  auth: { persistSession: false },
});

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20260707000002_security_center_tables.sql"),
  "utf-8"
);

async function main() {
  console.log("⏳  Ҷадвалҳои Security Center сохта истодааст...\n");

  // Split by statement terminator and run each statement
  // The simplest way: use the pg REST endpoint for raw SQL
  const res = await fetch(`${PROJECT_URL}/rest/v1/rpc/exec_sql`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SERVICE_KEY!,
      Authorization: `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!res.ok) {
    // Try direct pg connection via management API
    const mgmtRes = await fetch(
      `https://api.supabase.com/v1/projects/nswmzmrfripnoaoktcus/database/query`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SERVICE_KEY}`,
        },
        body: JSON.stringify({ query: sql }),
      }
    );
    if (!mgmtRes.ok) {
      const err = await mgmtRes.text();
      console.error("❌  Хатогӣ:", err.slice(0, 500));
      console.error("\n📋  SQL-ро дастӣ иҷро кунед:");
      console.error(`   https://supabase.com/dashboard/project/nswmzmrfripnoaoktcus/sql\n`);
      process.exit(1);
    }
  }

  console.log("✅  Ҷадвалҳо сохта шуданд!");
  console.log("\n🧪  Ҳоло маълумоти нишонӣ месозам...");

  const { data, error } = await supabase.rpc("generate_security_demo_data" as any);
  if (error) {
    console.error("⚠️   Demo data хатогӣ:", error.message);
  } else {
    console.log("✅  Demo data сохта шуд:", data);
  }

  console.log("\n🎉  Тайёр! Security Center-ро бознав кунед (Ctrl+R).\n");
}

main().catch(console.error);
