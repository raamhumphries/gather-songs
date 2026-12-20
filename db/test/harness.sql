-- ============================================================
-- GATHER SONGS — test harness: the Supabase parts, on plain Postgres
-- db/test/harness.sql  (v0.11.153 — D-6, approved 2026-12-20)
-- ============================================================
--
-- WHY THIS FILE EXISTS
--   `db/schema.sql` and the 37 migrations are written for Supabase, so
--   they lean on things Supabase provides and a bare `postgres:16` does
--   not: the `auth` and `storage` schemas, `auth.uid()`, the three
--   PostgREST roles. This file creates just enough of them for the real
--   SQL to apply unchanged — so the tests exercise the project's actual
--   policies, not a copy of them.
--
--   Run it FIRST, then `db/schema.sql`, then `db/mNNN_*.sql` in order.
--   Nothing here is ever applied to the live database.
--
-- THE ONE THING THAT MATTERS MOST
--   `auth.uid()` reads `request.jwt.claims`, exactly as Supabase's does.
--   That is the whole mechanism: PostgREST sets that GUC from the bearer
--   token on each request, every RLS policy calls `auth.uid()`, and so a
--   test "becomes" a member by setting one setting. If this function
--   diverges from Supabase's, every test built on it is measuring the
--   wrong thing — see `docs/design/rls-tests.md` §5, which says plainly
--   that this assumption is the limit of what these tests prove.
--
-- WHAT THIS IS NOT
--   Not a Supabase emulator. There is no GoTrue, no PostgREST, no
--   Realtime, no bucket storage. `storage.objects` is a table with the
--   columns the project's policies read, and nothing else.

-- ------------------------------------------------------------
-- Extensions the schema asks for
-- ------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------
-- The PostgREST roles
-- ------------------------------------------------------------
-- `GRANT ... TO anon` in schema.sql needs these to exist. NOLOGIN: the
-- test connects as the owner and switches with SET LOCAL ROLE.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- ------------------------------------------------------------
-- auth
-- ------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS auth;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

-- Only the columns the project actually reads: schema.sql's foreign keys
-- point at `id`, and handle_new_user() reads `email` and
-- `raw_user_meta_data`.
CREATE TABLE IF NOT EXISTS auth.users (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email              TEXT,
  raw_user_meta_data JSONB DEFAULT '{}'::JSONB,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The mechanism. Supabase's auth.uid() is this: the `sub` claim of the
-- request's JWT, which PostgREST puts in `request.jwt.claims`.
-- `true` as the second argument makes current_setting return NULL
-- instead of raising when the GUC is unset — that is the anonymous case,
-- and policies rely on `auth.uid() IS NULL` behaving that way.
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
  -- NULLIF on the SETTING, before the ::JSONB cast. A signed-out request
  -- leaves the GUC empty or unset, and '' is not valid JSON — casting it
  -- raises 22P02 and the query dies instead of answering "nobody", which
  -- is what every `auth.uid() IS NULL` branch in the policies expects.
  SELECT NULLIF(
    NULLIF(current_setting('request.jwt.claims', true), '')::JSONB ->> 'sub',
    ''
  )::UUID;
$$;

CREATE OR REPLACE FUNCTION auth.role()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::JSONB ->> 'role',
    'anon'
  );
$$;

CREATE OR REPLACE FUNCTION auth.jwt()
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::JSONB,
    '{}'::JSONB
  );
$$;

GRANT EXECUTE ON FUNCTION auth.uid(), auth.role(), auth.jwt()
  TO anon, authenticated, service_role;

-- ------------------------------------------------------------
-- Realtime's publication
-- ------------------------------------------------------------
-- Supabase ships a `supabase_realtime` publication and several
-- migrations do `ALTER PUBLICATION supabase_realtime ADD TABLE ...`
-- so the browser gets live chat and notifications. Without it those
-- ALTERs abort their transaction and everything after them in the same
-- file is skipped — which is how the first CI run failed.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END
$$;

-- ------------------------------------------------------------
-- storage
-- ------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS storage;
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS storage.buckets (
  id     TEXT PRIMARY KEY,
  name   TEXT NOT NULL,
  public BOOLEAN NOT NULL DEFAULT FALSE
);

-- The columns the project's storage policies read: `bucket_id`, `name`
-- (the path, which foldername() splits), `owner`, and `metadata` (which
-- m032's storage_room() sums for the size).
CREATE TABLE IF NOT EXISTS storage.objects (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id  TEXT REFERENCES storage.buckets(id),
  name       TEXT NOT NULL,
  owner      UUID,
  metadata   JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Supabase's: split the object path on '/' into a text[]. The project's
-- policies use `(storage.foldername(name))[1]` as the owner's folder.
CREATE OR REPLACE FUNCTION storage.foldername(name TEXT)
RETURNS TEXT[]
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  parts TEXT[];
BEGIN
  parts := string_to_array(name, '/');
  RETURN parts[1 : array_length(parts, 1) - 1];
END
$$;

CREATE OR REPLACE FUNCTION storage.filename(name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  parts TEXT[];
BEGIN
  parts := string_to_array(name, '/');
  RETURN parts[array_length(parts, 1)];
END
$$;

GRANT EXECUTE ON FUNCTION storage.foldername(TEXT), storage.filename(TEXT)
  TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
GRANT SELECT ON storage.objects TO anon;
GRANT SELECT ON storage.buckets TO anon, authenticated;

-- The buckets the policies name, so a policy that filters on bucket_id
-- has something to match.
INSERT INTO storage.buckets (id, name, public) VALUES
  ('song-files',       'song-files',       false),
  ('suggestion-files', 'suggestion-files', false),
  ('avatars',          'avatars',          true),
  ('covers',           'covers',           true)
ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------
-- Becoming a member, the way a request does
-- ------------------------------------------------------------
-- The tests call these instead of writing the GUC by hand, so the
-- "how" lives in one place next to auth.uid() above.
CREATE SCHEMA IF NOT EXISTS test;

-- Every role may reach these, and they are SECURITY DEFINER so they run
-- as the owner. Both are needed: once a test has become `authenticated`,
-- that role cannot by itself switch to `anon` or back to the owner, and
-- without USAGE on this schema it cannot even call the function that
-- would. (That is what the fourth CI run failed on: 42501, "permission
-- denied for schema test".)
GRANT USAGE ON SCHEMA test TO anon, authenticated, service_role;

-- Act as this member: the authenticated role plus their `sub` claim.
CREATE OR REPLACE FUNCTION test.as_user(user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', user_id::TEXT, 'role', 'authenticated')::TEXT,
    true  -- local to the transaction
  );
  EXECUTE 'SET LOCAL ROLE authenticated';
END
$$;

-- Act as a signed-out visitor: no claims, the anon role.
CREATE OR REPLACE FUNCTION test.as_guest()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', '', true);
  EXECUTE 'SET LOCAL ROLE anon';
END
$$;

-- Back to the owner, to seed or to clean up. BYPASSRLS belongs here and
-- nowhere else: a test that seeds as the owner and then asserts as the
-- owner proves nothing.
CREATE OR REPLACE FUNCTION test.as_owner()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', '', true);
  EXECUTE 'RESET ROLE';
END
$$;

GRANT EXECUTE ON FUNCTION test.as_user(UUID), test.as_guest(), test.as_owner()
  TO anon, authenticated, service_role;
