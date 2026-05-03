-- ============================================================
-- 035_announcements.sql
-- MatNotes — In-app announcements (sub-fase 3)
--
-- Adds:
--   * announcements table — one row per announcement (broadcast)
--   * announcement_dismissals table — per-user dismissal tracking
--   * RPCs:
--       get_active_announcement_for_user(uuid) → next banner to show
--       get_announcements_for_user(uuid)       → history for the bell
--       record_announcement_event(uuid, uuid, text) → dismiss / click
--       get_announcement_stats(uuid)           → admin metrics
--
-- SAFE FOR PRODUCTION:
--   * Idempotent (IF NOT EXISTS, DROP IF EXISTS)
--   * No data destruction
-- ============================================================

-- ------------------------------------------------------------
-- 1. announcements table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcements (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title            text        NOT NULL CHECK (char_length(title)  BETWEEN 1 AND 120),
  body             text        NOT NULL CHECK (char_length(body)   BETWEEN 1 AND 500),
  icon             text        CHECK (icon IS NULL OR char_length(icon) <= 8),
  color            text        NOT NULL DEFAULT 'info'
                                CHECK (color IN ('info', 'success', 'warning', 'danger')),
  cta_label        text        CHECK (cta_label IS NULL OR char_length(cta_label) <= 40),
  cta_url          text,
  -- Targeting (NULL = no filter)
  target_tier      text        NOT NULL DEFAULT 'all'
                                CHECK (target_tier IN ('all', 'free', 'pro', 'trial')),
  target_country   text,
  target_user_id   uuid        REFERENCES profiles(id) ON DELETE CASCADE,
  expires_at       timestamptz,
  is_active        boolean     NOT NULL DEFAULT true,
  created_by       uuid        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active
  ON announcements (is_active, created_at DESC) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_announcements_target_user
  ON announcements (target_user_id) WHERE target_user_id IS NOT NULL;

-- Reuse touch_updated_at trigger from migration 031
DROP TRIGGER IF EXISTS trg_announcements_touch ON announcements;
CREATE TRIGGER trg_announcements_touch
  BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ------------------------------------------------------------
-- 2. announcement_dismissals — per-user state
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcement_dismissals (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid        NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id         uuid        NOT NULL REFERENCES profiles(id)      ON DELETE CASCADE,
  dismissed_at    timestamptz NOT NULL DEFAULT now(),
  clicked_cta     boolean     NOT NULL DEFAULT false,
  UNIQUE (announcement_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_dismissals_user
  ON announcement_dismissals (user_id, dismissed_at DESC);

-- ------------------------------------------------------------
-- 3. RLS
--    * announcements: admins read/write, users read those that
--      match their target (basic filter at row level)
--    * dismissals: users see/insert their own
-- ------------------------------------------------------------
ALTER TABLE announcements              ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement_dismissals    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read announcements"   ON announcements;
DROP POLICY IF EXISTS "Admins write announcements"  ON announcements;
DROP POLICY IF EXISTS "Users read own announcements" ON announcements;

CREATE POLICY "Admins read announcements" ON announcements
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true));

CREATE POLICY "Admins write announcements" ON announcements
  FOR ALL
  USING     (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true))
  WITH CHECK(EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true));

-- Users only fetch via the RPCs (which use SECURITY DEFINER) —
-- no broad SELECT policy needed.

DROP POLICY IF EXISTS "Users read own dismissals" ON announcement_dismissals;
DROP POLICY IF EXISTS "Users insert own dismissals" ON announcement_dismissals;
DROP POLICY IF EXISTS "Admins read all dismissals" ON announcement_dismissals;

CREATE POLICY "Users read own dismissals" ON announcement_dismissals
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins read all dismissals" ON announcement_dismissals
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true));

-- ------------------------------------------------------------
-- 4. Helper: does an announcement target a given user?
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION _announcement_targets_user(
  p_announcement announcements,
  p_user         profiles
) RETURNS boolean
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_now timestamptz := now();
  v_is_pro boolean;
  v_in_trial boolean;
  v_is_free boolean;
BEGIN
  -- Specific user override
  IF p_announcement.target_user_id IS NOT NULL THEN
    RETURN p_announcement.target_user_id = p_user.id;
  END IF;

  -- Country filter
  IF p_announcement.target_country IS NOT NULL THEN
    IF p_user.country IS DISTINCT FROM p_announcement.target_country THEN
      RETURN false;
    END IF;
  END IF;

  -- Tier filter
  IF p_announcement.target_tier = 'all' THEN
    RETURN true;
  END IF;

  v_is_pro :=
    p_user.subscription_tier = 'pro'
    OR (p_user.subscription_expires_at IS NOT NULL AND p_user.subscription_expires_at > v_now);
  v_in_trial :=
    p_user.subscription_tier = 'free'
    AND p_user.trial_ends_at IS NOT NULL
    AND p_user.trial_ends_at > v_now;
  v_is_free :=
    p_user.subscription_tier = 'free'
    AND NOT v_in_trial
    AND (p_user.subscription_expires_at IS NULL OR p_user.subscription_expires_at <= v_now);

  IF p_announcement.target_tier = 'pro'   AND v_is_pro      THEN RETURN true; END IF;
  IF p_announcement.target_tier = 'trial' AND v_in_trial    THEN RETURN true; END IF;
  IF p_announcement.target_tier = 'free'  AND v_is_free     THEN RETURN true; END IF;

  RETURN false;
END;
$$;

-- ------------------------------------------------------------
-- 5. RPC: next banner to show
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_active_announcement_for_user(uuid);

CREATE OR REPLACE FUNCTION get_active_announcement_for_user(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user      profiles%ROWTYPE;
  v_now       timestamptz := now();
  v_ann       announcements%ROWTYPE;
BEGIN
  IF p_user_id IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO v_user FROM profiles WHERE id = p_user_id;
  IF NOT FOUND OR v_user.is_bot THEN RETURN NULL; END IF;

  -- Iterate the active candidates and return the first that targets the user
  -- AND has not been dismissed yet.
  FOR v_ann IN
    SELECT * FROM announcements a
    WHERE a.is_active = true
      AND (a.expires_at IS NULL OR a.expires_at > v_now)
      AND NOT EXISTS (
        SELECT 1 FROM announcement_dismissals d
        WHERE d.announcement_id = a.id AND d.user_id = p_user_id
      )
    ORDER BY a.created_at DESC
  LOOP
    IF _announcement_targets_user(v_ann, v_user) THEN
      RETURN to_jsonb(v_ann);
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION get_active_announcement_for_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_active_announcement_for_user(uuid) TO service_role;

-- ------------------------------------------------------------
-- 6. RPC: full history (for the bell). Returns all non-expired
--    announcements that target the user, with dismissal flag.
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_announcements_for_user(uuid);

CREATE OR REPLACE FUNCTION get_announcements_for_user(p_user_id uuid)
RETURNS TABLE (
  id              uuid,
  title           text,
  body            text,
  icon            text,
  color           text,
  cta_label       text,
  cta_url         text,
  is_active       boolean,
  expires_at      timestamptz,
  created_at      timestamptz,
  dismissed_at    timestamptz,
  clicked_cta     boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user      profiles%ROWTYPE;
  v_now       timestamptz := now();
BEGIN
  IF p_user_id IS NULL THEN RETURN; END IF;
  SELECT * INTO v_user FROM profiles p WHERE p.id = p_user_id;
  IF NOT FOUND OR v_user.is_bot THEN RETURN; END IF;

  RETURN QUERY
  SELECT
    a.id, a.title, a.body, a.icon, a.color,
    a.cta_label, a.cta_url, a.is_active, a.expires_at, a.created_at,
    d.dismissed_at, COALESCE(d.clicked_cta, false)
  FROM announcements a
  LEFT JOIN announcement_dismissals d
    ON d.announcement_id = a.id AND d.user_id = p_user_id
  WHERE (a.expires_at IS NULL OR a.expires_at > v_now)
    AND a.is_active = true
    AND _announcement_targets_user(a, v_user)
  ORDER BY a.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION get_announcements_for_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_announcements_for_user(uuid) TO service_role;

-- ------------------------------------------------------------
-- 7. RPC: dismiss / click event tracking
--    p_kind = 'dismiss' | 'click'
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS record_announcement_event(uuid, uuid, text);

CREATE OR REPLACE FUNCTION record_announcement_event(
  p_announcement_id uuid,
  p_user_id         uuid,
  p_kind            text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clicked boolean := (p_kind = 'click');
BEGIN
  IF p_user_id IS NULL OR p_announcement_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_args');
  END IF;
  IF p_kind NOT IN ('dismiss', 'click') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_kind');
  END IF;

  -- Ensure the announcement exists (safety, prevents arbitrary inserts)
  IF NOT EXISTS (SELECT 1 FROM announcements WHERE id = p_announcement_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  INSERT INTO announcement_dismissals (announcement_id, user_id, clicked_cta)
  VALUES (p_announcement_id, p_user_id, v_clicked)
  ON CONFLICT (announcement_id, user_id)
  DO UPDATE SET clicked_cta = announcement_dismissals.clicked_cta OR v_clicked;

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION record_announcement_event(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION record_announcement_event(uuid, uuid, text) TO service_role;

-- ------------------------------------------------------------
-- 8. RPC: admin metrics for an announcement
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_announcement_stats(uuid);

CREATE OR REPLACE FUNCTION get_announcement_stats(p_announcement_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ann       announcements%ROWTYPE;
  v_target    int := 0;
  v_seen      int := 0;
  v_clicked   int := 0;
BEGIN
  SELECT * INTO v_ann FROM announcements WHERE id = p_announcement_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  SELECT COUNT(*) INTO v_target
  FROM profiles p
  WHERE NOT p.is_bot AND NOT p.is_admin
    AND _announcement_targets_user(v_ann, p);

  SELECT COUNT(*), COUNT(*) FILTER (WHERE clicked_cta)
  INTO v_seen, v_clicked
  FROM announcement_dismissals
  WHERE announcement_id = p_announcement_id;

  RETURN jsonb_build_object(
    'ok', true,
    'targeted', v_target,
    'seen', v_seen,
    'clicked', v_clicked,
    'ctr', CASE WHEN v_seen > 0 THEN ROUND(v_clicked::numeric * 100 / v_seen, 1) ELSE 0 END
  );
END;
$$;

REVOKE ALL ON FUNCTION get_announcement_stats(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_announcement_stats(uuid) TO service_role;
