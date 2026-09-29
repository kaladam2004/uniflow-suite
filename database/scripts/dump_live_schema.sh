#!/bin/bash
# Captures the EXACT live schema of SMART UMS (the only 1:1 source for tables,
# policies, functions, triggers and indexes). Run once the backend is active.
# Usage: SUPABASE_DB_URL=postgres://... ./database/scripts/dump_live_schema.sh
set -euo pipefail
: "${SUPABASE_DB_URL:?set SUPABASE_DB_URL}"
OUT="$(dirname "$0")/../live_baseline"; mkdir -p "$OUT"
pg_dump "$SUPABASE_DB_URL" --schema-only --no-owner --no-privileges -n public -f "$OUT/public_schema.sql"
pg_dump "$SUPABASE_DB_URL" --schema-only --no-owner -n public --section=post-data -f "$OUT/post_data_indexes_fks_triggers.sql"
psql "$SUPABASE_DB_URL" -Atc "select format('%s|%s|%s', schemaname, tablename, policyname) from pg_policies where schemaname in ('public','storage') order by 1" > "$OUT/policies_list.txt"
echo "Live baseline written to $OUT"
