-- ============================================================
-- 036_codes_during_trial.sql
-- MatNotes — Allow code redemption during an active trial
--
-- Context: 034 added an 'already_pro' guard that also blocked
-- users currently in trial (because trial counts as Pro for
-- feature gating). That broke the main referral use-case: a
-- newly invited user has 3 days of free trial → cannot apply
-- the code in those 3 days → forgets → never redeems.
--
-- Decision: trials are NOT real Pro. During an active trial the
-- user CAN redeem codes. The granted days are added on top of
-- the trial:
--    base_date    = GREATEST(now, trial_ends_at)
--    tier         = 'pro'
--    expires_at   = base_date + N days
-- After the redemption the user is real Pro until that date.
-- The trial_ends_at field is left as-is (informational only;
-- the subscription store reads tier/expires_at).
--
-- The 'already_pro' guard remains in place ONLY for users who
-- are already Pro (paid or via a previous code).
--
-- SAFE FOR PRODUCTION:
--   * Idempotent — DROP + CREATE inside one transaction
--   * No data destruction
--   * Discount and referral RPCs replaced atomically
-- ============================================================

-- ------------------------------------------------------------
-- 1. redeem_discount_code — allow during trial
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
  v_is_real_pro  boolean;
  v_in_trial     boolean;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  SELECT * INTO v_profile FROM profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_profile.is_bot THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  -- Real Pro = paid Pro OR Pro extended by a previous code
  -- (i.e. tier = 'pro' OR expires_at futuro). Trial does NOT
  -- count as real Pro.
  v_is_real_pro :=
    v_profile.subscription_tier = 'pro'
    OR (v_profile.subscription_expires_at IS NOT NULL AND v_profile.subscription_expires_at > v_now);

  IF v_is_real_pro THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_pro');
  END IF;

  v_in_trial :=
    v_profile.trial_ends_at IS NOT NULL
    AND v_profile.trial_ends_at > v_now;

  -- Validate the code itself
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

  -- Compute base date: if in trial, stack on top of trial end.
  v_base_date := CASE
    WHEN v_in_trial THEN v_profile.trial_ends_at
    ELSE v_now
  END;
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
    'was_trial', v_in_trial
  );
END;
$$;

REVOKE ALL ON FUNCTION redeem_discount_code(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION redeem_discount_code(text, uuid) TO service_role;

-- ------------------------------------------------------------
-- 2. apply_referral_code — same logic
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
  v_is_real_pro  boolean;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  SELECT * INTO v_referee FROM profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_referee.is_bot OR v_referee.is_admin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  v_is_real_pro :=
    v_referee.subscription_tier = 'pro'
    OR (v_referee.subscription_expires_at IS NOT NULL AND v_referee.subscription_expires_at > v_now);

  IF v_is_real_pro THEN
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

-- ------------------------------------------------------------
-- 3. Update _process_referral_reward to also stack on trial.
--    The internal helper is called by both apply_referral_code
--    (immediate path) and the AFTER UPDATE trigger (on_pro_upgrade).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION _process_referral_reward(p_referral_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ref          referrals%ROWTYPE;
  v_settings     RECORD;
  v_now          timestamptz := now();
  v_p_days       int;
  v_e_days       int;
  v_referrer     profiles%ROWTYPE;
  v_referee      profiles%ROWTYPE;
  v_p_base       timestamptz;
  v_e_base       timestamptz;
BEGIN
  SELECT * INTO v_ref FROM referrals WHERE id = p_referral_id FOR UPDATE;
  IF NOT FOUND OR v_ref.status = 'rewarded' THEN
    RETURN;
  END IF;

  SELECT * INTO v_settings FROM _get_referral_settings();
  v_p_days := COALESCE(v_settings.referrer_reward_days, 30);
  v_e_days := COALESCE(v_settings.referee_reward_days, 30);

  -- Referrer: stack on top of (now, current Pro expiry, trial end)
  SELECT * INTO v_referrer FROM profiles WHERE id = v_ref.referrer_id FOR UPDATE;
  IF v_p_days > 0 AND FOUND THEN
    v_p_base := GREATEST(
      v_now,
      COALESCE(v_referrer.subscription_expires_at, v_now),
      COALESCE(v_referrer.trial_ends_at,           v_now)
    );
    UPDATE profiles
    SET subscription_tier       = 'pro',
        subscription_expires_at = v_p_base + (v_p_days || ' days')::interval
    WHERE id = v_referrer.id;
  END IF;

  -- Referee: same logic
  SELECT * INTO v_referee FROM profiles WHERE id = v_ref.referee_id FOR UPDATE;
  IF v_e_days > 0 AND FOUND THEN
    v_e_base := GREATEST(
      v_now,
      COALESCE(v_referee.subscription_expires_at, v_now),
      COALESCE(v_referee.trial_ends_at,           v_now)
    );
    UPDATE profiles
    SET subscription_tier       = 'pro',
        subscription_expires_at = v_e_base + (v_e_days || ' days')::interval
    WHERE id = v_referee.id;
  END IF;

  UPDATE referrals
  SET status               = 'rewarded',
      referrer_reward_days = v_p_days,
      referee_reward_days  = v_e_days,
      rewarded_at          = v_now
  WHERE id = p_referral_id;
END;
$$;
