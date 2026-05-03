-- ============================================================
-- 032_codes_use_days.sql
-- MatNotes — Switch discount codes from months to days
--
-- The original 031 used months as the unit but the admin prefers
-- to think in days for finer granularity. No production data has
-- been written yet (verified before applying), so the rename is
-- safe.
--
-- SAFE FOR PRODUCTION:
--   * Idempotent (uses RENAME ... IF EXISTS implicitly via guards)
--   * No data destruction (rename keeps values; no rows in tables)
-- ============================================================

-- ------------------------------------------------------------
-- 1. Rename columns
-- ------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'discount_codes' AND column_name = 'granted_pro_months'
  ) THEN
    ALTER TABLE discount_codes RENAME COLUMN granted_pro_months TO granted_pro_days;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'discount_code_redemptions' AND column_name = 'pro_months_granted'
  ) THEN
    ALTER TABLE discount_code_redemptions RENAME COLUMN pro_months_granted TO pro_days_granted;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 2. Update CHECK constraint on granted_pro_days
--    (drop the old months-based check and add a days-based one).
-- ------------------------------------------------------------
DO $$
DECLARE
  v_check_name text;
BEGIN
  SELECT con.conname INTO v_check_name
  FROM pg_constraint con
  JOIN pg_class cls ON cls.oid = con.conrelid
  WHERE cls.relname = 'discount_codes'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%granted_pro_%';

  IF v_check_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE discount_codes DROP CONSTRAINT %I', v_check_name);
  END IF;

  ALTER TABLE discount_codes
    ADD CONSTRAINT discount_codes_granted_pro_days_check
    CHECK (granted_pro_days > 0 AND granted_pro_days <= 3650);
END $$;

-- ------------------------------------------------------------
-- 3. Replace the RPC with the days-based version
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
  v_was_pro      boolean;
  v_normalised   text := upper(trim(p_code));
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
  END IF;

  SELECT * INTO v_profile FROM profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_profile.is_bot THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_user');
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

  v_was_pro := (v_profile.subscription_tier = 'pro')
            OR (v_profile.subscription_expires_at IS NOT NULL
                AND v_profile.subscription_expires_at > v_now);

  v_base_date := COALESCE(
    GREATEST(v_now, v_profile.subscription_expires_at),
    v_now
  );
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
    'was_pro', v_was_pro
  );
END;
$$;

REVOKE ALL ON FUNCTION redeem_discount_code(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION redeem_discount_code(text, uuid) TO service_role;
