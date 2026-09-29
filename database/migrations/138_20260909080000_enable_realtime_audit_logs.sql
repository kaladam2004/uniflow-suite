-- CRITICAL FIX: the only Realtime feature in the codebase (live audit-feed
-- on SuperAdminDashboard.tsx:190-200, subscribing to postgres_changes
-- INSERT on public.audit_logs) was structurally broken — no migration ever
-- added ANY table to the supabase_realtime publication (confirmed by grep:
-- zero hits for "ALTER PUBLICATION supabase_realtime" across
-- supabase/migrations/). Live websocket test confirmed the exact failure:
-- the channel join is accepted, then the server immediately replies
-- {"event":"system","status":"error","message":"Unable to subscribe to
-- changes with given parameters. Please check Realtime is enabled..."}.
--
-- This adds audit_logs to the publication so Postgres actually streams its
-- INSERTs over logical replication to Realtime. Default REPLICA IDENTITY
-- (primary key only) is sufficient here since the frontend only listens for
-- INSERT events, not UPDATE/DELETE with full old-row payloads.
--
-- notifications is added too — SmartTopbar.tsx's unread-count badge was a
-- fetch-on-mount only (no interval, no subscription), so it could silently
-- go stale for the entire session (MAJOR gap in the same audit). Same
-- migration since it's the identical root cause (table never published).

ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
