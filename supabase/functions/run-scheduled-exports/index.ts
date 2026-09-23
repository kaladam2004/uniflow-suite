import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import * as XLSX from "https://esm.sh/xlsx@0.18.5";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// The cron secret lives only in the CRON_SECRET project secret — never as a
// literal in the source tree.


function nextRunFor(frequency: string): string {
  const d = new Date();
  if (frequency === "daily") d.setDate(d.getDate() + 1);
  else if (frequency === "weekly") d.setDate(d.getDate() + 7);
  else if (frequency === "monthly") d.setMonth(d.getMonth() + 1);
  else d.setDate(d.getDate() + 1);
  return d.toISOString();
}

function csvOf(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const keys = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    let s = typeof v === "object" ? JSON.stringify(v) : String(v);
    // Neutralise spreadsheet formulas: a leading =, +, -, @, tab or CR makes
    // Excel/Sheets execute the cell when the export is opened.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(","), ...rows.map(r => keys.map(k => esc((r as Record<string, unknown>)[k])).join(","))].join("\n");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const secretHeader = req.headers.get("x-cron-secret");
  const expected = Deno.env.get("CRON_SECRET");
  if (!expected || !secretHeader || secretHeader !== expected) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(SUPABASE_URL, SERVICE_KEY);

  const { data: due, error: dueErr } = await admin
    .from("data_export_schedules")
    .select("*")
    .eq("is_active", true)
    .lte("next_run_at", new Date().toISOString());

  if (dueErr) {
    return new Response(JSON.stringify({ error: dueErr.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const results: Record<string, unknown>[] = [];

  for (const sched of due ?? []) {
    try {
      const datasetKeys: string[] = sched.dataset_keys ?? [];
      let totalRows = 0;
      const zip: Record<string, Uint8Array | string> = {};

      for (const key of datasetKeys) {
        const { data: rows, error: rowsErr } = await admin.from(key).select("*").limit(20000);
        if (rowsErr) continue;
        const r = rows ?? [];
        totalRows += r.length;

        if (sched.format === "csv") {
          zip[`${key}.csv`] = csvOf(r);
        } else if (sched.format === "json") {
          zip[`${key}.json`] = JSON.stringify(r, null, 2);
        } else {
          const wb = XLSX.utils.book_new();
          const ws = XLSX.utils.json_to_sheet(r);
          XLSX.utils.book_append_sheet(wb, ws, key.slice(0, 31) || "Sheet1");
          zip[`${key}.xlsx`] = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as Uint8Array;
        }
      }

      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      let uploadPath: string;
      let uploadBytes: Uint8Array;
      let contentType: string;

      if (datasetKeys.length === 1) {
        const only = Object.values(zip)[0];
        uploadPath = `scheduled/${sched.id}/${stamp}.${sched.format}`;
        uploadBytes = typeof only === "string" ? new TextEncoder().encode(only) : only;
        contentType = sched.format === "csv" ? "text/csv" : sched.format === "json" ? "application/json" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      } else {
        // Deno's edge runtime has no bundled zip lib; store as a single JSON bundle keyed by dataset for multi-dataset schedules.
        const bundle: Record<string, unknown> = {};
        for (const [name, content] of Object.entries(zip)) {
          bundle[name] = typeof content === "string" ? content : Array.from(content);
        }
        uploadPath = `scheduled/${sched.id}/${stamp}.json`;
        uploadBytes = new TextEncoder().encode(JSON.stringify(bundle));
        contentType = "application/json";
      }

      const { error: upErr } = await admin.storage.from("data-exchange").upload(uploadPath, uploadBytes, { contentType, upsert: true });
      if (upErr) throw upErr;

      await admin.from("data_export_jobs").insert({
        dataset_keys: datasetKeys, mode: "scheduled", format: sched.format,
        row_count: totalRows, size_bytes: uploadBytes.byteLength, status: "completed",
        storage_path: uploadPath, completed_at: new Date().toISOString(),
      });

      await admin.from("data_export_schedules").update({
        last_run_at: new Date().toISOString(), next_run_at: nextRunFor(sched.frequency),
      }).eq("id", sched.id);

      results.push({ schedule_id: sched.id, status: "ok", rows: totalRows });
    } catch (err) {
      results.push({ schedule_id: sched.id, status: "error", message: err instanceof Error ? err.message : String(err) });
    }
  }

  return new Response(JSON.stringify({ processed: (due ?? []).length, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
