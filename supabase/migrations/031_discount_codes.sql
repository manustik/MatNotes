-- ============================================================
-- 031_discount_codes.sql
-- MatNotes — Admin discount codes that grant N months of Pro
--
-- SAFE FOR PRODUCTION:
--   * Idempotent (IF NOT EXISTS, DROP IF EXISTS, ON CONFLICT)
--   * Only adds: 2 tables + 1 RPC + RLS + indexes
--   * No data destruction
-- ============================================================

-- ------------------------------------------------------------
-- 1. discount_codes — codes the admin creates from the panel
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS discount_codes (
  id                   uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  code                 text        NOT NULL UNIQUE
                                   CHECK (code = upper(code) AND char_length(code) BETWEEN 3 AND 32),
  description          text,                                   -- internal notes
  granted_pro_months   int         NOT NULL CHECK (granted_pro_months > 0 AND granted_pro_months <= 120),
  max_uses             int                                       -- NULL = unlimited
                                   CHECK (max_uses IS NULL OR max_uses > 0),
  used_count           int         NOT NULL DEFAULT 0,
  expires_at           timestamptz,                              -- NULL = never expires
  is_active            boolean     NOT NULL DEFAULT true,
  created_by           uuid        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_discount_codes_code     ON discount_codes (code);
CREATE INDEX IF NOT EXISTS idx_discount_codes_active   ON discount_codes (is_active) WHERE is_active = true;

-- Auto-update updated_at on row changes
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS trg_discount_codes_touch ON discount_codes;
CREATE TRIGGER trg_discount_codes_touch
  BEFORE UPDATE ON discount_codes
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ------------------------------------------------------------
-- 2. discount_code_redemptions — who has used what
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS discount_code_redemptions (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id               uuid        NOT NULL REFERENCES discount_codes(id) ON DELETE CASCADE,
  user_id               uuid        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  pro_months_granted    int         NOT NULL,
  previous_expires_at   timestamptz,
  new_expires_at        timestamptz NOT NULL,
  redeemed_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_redemptions_user        ON discount_code_redemptions (user_id, redeemed_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_code        ON discount_code_redemptions (code_id, redeemed_at DESC);

-- ------------------------------------------------------------
-- 3. RLS — only admins can see/manage codes; users only see
--    their own redemptions. Inserts only via the RPC below
--    (which uses SECURITY DEFINER and bypasses RLS).
-- ------------------------------------------------------------
ALTER TABLE discount_codes              ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_code_redemptions   ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read codes"   ON discount_codes;
DROP POLICY IF EXISTS "Admins can write codes"  ON discount_codes;

CREATE POLICY "Admins can read codes" ON discount_codes
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- All write operations require admin (kept simple via FOR ALL)
CREATE POLICY "Admins can write codes" ON discount_codes
  FOR ALL
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "Users see own redemptions"   ON discount_code_redemptions;
DROP POLICY IF EXISTS "Admins see all redemptions"  ON discount_code_redemptions;

CREATE POLICY "Users see own redemptions" ON discount_code_redemptions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins see all redemptions" ON discount_code_redemptions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- ------------------------------------------------------------
-- 4. RPC: redeem_discount_code
--    Called by the user (authenticated). Validates and applies
--    the code, extending subscription_expires_at by N months.
--
--    Returns JSONB with shape:
--      success → { ok: true,  granted_months: 3, new_expires_at: "...", was_pro: true }
--      failure → { ok: false, error: "<machine-readable code>" }
--
--    Possible error codes:
--      not_found      — code does not exist
--      inactive       — code disabled
--      expired        — code past expires_at
--      exhausted      — code reached max_uses
--      already_used   — this user already redeemed this code
--      invalid_user   — user does not exist / is bot
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS redeem_discount_code(text);
DROP FUNCTION IF EXISTS redeem_discount_code(text, uuid);

-- The function takes p_user_id explicitly. The backend (running with the
-- service_role) is the only caller and passes the user_id resolved from
-- the verified JWT. Frontend never calls this directly.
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

  -- Lock the code row to avoid race conditions on used_count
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

  -- Single-use per user
  IF EXISTS (
    SELECT 1 FROM discount_code_redemptions
    WHERE code_id = v_code.id AND user_id = v_uid
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_used');
  END IF;

  -- Compute new expiry: extend from whichever is later (now or current expiry)
  v_was_pro := (v_profile.subscription_tier = 'pro')
            OR (v_profile.subscription_expires_at IS NOT NULL
                AND v_profile.subscription_expires_at > v_now);

  v_base_date := COALESCE(
    GREATEST(v_now, v_profile.subscription_expires_at),
    v_now
  );
  v_new_expires := v_base_date + (v_code.granted_pro_months || ' months')::interval;

  -- Apply (the 029 trigger allows this because we are SECURITY DEFINER)
  UPDATE profiles
  SET subscription_tier       = 'pro',
      subscription_expires_at = v_new_expires
  WHERE id = v_uid;

  -- Record the redemption
  INSERT INTO discount_code_redemptions
    (code_id, user_id, pro_months_granted, previous_expires_at, new_expires_at)
  VALUES
    (v_code.id, v_uid, v_code.granted_pro_months, v_profile.subscription_expires_at, v_new_expires);

  -- Bump usage counter
  UPDATE discount_codes
  SET used_count = used_count + 1
  WHERE id = v_code.id;

  RETURN jsonb_build_object(
    'ok', true,
    'granted_months', v_code.granted_pro_months,
    'new_expires_at', v_new_expires,
    'was_pro', v_was_pro
  );
END;
$$;

REVOKE ALL ON FUNCTION redeem_discount_code(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION redeem_discount_code(text, uuid) TO service_role;
