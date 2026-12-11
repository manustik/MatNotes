-- ============================================================
-- 034_fix_pro_redeem.sql
-- MatNotes — Fix degraded Pro on the admin's personal account +
-- block both code RPCs from running on users that are already Pro.
--
-- Context:
--   Profile owner@example.com had subscription_tier='pro' with
--   subscription_expires_at = NULL (legacy hardcoded "Pro forever"
--   state). When he redeemed a 1-day test code the RPC computed
--   GREATEST(now, NULL) = NULL → COALESCE(NULL, now) = now,
--   replacing the indefinite Pro with a 1-day expiry. The frontend
--   still treats him as Pro because it falls back to tier='pro',
--   but the displayed expiry is misleading.
--
-- Decision: stop accumulating coupons on Pro accounts. From now on
--   if a user is already Pro (tier='pro' OR expires_at in future OR
--   trial active) the discount and referral RPCs reject with the
--   error 'already_pro'. This is consistent and makes the "Pro for
--   N days" UX honest.
--
-- SAFE FOR PRODUCTION:
--   * Idempotent
--   * Single targeted UPDATE on one specific user_id
--   * RPCs replaced atomically (DROP + CREATE inside one transaction
--     by the runner)
-- ============================================================

-- ------------------------------------------------------------
-- 1. Restore the owner account to "Pro for ~10 years" (consistent with
--    the grant_pro admin action).
-- ------------------------------------------------------------
UPDATE profiles
SET subscription_tier       = 'pro',
    subscription_expires_at = now() + interval '10 years'
WHERE id = (
  SELECT id FROM auth.users WHERE email = 'owner@example.com'
);

-- ------------------------------------------------------------
-- 2. Replace redeem_discount_code with the "no-Pro" guard
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS redeem_discount_code(text, uuid);

CREATE OR REPLACE FUNCTION redeem_discount_code(p_code text, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid          uuid := p_user_id;
  v_code         discount_codes%ROWTYPE;
  v_profile      profiles%ROWTYPE;
  v_now          timestamptz := now();
  v_base_date    timestamptz;
  v_new_expires  timestamptz;
  v_normalised   text := upper(trim(p_code));
  v_is_pro       boolean;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  SELECT * INTO v_profile FROM profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_profile.is_bot THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  -- Block: user must NOT already be Pro (any kind: paid Pro, code-extended Pro, or active trial).
  v_is_pro :=
    v_profile.subscription_tier = 'pro'
    OR (v_profile.subscription_expires_at IS NOT NULL AND v_profile.subscription_expires_at > v_now)
    OR (v_profile.subscription_tier = 'free'
        AND v_profile.trial_ends_at IS NOT NULL
        AND v_profile.trial_ends_at > v_now);

  IF v_is_pro THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_pro');
  END IF;

  SELECT * INTO v_code FROM discount_codes WHERE code = v_normalised FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  IF NOT v_code.is_active THEN
    RETURN jsonb_build_object('ok', false, 'error', 'inactive');
  END IF;

  IF v_code.expires_at IS NOT NULL AND v_code.expires_at <= v_now THEN
    RETURN jsonb_build_object('ok', false, 'error', 'expired');
  END IF;

  IF v_code.max_uses IS NOT NULL AND v_code.used_count >= v_code.max_uses THEN
    RETURN jsonb_build_object('ok', false, 'error', 'exhausted');
  END IF;

  IF EXISTS (
    SELECT 1 FROM discount_code_redemptions
    WHERE code_id = v_code.id AND user_id = v_uid
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_used');
  END IF;

  -- User is Free with no active trial — extend Pro from now.
  v_base_date := v_now;
  v_new_expires := v_base_date + (v_code.granted_pro_days || ' days')::interval;

  UPDATE profiles
  SET subscription_tier       = 'pro',
      subscription_expires_at = v_new_expires
  WHERE id = v_uid;

  INSERT INTO discount_code_redemptions
    (code_id, user_id, pro_days_granted, previous_expires_at, new_expires_at)
  VALUES
    (v_code.id, v_uid, v_code.granted_pro_days, v_profile.subscription_expires_at, v_new_expires);

  UPDATE discount_codes
  SET used_count = used_count + 1
  WHERE id = v_code.id;

  RETURN jsonb_build_object(
    'ok', true,
    'granted_days', v_code.granted_pro_days,
    'new_expires_at', v_new_expires,
    'was_pro', false
  );
END;
$$;

REVOKE ALL ON FUNCTION redeem_discount_code(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION redeem_discount_code(text, uuid) TO service_role;

-- ------------------------------------------------------------
-- 3. Replace apply_referral_code with the same guard. The referee
--    must be Free (no Pro and no active trial). Self-referral and
--    already-used checks remain.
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
  v_now          timestamptz := now();
  v_is_pro       boolean;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  SELECT * INTO v_referee FROM profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_referee.is_bot OR v_referee.is_admin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  -- Block: referee must NOT already be Pro.
  v_is_pro :=
    v_referee.subscription_tier = 'pro'
    OR (v_referee.subscription_expires_at IS NOT NULL AND v_referee.subscription_expires_at > v_now)
    OR (v_referee.subscription_tier = 'free'
        AND v_referee.trial_ends_at IS NOT NULL
        AND v_referee.trial_ends_at > v_now);

  IF v_is_pro THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_pro');
  END IF;

  IF EXISTS (SELECT 1 FROM referrals WHERE referee_id = v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_used');
  END IF;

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

  INSERT INTO referrals (referrer_id, referee_id, referral_code_used, status)
  VALUES (v_referrer.id, v_uid, v_normalised, 'pending')
  RETURNING id INTO v_referral_id;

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

  RETURN jsonb_build_object(
    'ok', true,
    'status', 'pending',
    'referrer_username', v_referrer.username
  );
END;
$$;

REVOKE ALL ON FUNCTION apply_referral_code(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION apply_referral_code(text, uuid) TO service_role;
