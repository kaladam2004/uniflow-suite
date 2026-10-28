import os
import glob
import re
import sys
import psycopg2
from urllib.parse import urlparse

BOOTSTRAP_SQL = """
-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
DO $$
BEGIN
    CREATE EXTENSION IF NOT EXISTS "vector";
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'vector extension not available yet, creating placeholder type';
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vector') THEN
        CREATE DOMAIN vector AS float4[];
    END IF;
END $$;

DO $$ BEGIN
  CREATE TYPE public.order_type AS ENUM (
    'admission','expulsion','transfer','academic_leave','graduation','reinstatement',
    'enroll','expel','reinstate','graduate','other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Compatibility auth schema
CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID,
    aud TEXT DEFAULT 'authenticated',
    role TEXT DEFAULT 'authenticated',
    email TEXT UNIQUE,
    encrypted_password TEXT,
    email_confirmed_at TIMESTAMPTZ,
    invited_at TIMESTAMPTZ,
    confirmation_token TEXT,
    confirmation_sent_at TEXT,
    recovery_token TEXT,
    recovery_sent_at TEXT,
    email_change_token_new TEXT,
    email_change TEXT,
    email_change_sent_at TEXT,
    last_sign_in_at TIMESTAMPTZ,
    raw_app_meta_data JSONB DEFAULT '{}'::jsonb,
    raw_user_meta_data JSONB DEFAULT '{}'::jsonb,
    is_super_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    phone TEXT,
    phone_confirmed_at TIMESTAMPTZ,
    phone_change TEXT,
    phone_change_token TEXT,
    phone_change_sent_at TEXT,
    confirmed_at TIMESTAMPTZ,
    email_change_token_current TEXT,
    email_change_confirm_status SMALLINT,
    banned_until TEXT,
    reauthentication_token TEXT,
    reauthentication_sent_at TEXT,
    is_sso_user BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

-- auth.uid() function
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$ LANGUAGE sql STABLE;

-- auth.jwt() function
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb AS $$
  SELECT COALESCE(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
$$ LANGUAGE sql STABLE;

-- auth.role() function
CREATE OR REPLACE FUNCTION auth.role() RETURNS text AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
    'authenticated'
  );
$$ LANGUAGE sql STABLE;

-- 2. Compatibility storage schema
CREATE SCHEMA IF NOT EXISTS storage;

CREATE TABLE IF NOT EXISTS storage.buckets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    owner UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    public BOOLEAN DEFAULT false,
    avif_autodetection BOOLEAN DEFAULT false,
    file_size_limit BIGINT,
    allowed_mime_types TEXT[],
    owner_id TEXT
);

CREATE TABLE IF NOT EXISTS storage.objects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bucket_id TEXT REFERENCES storage.buckets(id),
    name TEXT,
    owner UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    last_accessed_at TIMESTAMPTZ DEFAULT now(),
    metadata JSONB,
    path_tokens TEXT[] GENERATED ALWAYS AS (string_to_array(name, '/')) STORED,
    version TEXT,
    owner_id TEXT,
    user_metadata JSONB
);

CREATE OR REPLACE FUNCTION storage.foldername(name text)
RETURNS text[] LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  RETURN string_to_array(name, '/');
END;
$$;

CREATE OR REPLACE FUNCTION storage.filename(name text)
RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  RETURN split_part(name, '/', -1);
END;
$$;

CREATE OR REPLACE FUNCTION storage.extension(name text)
RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  RETURN split_part(name, '.', -1);
END;
$$;

-- 3. Compatibility cron & net schemas
CREATE SCHEMA IF NOT EXISTS cron;

CREATE TABLE IF NOT EXISTS cron.job (
    jobid BIGSERIAL PRIMARY KEY,
    schedule TEXT NOT NULL,
    command TEXT NOT NULL,
    nodename TEXT DEFAULT 'localhost',
    nodeport INTEGER DEFAULT 5432,
    database TEXT DEFAULT current_database(),
    username TEXT DEFAULT CURRENT_USER,
    active BOOLEAN DEFAULT true,
    jobname TEXT UNIQUE
);

CREATE OR REPLACE FUNCTION cron.schedule(name text, schedule text, command text) RETURNS bigint AS $$
  INSERT INTO cron.job (jobname, schedule, command) VALUES (name, schedule, command)
  ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command
  RETURNING jobid;
$$ LANGUAGE sql;

CREATE OR REPLACE FUNCTION cron.unschedule(name text) RETURNS boolean AS $$
  DELETE FROM cron.job WHERE jobname = name;
  SELECT true;
$$ LANGUAGE sql;

CREATE SCHEMA IF NOT EXISTS net;

CREATE OR REPLACE FUNCTION net.http_post(
    url text,
    body jsonb DEFAULT '{}'::jsonb,
    params jsonb DEFAULT '{}'::jsonb,
    headers jsonb DEFAULT '{}'::jsonb,
    timeout_milliseconds integer DEFAULT 1000
) RETURNS bigint AS $$
  SELECT 1::bigint;
$$ LANGUAGE sql;

-- Publication for Supabase realtime compatibility
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END $$;

-- Migration history tracker
CREATE TABLE IF NOT EXISTS public._migrations_applied (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ DEFAULT now()
);
"""


def get_db_connection():
    db_url = os.getenv("DIRECT_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not db_url:
        db_url = "postgresql://postgres:postgres@localhost:5432/smart_ums"
    
    # Strip asyncpg prefix if present
    db_url = db_url.replace("postgresql+asyncpg://", "postgresql://")
    return psycopg2.connect(db_url)


def sanitize_sql(sql: str, filename: str = "") -> str:
    """
    Remove or replace Supabase cloud-specific calls that would fail on native Postgres
    without affecting business logic or RLS policies, and ensure idempotency.
    """
    # Disable failing extensions if not installed in host PG
    sql = re.sub(r'CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+["\']?(?:pg_net|pg_cron)["\']?\s*;?', '-- [disabled supabase extension]', sql, flags=re.IGNORECASE)

    # Make top-level CREATE TYPE AS ENUM idempotent: wrap in DO $$ ... EXCEPTION WHEN duplicate_object
    def enum_sub(match):
        name = match.group(1)
        vals = match.group(2)
        return f"DO $$ BEGIN\n  CREATE TYPE public.{name} AS ENUM ({vals});\nEXCEPTION WHEN duplicate_object THEN NULL;\nEND $$;"

    sql = re.sub(
        r'^CREATE\s+TYPE\s+(?:public\.)?(\w+)\s+AS\s+ENUM\s*\(([^;]+?)\)\s*;',
        enum_sub,
        sql,
        flags=re.MULTILINE | re.IGNORECASE,
    )

    # Make top-level CREATE TABLE idempotent
    sql = re.sub(
        r'^\s*CREATE\s+TABLE\s+(?!IF\s+NOT\s+EXISTS\b)',
        'CREATE TABLE IF NOT EXISTS ',
        sql,
        flags=re.MULTILINE | re.IGNORECASE,
    )

    # Make top-level CREATE INDEX idempotent
    sql = re.sub(
        r'^\s*CREATE\s+(UNIQUE\s+)?INDEX\s+(?!IF\s+NOT\s+EXISTS\b)',
        lambda m: f"CREATE {m.group(1) or ''}INDEX IF NOT EXISTS ",
        sql,
        flags=re.MULTILINE | re.IGNORECASE,
    )

    # Make ADD COLUMN idempotent
    sql = re.sub(r'\bADD\s+COLUMN\s+(?!IF\s+NOT\s+EXISTS\b)', 'ADD COLUMN IF NOT EXISTS ', sql, flags=re.IGNORECASE)

    # Make top-level CREATE POLICY idempotent: prepend DROP POLICY IF EXISTS
    def drop_policy_sub(match):
        policy_name = match.group(1)
        table_name = match.group(2).strip()
        return f"DROP POLICY IF EXISTS {policy_name} ON {table_name};\n{match.group(0)}"

    sql = re.sub(
        r'^\s*CREATE\s+POLICY\s+("[^"]+"|[a-zA-Z0-9_]+)\s+ON\s+([a-zA-Z0-9_.]+)',
        drop_policy_sub,
        sql,
        flags=re.MULTILINE | re.IGNORECASE,
    )

    # Make top-level CREATE TRIGGER idempotent: prepend DROP TRIGGER IF EXISTS
    def drop_trigger_sub(match):
        trg_name = match.group(1)
        tbl_name = match.group(2).strip()
        return f"DROP TRIGGER IF EXISTS {trg_name} ON {tbl_name};\n{match.group(0)}"

    sql = re.sub(
        r'^\s*CREATE\s+TRIGGER\s+(\w+)\s+(?:BEFORE|AFTER|INSTEAD\s+OF)[\s\S]+?\s+ON\s+([\w.]+)',
        drop_trigger_sub,
        sql,
        flags=re.MULTILINE | re.IGNORECASE,
    )

    # In migration 20260422000001, drop the previous empty chat_messages placeholder so the AI chat_messages table can be created
    if 'CREATE TABLE IF NOT EXISTS public.chat_messages (' in sql and 'session_id UUID' in sql:
        sql = sql.replace(
            'CREATE TABLE IF NOT EXISTS public.chat_messages (',
            'DROP TABLE IF EXISTS public.chat_messages CASCADE;\nCREATE TABLE IF NOT EXISTS public.chat_messages (',
        )

    # In migrations using ON CONFLICT (user_id, role), ensure unique index exists on user_roles
    if 'ON CONFLICT (user_id, role)' in sql:
        sql = "CREATE UNIQUE INDEX IF NOT EXISTS idx_user_roles_user_id_role ON public.user_roles (user_id, role);\n" + sql

    # In migration 20260428100000, time_slots check constraint (1..10) must be widened for 12 slots
    if 'TRUNCATE public.time_slots CASCADE;' in sql:
        sql = sql.replace(
            'TRUNCATE public.time_slots CASCADE;',
            'ALTER TABLE public.time_slots DROP CONSTRAINT IF EXISTS time_slots_slot_number_check;\nALTER TABLE public.time_slots ADD CONSTRAINT time_slots_slot_number_check CHECK (slot_number BETWEEN 1 AND 20);\nTRUNCATE public.time_slots CASCADE;',
        )

    # In migrations referencing books.is_published, ensure the column exists
    if 'is_published' in sql and ('books' in sql or 'book_chunks' in sql):
        sql = "ALTER TABLE IF EXISTS public.books ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT true;\n" + sql

    # In migrations referencing tests.created_by, ensure column exists
    if 'tests' in sql and 'created_by' in sql:
        patch = """DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tests') THEN
    ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS created_by UUID;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'tests' AND column_name = 'teacher_id') THEN
      UPDATE public.tests SET created_by = teacher_id WHERE created_by IS NULL;
    END IF;
  END IF;
END $$;
"""
        sql = patch + sql

    # In migration 20260708000002, EXECUTE ... USING VARIADIC is invalid PL/pgSQL syntax; use %L / quote_nullable
    if 'USING VARIADIC v_match_vals;' in sql:
        sql = sql.replace(
            "(SELECT string_agg(format('%I = $%s', c, ord), ' AND ')\n           FROM unnest(v_match_cols) WITH ORDINALITY AS u(c, ord))\n        ) INTO v_existing_id USING VARIADIC v_match_vals;",
            "(SELECT string_agg(format('%I = %L', c, val), ' AND ')\n           FROM unnest(v_match_cols, v_match_vals) AS u(c, val))\n        ) INTO v_existing_id;",
        )
        sql = sql.replace(
            "(SELECT string_agg(format('%I = $%s', c, ord), ', ')\n             FROM unnest(v_ins_cols) WITH ORDINALITY AS u(c, ord)),\n            array_length(v_ins_cols, 1) + 1\n          ) USING VARIADIC (v_ins_vals || ARRAY[v_existing_id::text]);",
            "(SELECT string_agg(format('%I = %L', c, val), ', ')\n             FROM unnest(v_ins_cols, v_ins_vals) AS u(c, val)),\n            v_existing_id\n          );",
        )
        sql = sql.replace(
            "(SELECT string_agg(format('$%s', ord), ', ') FROM unnest(v_ins_cols) WITH ORDINALITY AS u(c, ord))\n          ) INTO v_new_id USING VARIADIC v_ins_vals;",
            "(SELECT string_agg(quote_nullable(val), ', ') FROM unnest(v_ins_vals) val)\n          ) INTO v_new_id;",
        )

    # In migrations touching student_orders, ensure column is named order_type and has issued_by/issued_at
    if 'student_orders' in sql and ('order_type' in sql or 'issued_by' in sql):
        patch = """DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_orders') THEN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'student_orders' AND column_name = 'type') THEN
      ALTER TABLE public.student_orders RENAME COLUMN type TO order_type;
    END IF;
    ALTER TABLE public.student_orders ADD COLUMN IF NOT EXISTS issued_by UUID;
    ALTER TABLE public.student_orders ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ;
  END IF;
END $$;
"""
        sql = patch + sql

    # In migration 20260713000001 (student_orders_demo_seed), only insert if referenced demo students exist
    if 'IF NOT EXISTS (SELECT 1 FROM public.student_orders LIMIT 1) THEN' in sql and 'Ф-2025/001' in sql:
        sql = sql.replace(
            'IF NOT EXISTS (SELECT 1 FROM public.student_orders LIMIT 1) THEN',
            "IF NOT EXISTS (SELECT 1 FROM public.student_orders LIMIT 1) AND EXISTS (SELECT 1 FROM public.students WHERE id = 'b2c17172-52f2-45b3-9b59-3791600ed7a8') THEN",
        )

    # In migration 20260905090000, idempotent scheduling_rules global default insert
    if 'INSERT INTO public.scheduling_rules (faculty_id) VALUES (NULL);' in sql:
        sql = sql.replace(
            'INSERT INTO public.scheduling_rules (faculty_id) VALUES (NULL);',
            'INSERT INTO public.scheduling_rules (faculty_id) SELECT NULL WHERE NOT EXISTS (SELECT 1 FROM public.scheduling_rules WHERE faculty_id IS NULL);',
        )

    # In migration 20260906090000 (group_schedule_configs seeds), only insert if group and semester exist
    if 'group_schedule_configs' in sql and 'VALUES' in sql:
        def group_cfg_sub(m):
            cols = m.group(1)
            vals = m.group(2)
            uuids = re.findall(r"'([0-9a-fA-F-]{36})'", vals)
            if len(uuids) >= 2:
                gid, sid = uuids[0], uuids[1]
                return f"INSERT INTO public.group_schedule_configs {cols} SELECT {vals} WHERE EXISTS (SELECT 1 FROM public.groups WHERE id = '{gid}') AND EXISTS (SELECT 1 FROM public.semesters WHERE id = '{sid}') {m.group(3)}"
            return m.group(0)

        sql = re.sub(
            r'INSERT\s+INTO\s+public\.group_schedule_configs\s*(\([^)]+\))\s*VALUES\s*\(([^;]+?)\)\s*(ON\s+CONFLICT)',
            group_cfg_sub,
            sql,
            flags=re.IGNORECASE,
        )

    # In migration 20260907150000 (teacher1_syllabus_content), only run if referenced syllabi exist
    if 'c31dc2ed-8f7f-4261-ba62-47945e44fccc' in sql and 'syllabus_topics' in sql:
        inner = sql.replace('BEGIN;', '').replace('COMMIT;', '')
        sql = f"""DO $syllabus_guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.syllabi WHERE id = 'c31dc2ed-8f7f-4261-ba62-47945e44fccc') THEN
{inner}
  END IF;
END $syllabus_guard$;"""

    # Guard demo seeds for student1 if student1 user/profile does not exist in DB
    if 'student1' in filename or '3010e6e4-291f-4e5b-bdde-3cfa959f9ac8' in sql or 'f1973751-11a5-46df-8366-f23f3f6c1c33' in sql:
        inner = sql.replace('BEGIN;', '').replace('COMMIT;', '')
        sql = f"""DO $student1_guard$
BEGIN
  IF EXISTS (SELECT 1 FROM auth.users WHERE id = '3010e6e4-291f-4e5b-bdde-3cfa959f9ac8') THEN
{inner}
  END IF;
END $student1_guard$;"""

    # In migration 20260909060000 (groups_shift_column), convert groups.shift from smallint if needed
    if 'groups_shift_column' in filename or ('groups' in sql and 'public.study_shift' in sql):
        patch = """DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'groups' AND column_name = 'shift' AND data_type != 'USER-DEFINED') THEN
    ALTER TABLE public.groups DROP CONSTRAINT IF EXISTS groups_shift_check;
    ALTER TABLE public.groups ALTER COLUMN shift DROP DEFAULT;
    ALTER TABLE public.groups ALTER COLUMN shift TYPE public.study_shift USING (CASE WHEN shift = 2 THEN 'shift2'::public.study_shift ELSE 'shift1'::public.study_shift END);
    ALTER TABLE public.groups ALTER COLUMN shift SET DEFAULT 'shift1'::public.study_shift;
  END IF;
END $$;
"""
        sql = patch + sql

    # In migration 20260909160000 (auto_archive_on_student_status_change), ensure archive_type column exists
    if 'archive_records' in sql and 'archive_type' in sql:
        sql = "ALTER TABLE IF EXISTS public.archive_records ADD COLUMN IF NOT EXISTS archive_type TEXT;\n" + sql

    # In migration 20260504151500, replace the DO $$ block for payment_date backfill with safe statements
    if 'dorm_payment_logs' in sql and 'payment_date' in sql and 'copy paid_at' in sql:
        sql = re.sub(
            r'ALTER TABLE public\.dorm_payment_logs ADD COLUMN IF NOT EXISTS payment_date DATE;\s*DO \$\$[\s\S]*?END \$\$;',
            '''ALTER TABLE public.dorm_payment_logs ADD COLUMN IF NOT EXISTS payment_date DATE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'dorm_payment_logs' AND column_name = 'paid_at') THEN
    EXECUTE 'UPDATE public.dorm_payment_logs SET payment_date = paid_at WHERE payment_date IS NULL';
  END IF;
  EXECUTE 'UPDATE public.dorm_payment_logs SET payment_date = CURRENT_DATE WHERE payment_date IS NULL';
END $$;''',
            sql
        )

    # In migration 20260905090000, ensure group_schedule_configs_curriculum_pair_check is idempotent
    if 'ADD CONSTRAINT group_schedule_configs_curriculum_pair_check' in sql:
        sql = sql.replace(
            'ADD CONSTRAINT group_schedule_configs_curriculum_pair_check',
            'DROP CONSTRAINT IF EXISTS group_schedule_configs_curriculum_pair_check;\nALTER TABLE public.group_schedule_configs ADD CONSTRAINT group_schedule_configs_curriculum_pair_check',
        )

    return sql
















def run_migrations():
    print("=" * 60)
    print("Smart UMS — Database Migration Runner")
    print("=" * 60)

    conn = get_db_connection()
    conn.autocommit = True
    cursor = conn.cursor()

    print("[1/3] Applying compatibility bootstrap schema (auth, storage, cron, net)...")
    cursor.execute(BOOTSTRAP_SQL)
    enums_path = os.path.join(os.path.dirname(__file__), "_enums_bootstrap.sql")
    if os.path.exists(enums_path):
        with open(enums_path, "r", encoding="utf-8") as ef:
            cursor.execute(ef.read())
    print("      ✓ Bootstrap schemas, enums, and shims installed.")

    # Find migration files
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    migrations_dir = os.path.join(repo_root, "supabase", "migrations")
    migration_files = sorted(glob.glob(os.path.join(migrations_dir, "*.sql")))

    print(f"[2/3] Found {len(migration_files)} migration files in {migrations_dir}")

    # Fetch applied migrations
    cursor.execute("SELECT name FROM public._migrations_applied;")
    applied = set(row[0] for row in cursor.fetchall())

    conn.autocommit = False
    new_applied = 0

    for idx, filepath in enumerate(migration_files, 1):
        filename = os.path.basename(filepath)
        if filename in applied:
            continue

        print(f"      [{idx:03d}/{len(migration_files)}] Applying {filename}...")
        with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
            raw_sql = f.read()

        if "TEMPLATE — DO NOT RUN AS-IS" in raw_sql or "<student1>" in raw_sql:
            print(f"      [SKIP TEMPLATE] {filename} (unfilled template)")
            cursor.execute(
                "INSERT INTO public._migrations_applied (name) VALUES (%s) ON CONFLICT DO NOTHING;",
                (filename,),
            )
            conn.commit()
            continue

        sql = sanitize_sql(raw_sql, filename)
        try:
            cursor.execute(sql)
            cursor.execute(
                "INSERT INTO public._migrations_applied (name) VALUES (%s);",
                (filename,),
            )
            conn.commit()
            new_applied += 1
        except Exception as e:
            conn.rollback()
            print(f"      ✗ ERROR in {filename}: {e}")
            sys.exit(1)

    print(f"[3/3] Migration completed! Newly applied: {new_applied}, Already applied: {len(applied)}")
    cursor.close()
    conn.close()


if __name__ == "__main__":
    run_migrations()
