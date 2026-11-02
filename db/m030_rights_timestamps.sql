-- ============================================================
-- GATHER SONGS — Migration 030  (v0.11.130)
-- FEATURE: the rights record, stage R-2 — free external timestamps
-- ============================================================
--
-- WHY (operator, 2026-11-02 — "אישור זמן חינמי"; design:
-- docs/design/rights-record.md §6):
--   m029's record can't be edited, but whoever runs the database could in
--   principle disable its guard. An RFC 3161 timestamp from an outside
--   authority (FreeTSA, DigiCert fallback) pins each row's hash in time:
--   a row changed later no longer matches its stamp. Because every row
--   includes the one before it, a stamp on a row also covers all earlier
--   rows.
--
-- WHAT THIS DOES (one transaction):
--   1. `attach_rights_timestamp(id, provider, token, at)` — the site's
--      server route (/api/rights/stamp) asks the TSA, checks that the
--      answer stamps exactly the row's hash, then calls this to keep it.
--      Only on a row that is the caller's (their default / their song /
--      their action), and only once — m029's guard allows exactly that
--      update and nothing else. SECURITY DEFINER (nobody has UPDATE on the
--      table), pinned search_path.
--      A token is self-verifying (signed by the TSA over the digest), so a
--      bad one written by hand only fails its own check; `at` is for
--      display — the token's own time is the truth.
--   2. `contract_default_history(profile)` also returns when each change
--      was stamped (`tsa_at`, `tsa_provider`) — DROP + CREATE, because the
--      returned columns change.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, AFTER m029 (OT-16). Before it runs,
--   the site simply doesn't stamp (the record works as in v0.11.125).
--   Guide: docs/operator-tasks/OT-17-run-m030.md
--
-- IDEMPOTENT: yes — CREATE OR REPLACE, DROP FUNCTION IF EXISTS.
-- ============================================================

BEGIN;

-- ─── 1. Keep a stamp ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.attach_rights_timestamp(
  p_id BIGINT, p_provider TEXT, p_token TEXT, p_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'sign in first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_provider IS NULL OR char_length(p_provider) > 60
     OR p_token IS NULL OR char_length(p_token) NOT BETWEEN 100 AND 20000
     OR p_token !~ '^[A-Za-z0-9+/]+={0,2}$' THEN
    RAISE EXCEPTION 'not a timestamp token' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE public.rights_log
     SET tsa_provider = p_provider, tsa_token = p_token, tsa_at = p_at
   WHERE id = p_id
     AND tsa_token IS NULL
     AND (profile_id = auth.uid() OR actor_id = auth.uid());
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.attach_rights_timestamp(BIGINT, TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.attach_rights_timestamp(BIGINT, TEXT, TEXT, TIMESTAMPTZ) FROM anon;
GRANT EXECUTE ON FUNCTION public.attach_rights_timestamp(BIGINT, TEXT, TEXT, TIMESTAMPTZ) TO authenticated;

-- ─── 2. The public default history, with its stamps ──────────
DROP FUNCTION IF EXISTS public.contract_default_history(UUID);
CREATE OR REPLACE FUNCTION public.contract_default_history(p_profile UUID)
RETURNS TABLE (id BIGINT, created_at TIMESTAMPTZ, from_type TEXT, to_type TEXT, reason TEXT, row_hash TEXT, tsa_at TIMESTAMPTZ, tsa_provider TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT l.id, l.created_at, l.from_type, l.to_type, l.reason, l.row_hash, l.tsa_at, l.tsa_provider
    FROM public.rights_log l
   WHERE l.kind = 'default_set' AND l.profile_id = p_profile
   ORDER BY l.id DESC
   LIMIT 50;
$$;

GRANT EXECUTE ON FUNCTION public.contract_default_history(UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.contract_default_history(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.contract_default_history(UUID) TO service_role;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- One row, `true`:
--   SELECT prosecdef FROM pg_proc WHERE proname = 'attach_rights_timestamp';
