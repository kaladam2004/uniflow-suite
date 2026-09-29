#!/bin/bash
B=$(cat /tmp/pgbin); P="psql -h /tmp/pg -p 5499 -U postgres -q"
$P -c "drop database if exists replay with (force)" -c "create database replay" >/dev/null
$P -d replay -v ON_ERROR_STOP=1 -f /dev-server/database/00_platform_prerequisites.sql >/dev/null || exit 1
i=0; for f in $(ls /dev-server/supabase/migrations/2026*.sql | sort); do i=$((i+1))
  out=$(sed '/CREATE EXTENSION IF NOT EXISTS pg_net/Id' "$f" | $P -d replay -v ON_ERROR_STOP=1 --single-transaction 2>&1 >/dev/null)
  if [ $? -ne 0 ]; then echo "FAIL #$i $(basename $f)"; echo "$out" | head -5; fi
done; echo done $i
