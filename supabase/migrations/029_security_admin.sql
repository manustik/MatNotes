-- ============================================================
-- 029_security_admin.sql
-- MatNotes — Lock down admin escalation paths
--
-- Fixes two vulnerabilities introduced by 028:
--   1. Any authenticated user could UPDATE profiles.is_admin = true
--      on their own row and gain admin access.
--   2. SECURITY DEFINER RPCs get_ai_usage_* were granted to anon
--      and authenticated, exposing all users' AI spend to anyone
--      logged in.
--
-- SAFE FOR PRODUCTION:
--   * Idempotent
--   * No data destruction
--   * Existing legitimate flows (own profile edits via app, Stripe
--     webhook, backend cron) continue to work because they either
--     do not touch protected columns, or use the service_role key.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Trigger that prevents non-service_role sessions from
--    modifying privileged columns on profiles.
--
--    Protected columns (only modifiable by service_role):
--      is_admin                  (admin gate)
--      subscription_tier         (paid status — Stripe webhook only)
--      subscription_expires_at   (Stripe webhook only)
--      stripe_customer_id        (Stripe webhook only)
--      stripe_subscription_id    (Stripe webhook only)
--      ai_uses_this_month        (backend AI quota)
--      ai_uses_reset_at          (backend AI quota)
--      trial_ends_at             (backend onboarding)
--
--    auth.role() returns 'service_role' for the backend
--    (using SUPABASE_SERVICE_ROLE_KEY) and 'authenticated' /
--    'anon' for everyone else.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION protect_privileged_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Allow everything when running as service_role (backend / Stripe webhook)
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- Block changes to is_admin
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
    RAISE EXCEPTION 'Updating is_admin is not allowed';
  END IF;

  -- Block changes to subscription / billing fields
  IF NEW.subscription_tier       IS DISTINCT FROM OLD.subscription_tier
  OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at
  OR NEW.stripe_customer_id      IS DISTINCT FROM OLD.stripe_customer_id
  OR NEW.stripe_subscription_id  IS DISTINCT FROM OLD.stripe_subscription_id THEN
    RAISE EXCEPTION 'Subscription fields can only be updated by the backend';
  END IF;

  -- Block changes to AI quota / trial counters
  IF NEW.ai_uses_this_month IS DISTINCT FROM OLD.ai_uses_this_month
  OR NEW.ai_uses_reset_at   IS DISTINCT FROM OLD.ai_uses_reset_at
  OR NEW.trial_ends_at      IS DISTINCT FROM OLD.trial_ends_at THEN
    RAISE EXCEPTION 'AI quota / trial fields can only be updated by the backend';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_privileged ON profiles;

CREATE TRIGGER trg_profiles_protect_privileged
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION protect_privileged_profile_columns();

-- ------------------------------------------------------------
-- 2. Revoke EXECUTE on admin aggregate RPCs from anon/authenticated/PUBLIC.
--    Only the backend (service_role) should call them.
-- ------------------------------------------------------------
REVOKE ALL ON FUNCTION get_ai_usage_by_user(timestamptz, timestamptz)    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION get_ai_usage_by_feature(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION get_ai_usage_daily(timestamptz, timestamptz)      FROM PUBLIC, anon, authenticated;

-- Re-grant to service_role explicitly (the backend AdminService uses it)
GRANT EXECUTE ON FUNCTION get_ai_usage_by_user(timestamptz, timestamptz)    TO service_role;
GRANT EXECUTE ON FUNCTION get_ai_usage_by_feature(timestamptz, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION get_ai_usage_daily(timestamptz, timestamptz)      TO service_role;

-- ------------------------------------------------------------
-- 3. Sanity: make sure the existing admin flag is still set
--    for the legitimate admin (this is a no-op if already set;
--    here only as a safeguard against accidental wipe).
-- ------------------------------------------------------------
-- Intentionally NOT setting is_admin here — it is set by an
-- explicit, manual operation outside of migrations.
