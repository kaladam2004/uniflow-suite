-- ════════════════════════════════════════════════════════════════════════
-- Security Center Tables  (idempotent — all IF NOT EXISTS)
-- ════════════════════════════════════════════════════════════════════════

-- ── 1. login_history ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.login_history (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  ip_address  TEXT,
  user_agent  TEXT,
  status      TEXT        NOT NULL DEFAULT 'success',  -- 'success' | 'failed' | 'blocked'
  country     TEXT,
  city        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS login_history_admin ON public.login_history;
CREATE POLICY login_history_admin ON public.login_history
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_login_history_user      ON public.login_history(user_id);
CREATE INDEX IF NOT EXISTS idx_login_history_ip        ON public.login_history(ip_address);
CREATE INDEX IF NOT EXISTS idx_login_history_created   ON public.login_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_login_history_status    ON public.login_history(status);

-- ── 2. security_events ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.security_events (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  type        TEXT        NOT NULL,  -- 'brute_force'|'priv_esc'|'night_login'|'anomaly'|'config_change'|'data_exfil'
  severity    TEXT        NOT NULL DEFAULT 'medium', -- 'critical'|'high'|'medium'|'low'
  actor_email TEXT,
  ip_address  TEXT,
  description TEXT        NOT NULL,
  details     JSONB,
  resolved    BOOLEAN     NOT NULL DEFAULT false,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS security_events_admin ON public.security_events;
CREATE POLICY security_events_admin ON public.security_events
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_sec_events_type     ON public.security_events(type);
CREATE INDEX IF NOT EXISTS idx_sec_events_severity ON public.security_events(severity);
CREATE INDEX IF NOT EXISTS idx_sec_events_resolved ON public.security_events(resolved);
CREATE INDEX IF NOT EXISTS idx_sec_events_created  ON public.security_events(created_at DESC);

-- ── 3. role_changes ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.role_changes (
  id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  changed_user_id    UUID         REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_user_email TEXT,
  old_role           TEXT,
  new_role           TEXT,
  action             TEXT         NOT NULL DEFAULT 'GRANT', -- 'GRANT' | 'REVOKE' | 'MODIFY'
  performed_by_id    UUID         REFERENCES auth.users(id) ON DELETE SET NULL,
  performed_by_email TEXT,
  reason             TEXT,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
ALTER TABLE public.role_changes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS role_changes_admin ON public.role_changes;
CREATE POLICY role_changes_admin ON public.role_changes
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_role_changes_user    ON public.role_changes(changed_user_id);
CREATE INDEX IF NOT EXISTS idx_role_changes_created ON public.role_changes(created_at DESC);

-- ── 4. ai_logs ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ai_logs (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email  TEXT,
  operation    TEXT        NOT NULL,  -- 'schedule_generate'|'ai_chat'|'syllabus_ai'|'quiz_ai'|...
  entity_type  TEXT,
  entity_id    UUID,
  model        TEXT,
  tokens_used  INTEGER,
  duration_ms  INTEGER,
  status       TEXT        NOT NULL DEFAULT 'success', -- 'success'|'failed'|'timeout'
  error_msg    TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_logs_admin ON public.ai_logs;
CREATE POLICY ai_logs_admin ON public.ai_logs
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_ai_logs_user    ON public.ai_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_created ON public.ai_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_logs_status  ON public.ai_logs(status);

-- ── 5. api_logs ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.api_logs (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  method      TEXT        NOT NULL,  -- GET|POST|PUT|DELETE|PATCH
  path        TEXT        NOT NULL,
  status_code INTEGER,
  duration_ms INTEGER,
  ip_address  TEXT,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.api_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api_logs_admin ON public.api_logs;
CREATE POLICY api_logs_admin ON public.api_logs
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_api_logs_user      ON public.api_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_api_logs_ip        ON public.api_logs(ip_address);
CREATE INDEX IF NOT EXISTS idx_api_logs_created   ON public.api_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_logs_status    ON public.api_logs(status_code);

-- ── 6. active_devices ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.active_devices (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_email TEXT,
  ip_address  TEXT,
  user_agent  TEXT,
  device_type TEXT        NOT NULL DEFAULT 'desktop', -- 'desktop'|'mobile'|'tablet'|'bot'
  browser     TEXT,
  os          TEXT,
  is_active   BOOLEAN     NOT NULL DEFAULT true,
  last_seen   TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.active_devices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS active_devices_admin ON public.active_devices;
CREATE POLICY active_devices_admin ON public.active_devices
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_active_devices_user    ON public.active_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_active_devices_ip      ON public.active_devices(ip_address);
CREATE INDEX IF NOT EXISTS idx_active_devices_active  ON public.active_devices(is_active);
CREATE INDEX IF NOT EXISTS idx_active_devices_seen    ON public.active_devices(last_seen DESC);

-- ── 7. user_sessions ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_email  TEXT,
  ip_address   TEXT,
  user_agent   TEXT,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at     TIMESTAMPTZ,
  is_active    BOOLEAN     NOT NULL DEFAULT true,
  events_count INTEGER     NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_sessions_admin ON public.user_sessions;
CREATE POLICY user_sessions_admin ON public.user_sessions
  FOR ALL TO authenticated
  USING  (public.current_user_is_super_admin())
  WITH CHECK (public.current_user_is_super_admin());
CREATE INDEX IF NOT EXISTS idx_user_sessions_user    ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active  ON public.user_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_created ON public.user_sessions(created_at DESC);

-- ════════════════════════════════════════════════════════════════════════
-- DEMO DATA GENERATOR  (callable via supabase.rpc)
-- ════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.generate_security_demo_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_emails TEXT[];
  v_email  TEXT;
  v_ips    TEXT[] := ARRAY[
    '192.168.1.100', '10.0.0.45', '172.16.0.88',
    '5.45.207.12',   '195.158.8.9', '91.234.56.78',
    '37.110.213.4',  '46.148.120.5'
  ];
  v_ip     TEXT;
  v_ua     TEXT[] := ARRAY[
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 Safari/605',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) AppleWebKit/605.1.15 Mobile/15E148',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124 Mobile'
  ];
  v_paths  TEXT[] := ARRAY[
    '/api/v1/users','/api/v1/students','/api/v1/schedule',
    '/api/v1/audit_logs','/api/v1/exams','/api/v1/grades',
    '/api/v1/reports','/api/v1/auth/session'
  ];
  v_methods TEXT[] := ARRAY['GET','GET','GET','POST','PUT','DELETE','GET','PATCH'];
  v_ai_ops  TEXT[] := ARRAY[
    'schedule_generate','ai_chat','syllabus_ai','quiz_generate',
    'grade_predict','attendance_analyze','report_generate'
  ];
  v_models  TEXT[] := ARRAY['claude-sonnet-4-6','claude-haiku-4-5','gpt-4o'];
  v_roles   TEXT[] := ARRAY['teacher','student','dean','vice_dean','head_of_department'];
  i         INT;
  v_ts      TIMESTAMPTZ;
  v_count   jsonb := '{}'::jsonb;
BEGIN
  -- Pull real emails from profiles (up to 6)
  SELECT array_agg(email)
  INTO   v_emails
  FROM   (SELECT email FROM public.profiles WHERE email IS NOT NULL AND deleted_at IS NULL LIMIT 6) sub;

  IF v_emails IS NULL OR array_length(v_emails, 1) = 0 THEN
    v_emails := ARRAY[
      'admin@smartums.tj', 'teacher@smartums.tj', 'dean@smartums.tj',
      'student@smartums.tj', 'rector@smartums.tj', 'hod@smartums.tj'
    ];
  END IF;

  -- ── login_history: 30 rows ──────────────────────────────────────────
  FOR i IN 1..30 LOOP
    v_email := v_emails[1 + ((i-1) % array_length(v_emails, 1))];
    v_ip    := v_ips   [1 + ((i-1) % array_length(v_ips,    1))];
    v_ts    := now() - (random() * interval '48 hours');
    INSERT INTO public.login_history (actor_email, ip_address, user_agent, status, country, city, created_at)
    VALUES (
      v_email, v_ip,
      v_ua[1 + ((i-1) % 4)],
      CASE WHEN i % 6 = 0 THEN 'failed'
           WHEN i % 9 = 0 THEN 'blocked'
           ELSE 'success' END,
      CASE WHEN i % 3 = 0 THEN 'Тоҷикистон' ELSE 'Россия' END,
      CASE WHEN i % 3 = 0 THEN 'Душанбе' ELSE 'Маскав' END,
      v_ts
    );
  END LOOP;
  v_count := v_count || '{"login_history": 30}';

  -- ── security_events: 8 rows ─────────────────────────────────────────
  INSERT INTO public.security_events (type, severity, actor_email, ip_address, description, details, resolved, created_at)
  VALUES
    ('brute_force',   'critical', v_emails[1], '5.45.207.12',
     '5.45.207.12 — 9 кӯшиши ноком дар 5 дақиқа',
     '{"attempts":9,"window_min":5}'::jsonb, false, now() - interval '2 hours'),
    ('priv_esc',      'high',     v_emails[2], '192.168.1.100',
     'Нақши teacher → dean бидуни тасдиқ таъин шуд',
     '{"old_role":"teacher","new_role":"dean"}'::jsonb, false, now() - interval '5 hours'),
    ('night_login',   'high',     v_emails[3], '10.0.0.45',
     'Вуруд дар соати 03:17 — ғайримуқаррарӣ',
     '{"hour":3,"minute":17}'::jsonb, false, now() - interval '8 hours'),
    ('anomaly',       'medium',   v_emails[4], '91.234.56.78',
     'Корбар 47 DELETE-амал дар 10 дақиқа иҷро кард',
     '{"count":47,"window_min":10}'::jsonb, false, now() - interval '12 hours'),
    ('config_change', 'medium',   v_emails[5], '172.16.0.88',
     'Танзимоти системаи мониторинг тағйир ёфт',
     NULL, true, now() - interval '1 day'),
    ('data_exfil',    'critical', v_emails[1], '195.158.8.9',
     'Зиёд аз 500 MB маълумот содир шуд',
     '{"size_mb":523}'::jsonb, false, now() - interval '3 hours'),
    ('brute_force',   'high',     NULL, '37.110.213.4',
     '37.110.213.4 — 6 кӯшиши ноком аз корбари номаълум',
     '{"attempts":6}'::jsonb, false, now() - interval '6 hours'),
    ('anomaly',       'low',      v_emails[2], '46.148.120.5',
     'Вуруд аз кишвари нав (Россия)',
     '{"country":"Россия","usual_country":"Тоҷикистон"}'::jsonb, true, now() - interval '2 days')
  ON CONFLICT DO NOTHING;
  v_count := v_count || '{"security_events": 8}';

  -- ── role_changes: 10 rows ────────────────────────────────────────────
  FOR i IN 1..10 LOOP
    v_email := v_emails[1 + ((i-1) % array_length(v_emails, 1))];
    v_ts    := now() - (random() * interval '72 hours');
    INSERT INTO public.role_changes
      (changed_user_email, old_role, new_role, action, performed_by_email, reason, created_at)
    VALUES (
      v_email,
      v_roles[1 + ((i-1) % array_length(v_roles, 1))],
      v_roles[1 + (i     % array_length(v_roles, 1))],
      CASE WHEN i % 3 = 0 THEN 'REVOKE' ELSE 'GRANT' END,
      v_emails[array_length(v_emails, 1)],
      CASE WHEN i % 3 = 0 THEN 'Академик сол хотима ёфт'
           WHEN i % 2 = 0 THEN 'Кормандро иваз кардан'
           ELSE 'Нақши нав таъин шуд' END,
      v_ts
    );
  END LOOP;
  v_count := v_count || '{"role_changes": 10}';

  -- ── ai_logs: 20 rows ─────────────────────────────────────────────────
  FOR i IN 1..20 LOOP
    v_email := v_emails[1 + ((i-1) % array_length(v_emails, 1))];
    v_ts    := now() - (random() * interval '48 hours');
    INSERT INTO public.ai_logs
      (actor_email, operation, entity_type, model, tokens_used, duration_ms, status, created_at)
    VALUES (
      v_email,
      v_ai_ops[1 + ((i-1) % array_length(v_ai_ops, 1))],
      CASE WHEN i % 3 = 0 THEN 'schedule' WHEN i % 3 = 1 THEN 'syllabus' ELSE 'quiz' END,
      v_models[1 + ((i-1) % array_length(v_models, 1))],
      500 + (random() * 3000)::int,
      200 + (random() * 4000)::int,
      CASE WHEN i % 8 = 0 THEN 'failed' ELSE 'success' END,
      v_ts
    );
  END LOOP;
  v_count := v_count || '{"ai_logs": 20}';

  -- ── api_logs: 40 rows ────────────────────────────────────────────────
  FOR i IN 1..40 LOOP
    v_email := v_emails[1 + ((i-1) % array_length(v_emails, 1))];
    v_ip    := v_ips   [1 + ((i-1) % array_length(v_ips,    1))];
    v_ts    := now() - (random() * interval '24 hours');
    INSERT INTO public.api_logs
      (actor_email, method, path, status_code, duration_ms, ip_address, user_agent, created_at)
    VALUES (
      v_email,
      v_methods[1 + ((i-1) % array_length(v_methods, 1))],
      v_paths  [1 + ((i-1) % array_length(v_paths,   1))],
      CASE WHEN i % 10 = 0 THEN 500
           WHEN i % 7  = 0 THEN 403
           WHEN i % 5  = 0 THEN 404
           ELSE 200 END,
      10 + (random() * 800)::int,
      v_ip,
      v_ua[1 + ((i-1) % 4)],
      v_ts
    );
  END LOOP;
  v_count := v_count || '{"api_logs": 40}';

  -- ── active_devices: 12 rows ──────────────────────────────────────────
  FOR i IN 1..12 LOOP
    v_email := v_emails[1 + ((i-1) % array_length(v_emails, 1))];
    v_ip    := v_ips   [1 + ((i-1) % array_length(v_ips,    1))];
    INSERT INTO public.active_devices
      (actor_email, ip_address, user_agent, device_type, browser, os, is_active, last_seen, created_at)
    VALUES (
      v_email, v_ip,
      v_ua[1 + ((i-1) % 4)],
      CASE WHEN i % 3 = 0 THEN 'mobile' WHEN i % 4 = 0 THEN 'tablet' ELSE 'desktop' END,
      CASE WHEN i % 2 = 0 THEN 'Chrome' ELSE 'Safari' END,
      CASE WHEN i % 3 = 0 THEN 'iOS' WHEN i % 3 = 1 THEN 'Android' ELSE 'Windows' END,
      i % 4 != 0,
      now() - (random() * interval '12 hours'),
      now() - (random() * interval '30 days')
    )
    ON CONFLICT DO NOTHING;
  END LOOP;
  v_count := v_count || '{"active_devices": 12}';

  -- ── user_sessions: 15 rows ───────────────────────────────────────────
  FOR i IN 1..15 LOOP
    v_email := v_emails[1 + ((i-1) % array_length(v_emails, 1))];
    v_ip    := v_ips   [1 + ((i-1) % array_length(v_ips,    1))];
    v_ts    := now() - (random() * interval '24 hours');
    INSERT INTO public.user_sessions
      (actor_email, ip_address, user_agent, started_at, ended_at, is_active, events_count, created_at)
    VALUES (
      v_email, v_ip,
      v_ua[1 + ((i-1) % 4)],
      v_ts,
      CASE WHEN i % 4 = 0 THEN NULL ELSE v_ts + (random() * interval '4 hours') END,
      i % 4 = 0,
      5 + (random() * 120)::int,
      v_ts
    );
  END LOOP;
  v_count := v_count || '{"user_sessions": 15}';

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.generate_security_demo_data() TO authenticated;
