-- CRITICAL FIX: "Security Center" (AuditLogsPage.tsx) presented fabricated
-- data as if it were real telemetry. `generate_security_demo_data()`
-- (20260707000002) inserted fake IPs, fake user-agents, fake "brute force"/
-- "privilege escalation" narratives, and fake AI model names
-- (claude-sonnet-4-6, claude-haiku-4-5, gpt-4o — none of which this
-- codebase's real provider chain — Gemini direct / GROQ — ever produces)
-- into login_history, security_events, role_changes, active_devices,
-- user_sessions, api_logs, and ai_logs. It was also GRANT EXECUTE TO
-- authenticated, so any logged-in user (not just super_admin) could call it
-- directly and pollute the security tables.
--
-- Confirmed via a full grep of supabase/functions and src/: NOTHING else in
-- this codebase ever writes to login_history, security_events,
-- role_changes, active_devices, user_sessions, or api_logs — every row in
-- those 6 tables is fake. ai_logs is different: it has 303 genuinely real
-- rows (real AI feature usage, real models) alongside exactly 20 fake rows
-- the generator inserted — identified precisely by its fake model names,
-- which never occur in any real row.
--
-- This migration removes the generator function entirely (so it can never
-- be re-triggered, from the UI or directly via RPC) and deletes every row
-- it ever produced. AuditLogsPage.tsx's "Generate Demo Data" button was
-- removed in the same commit as this migration — after this runs, every
-- one of those tables shows real telemetry only, or an honest empty state.

DROP FUNCTION IF EXISTS public.generate_security_demo_data();

TRUNCATE public.login_history;
TRUNCATE public.security_events;
TRUNCATE public.role_changes;
TRUNCATE public.active_devices;
TRUNCATE public.user_sessions;
TRUNCATE public.api_logs;

DELETE FROM public.ai_logs
WHERE model IN ('claude-sonnet-4-6', 'claude-haiku-4-5', 'gpt-4o');
