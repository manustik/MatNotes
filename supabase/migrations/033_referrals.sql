-- ============================================================
-- 033_referrals.sql
-- MatNotes — Referral codes + tunable settings (sub-fase 2)
--
-- Adds:
--   * app_settings (key/value JSONB) — tunable runtime config
--   * profiles.referral_code (auto-generated, unique, 8 chars)
--   * referrals table (referrer → referee, status, snapshots)
--   * RPC apply_referral_code(code, user_id)
--   * Trigger that processes pending referrals when a user
--     becomes Pro (when settings.trigger = 'on_pro_upgrade')
--
-- SAFE FOR PRODUCTION:
--   * Idempotent
--   * Backfills referral_code for existing users (deterministic loop)
--   * Anti-fraud: no self-referral, one referral per referee, can't
--     change your own referral_code from the frontend (extends 029
--     trigger).
-- ============================================================

-- ------------------------------------------------------------
-- 1. app_settings — runtime-tunable global config
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  key         text        PRIMARY KEY,
  value       jsonb       NOT NULL,
  description text,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid        REFERENCES profiles(id) ON DELETE SET NULL
);

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read settings"  ON app_settings;
DROP POLICY IF EXISTS "Admins can write settings" ON app_settings;

CREATE POLICY "Admins can read settings" ON app_settings
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

CREATE POLICY "Admins can write settings" ON app_settings
  FOR ALL
  USING     (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true))
  WITH CHECK(EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true));

-- Seed referral defaults (idempotent)
INSERT INTO app_settings (key, value, description)
VALUES (
  'referral_settings',
  jsonb_build_object(
    'trigger',              'on_signup',
    'referrer_reward_days', 30,
    'referee_reward_days',  30
  ),
  'Settings for the referral program'
)
ON CONFLICT (key) DO NOTHING;

-- ------------------------------------------------------------
-- 2. profiles.referral_code — auto-generated, unique
-- ------------------------------------------------------------
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE;

CREATE INDEX IF NOT EXISTS idx_profiles_referral_code ON profiles (referral_code);

-- Generator: tries up to 20 times to find an unused 8-char alnum code
CREATE OR REPLACE FUNCTION generate_unique_referral_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- excludes I,O,1,0 to avoid confusion
  v_code  text;
  v_i     int;
  v_attempt int := 0;
BEGIN
  LOOP
    v_attempt := v_attempt + 1;
    v_code := '';
    FOR v_i IN 1..8 LOOP
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    END LOOP;

    IF NOT EXISTS (SELECT 1 FROM profiles WHERE referral_code = v_code) THEN
      RETURN v_code;
    END IF;

    IF v_attempt > 20 THEN
      RAISE EXCEPTION 'Could not generate a unique referral code after 20 attempts';
    END IF;
  END LOOP;
END;
$$;

-- Trigger to auto-fill referral_code on insert if missing
CREATE OR REPLACE FUNCTION set_referral_code_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.referral_code IS NULL THEN
    NEW.referral_code := generate_unique_referral_code();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_set_referral_code ON profiles;
CREATE TRIGGER trg_profiles_set_referral_code
  BEFORE INSERT ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_referral_code_on_insert();

-- Backfill existing users (one by one to avoid race on the unique constraint)
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM profiles WHERE referral_code IS NULL LOOP
    UPDATE profiles SET referral_code = generate_unique_referral_code() WHERE id = r.id;
  END LOOP;
END $$;

-- ------------------------------------------------------------
-- 3. Update privileged-column trigger (029) to also block changes
--    to referral_code from the frontend (only service_role / superuser).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION protect_privileged_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin')
     OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
    RAISE EXCEPTION 'Updating is_admin is not allowed';
  END IF;

  IF NEW.is_bot IS DISTINCT FROM OLD.is_bot THEN
    RAISE EXCEPTION 'Updating is_bot is not allowed';
  END IF;

  IF NEW.referral_code IS DISTINCT FROM OLD.referral_code THEN
    RAISE EXCEPTION 'Updating referral_code is not allowed';
  END IF;

  IF NEW.subscription_tier       IS DISTINCT FROM OLD.subscription_tier
  OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at
  OR NEW.stripe_customer_id      IS DISTINCT FROM OLD.stripe_customer_id
  OR NEW.stripe_subscription_id  IS DISTINCT FROM OLD.stripe_subscription_id THEN
    RAISE EXCEPTION 'Subscription fields can only be updated by the backend';
  END IF;

  IF NEW.ai_uses_this_month IS DISTINCT FROM OLD.ai_uses_this_month
  OR NEW.ai_uses_reset_at   IS DISTINCT FROM OLD.ai_uses_reset_at
  OR NEW.trial_ends_at      IS DISTINCT FROM OLD.trial_ends_at THEN
    RAISE EXCEPTION 'AI quota / trial fields can only be updated by the backend';
  END IF;

  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 4. referrals — one row per referee
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS referrals (
  id                     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id            uuid        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referee_id             uuid        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referral_code_used     text        NOT NULL,
  status                 text        NOT NULL DEFAULT 'pending'
                                     CHECK (status IN ('pending', 'rewarded')),
  referrer_reward_days   int,
  referee_reward_days    int,
  created_at             timestamptz NOT NULL DEFAULT now(),
  rewarded_at            timestamptz,
  CONSTRAINT no_self_referral CHECK (referrer_id <> referee_id),
  CONSTRAINT one_referral_per_referee UNIQUE (referee_id)
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals (referrer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_status   ON referrals (status);

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users see their referrals"   ON referrals;
DROP POLICY IF EXISTS "Admins see all referrals"    ON referrals;

CREATE POLICY "Users see their referrals" ON referrals
  FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referee_id);

CREATE POLICY "Admins see all referrals" ON referrals
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Inserts only via the RPC (SECURITY DEFINER); no INSERT policy.

-- ------------------------------------------------------------
-- 5. Helper: read referral_settings as a record
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION _get_referral_settings()
RETURNS TABLE (
  trigger_kind          text,
  referrer_reward_days  int,
  referee_reward_days   int
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    COALESCE(value->>'trigger', 'on_signup'),
    COALESCE((value->>'referrer_reward_days')::int, 30),
    COALESCE((value->>'referee_reward_days')::int, 30)
  FROM app_settings WHERE key = 'referral_settings'
  UNION ALL
  SELECT 'on_signup', 30, 30
  WHERE NOT EXISTS (SELECT 1 FROM app_settings WHERE key = 'referral_settings')
  LIMIT 1;
$$;

-- ------------------------------------------------------------
-- 6. Internal: actually grant the Pro days to referrer + referee
--    Returns the rewarded row.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION _process_referral_reward(p_referral_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ref       referrals%ROWTYPE;
  v_settings  RECORD;
  v_now       timestamptz := now();
  v_p_days    int;
  v_e_days    int;
BEGIN
  SELECT * INTO v_ref FROM referrals WHERE id = p_referral_id FOR UPDATE;
  IF NOT FOUND OR v_ref.status = 'rewarded' THEN
    RETURN;
  END IF;

  SELECT * INTO v_settings FROM _get_referral_settings();
  v_p_days := COALESCE(v_settings.referrer_reward_days, 30);
  v_e_days := COALESCE(v_settings.referee_reward_days, 30);

  -- Extend referrer Pro
  IF v_p_days > 0 THEN
    UPDATE profiles
    SET subscription_tier       = 'pro',
        subscription_expires_at = COALESCE(GREATEST(v_now, subscription_expires_at), v_now)
                                  + (v_p_days || ' days')::interval
    WHERE id = v_ref.referrer_id;
  END IF;

  -- Extend referee Pro
  IF v_e_days > 0 THEN
    UPDATE profiles
    SET subscription_tier       = 'pro',
        subscription_expires_at = COALESCE(GREATEST(v_now, subscription_expires_at), v_now)
                                  + (v_e_days || ' days')::interval
    WHERE id = v_ref.referee_id;
  END IF;

  UPDATE referrals
  SET status               = 'rewarded',
      referrer_reward_days = v_p_days,
      referee_reward_days  = v_e_days,
      rewarded_at          = v_now
  WHERE id = p_referral_id;
END;
$$;

-- ------------------------------------------------------------
-- 7. Public RPC: apply_referral_code
--    Called by the backend on behalf of an authenticated user.
--
--    Returns JSONB:
--      success → { ok: true,  status: 'pending'|'rewarded', referrer_username, granted_days?: int }
--      failure → { ok: false, error: '<machine code>' }
--
--    Errors:
--      not_found      — code does not exist
--      self_referral  — user tried to refer themselves
--      already_used   — user already has a referral
--      invalid_user   — caller does not exist / is bot / is admin
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS apply_referral_code(text, uuid);

CREATE OR REPLACE FUNCTION apply_referral_code(p_code text, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid          uuid := p_user_id;
  v_referee      profiles%ROWTYPE;
  v_referrer     profiles%ROWTYPE;
  v_settings     RECORD;
  v_normalised   text := upper(trim(p_code));
  v_referral_id  uuid;
  v_e_days       int;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  SELECT * INTO v_referee FROM profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_referee.is_bot OR v_referee.is_admin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  -- Already has a referral?
  IF EXISTS (SELECT 1 FROM referrals WHERE referee_id = v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_used');
  END IF;

  -- Find the owner of the code
  SELECT * INTO v_referrer FROM profiles WHERE referral_code = v_normalised;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  IF v_referrer.id = v_uid THEN
    RETURN jsonb_build_object('ok', false, 'error', 'self_referral');
  END IF;

  IF v_referrer.is_bot THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  -- Insert the referral
  INSERT INTO referrals (referrer_id, referee_id, referral_code_used, status)
  VALUES (v_referrer.id, v_uid, v_normalised, 'pending')
  RETURNING id INTO v_referral_id;

  -- Decide: reward now or wait for pro upgrade
  SELECT * INTO v_settings FROM _get_referral_settings();

  IF v_settings.trigger_kind = 'on_signup' THEN
    PERFORM _process_referral_reward(v_referral_id);
    v_e_days := COALESCE(v_settings.referee_reward_days, 30);
    RETURN jsonb_build_object(
      'ok', true,
      'status', 'rewarded',
      'referrer_username', v_referrer.username,
      'granted_days', v_e_days
    );
  END IF;

  -- on_pro_upgrade — wait until referee becomes Pro
  RETURN jsonb_build_object(
    'ok', true,
    'status', 'pending',
    'referrer_username', v_referrer.username
  );
END;
$$;

REVOKE ALL ON FUNCTION apply_referral_code(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION apply_referral_code(text, uuid) TO service_role;

-- ------------------------------------------------------------
-- 8. Trigger on profiles AFTER UPDATE: when a referee becomes Pro,
--    process any pending referral if settings.trigger = 'on_pro_upgrade'.
--    Note: the protect_privileged trigger runs BEFORE UPDATE; this
--    one runs AFTER, so changes to subscription_tier are visible.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION process_pending_referral_on_pro()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings   RECORD;
  v_referral   referrals%ROWTYPE;
  v_now        timestamptz := now();
  v_became_pro boolean;
BEGIN
  v_became_pro :=
    (NEW.subscription_tier = 'pro' AND OLD.subscription_tier IS DISTINCT FROM 'pro')
    OR (
      NEW.subscription_expires_at IS NOT NULL
      AND NEW.subscription_expires_at > v_now
      AND (OLD.subscription_expires_at IS NULL OR OLD.subscription_expires_at <= v_now)
    );

  IF NOT v_became_pro THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_settings FROM _get_referral_settings();
  IF v_settings.trigger_kind <> 'on_pro_upgrade' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_referral
  FROM referrals
  WHERE referee_id = NEW.id AND status = 'pending'
  LIMIT 1;

  IF FOUND THEN
    PERFORM _process_referral_reward(v_referral.id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_referral_on_pro ON profiles;
CREATE TRIGGER trg_profiles_referral_on_pro
  AFTER UPDATE OF subscription_tier, subscription_expires_at ON profiles
  FOR EACH ROW EXECUTE FUNCTION process_pending_referral_on_pro();

-- ------------------------------------------------------------
-- 9. Admin RPC: get_referral_stats
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_referral_stats();

CREATE OR REPLACE FUNCTION get_referral_stats()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'total_referrals',     (SELECT COUNT(*) FROM referrals),
    'rewarded_referrals',  (SELECT COUNT(*) FROM referrals WHERE status = 'rewarded'),
    'pending_referrals',   (SELECT COUNT(*) FROM referrals WHERE status = 'pending'),
    'total_days_granted',  (SELECT COALESCE(SUM(referrer_reward_days + referee_reward_days), 0)
                            FROM referrals WHERE status = 'rewarded'),
    'top_referrers', (
      SELECT COALESCE(jsonb_agg(t ORDER BY t.referrals_count DESC), '[]'::jsonb)
      FROM (
        SELECT
          p.id,
          p.display_name,
          p.username,
          COUNT(r.*)        AS referrals_count,
          COUNT(r.*) FILTER (WHERE r.status = 'rewarded') AS rewarded_count
        FROM referrals r
        JOIN profiles p ON p.id = r.referrer_id
        GROUP BY p.id, p.display_name, p.username
        ORDER BY referrals_count DESC
        LIMIT 10
      ) t
    )
  );
$$;

REVOKE ALL ON FUNCTION get_referral_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_referral_stats() TO service_role;

-- ------------------------------------------------------------
-- 10. User-facing RPC: my referral stats (called by the user)
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_my_referral_summary(uuid);

CREATE OR REPLACE FUNCTION get_my_referral_summary(p_user_id uuid)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'referral_code', (SELECT referral_code FROM profiles WHERE id = p_user_id),
    'invited_count',    (SELECT COUNT(*) FROM referrals WHERE referrer_id = p_user_id),
    'rewarded_count',   (SELECT COUNT(*) FROM referrals WHERE referrer_id = p_user_id AND status = 'rewarded'),
    'pending_count',    (SELECT COUNT(*) FROM referrals WHERE referrer_id = p_user_id AND status = 'pending'),
    'days_earned',      (SELECT COALESCE(SUM(referrer_reward_days), 0)
                          FROM referrals WHERE referrer_id = p_user_id AND status = 'rewarded'),
    'was_referred_by', (
      SELECT jsonb_build_object(
        'username', p.username,
        'display_name', p.display_name,
        'status', r.status,
        'days_received', r.referee_reward_days
      )
      FROM referrals r
      JOIN profiles p ON p.id = r.referrer_id
      WHERE r.referee_id = p_user_id
      LIMIT 1
    )
  );
$$;

REVOKE ALL ON FUNCTION get_my_referral_summary(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_my_referral_summary(uuid) TO service_role;
