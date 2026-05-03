-- ============================================================
-- 030_admin_overview_users.sql
-- MatNotes — Admin overview metrics + users management
--
-- SAFE FOR PRODUCTION:
--   * Idempotent (IF NOT EXISTS, DROP IF EXISTS, ON CONFLICT)
--   * Only adds: is_bot column, RPCs, and marks known seed users
--     as bots so they don't pollute metrics
--   * No destructive changes
-- ============================================================

-- ------------------------------------------------------------
-- 1. is_bot flag on profiles — excludes seeded test users from
--    growth metrics. Adminable by service_role only (existing
--    029 trigger already protects against arbitrary updates).
-- ------------------------------------------------------------
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_bot boolean NOT NULL DEFAULT false;

-- Allow is_bot to be updated only by service_role / superuser.
-- Extends the existing protect_privileged_profile_columns trigger.
CREATE OR REPLACE FUNCTION protect_privileged_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Allow superusers (running migrations) and the backend (service_role).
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
-- 2. Mark all seeded bot profiles. Done from auth.users to
--    catch any test pattern: emails ending in @test.com or the
--    deterministic seed UUIDs from 022/023.
-- ------------------------------------------------------------
UPDATE profiles
SET is_bot = true
WHERE id IN (
  SELECT id FROM auth.users WHERE email LIKE '%@test.com'
);

-- Carlos Gracie Jr (an inserted display-only test user with no email match — keep flexible)
UPDATE profiles
SET is_bot = true
WHERE display_name = 'Carlos Gracie Jr' AND username IS NULL;

-- ------------------------------------------------------------
-- 3. RPC: get_admin_overview — single aggregated jsonb blob with
--    all the dashboard headline metrics. SECURITY DEFINER so
--    it can read auth.users; granted to service_role only.
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_admin_overview(timestamptz, timestamptz);

CREATE OR REPLACE FUNCTION get_admin_overview(
  p_from timestamptz DEFAULT (now() - interval '30 days'),
  p_to   timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_now timestamptz := now();
  v_total_users int;
  v_pro_users int;
  v_trial_active int;
  v_trial_expired int;
  v_mau int;
  v_signups_in_period int;
  v_sessions_in_period int;
  v_shared_in_period int;
  v_likes_in_period int;
  v_comments_in_period int;
  v_follows_in_period int;
  v_signups_daily jsonb;
  v_top_countries jsonb;
  v_top_belts jsonb;
BEGIN
  -- Headline counts (all time, excluding bots)
  SELECT
    COUNT(*) FILTER (WHERE NOT is_bot),
    COUNT(*) FILTER (WHERE NOT is_bot AND (
      subscription_tier = 'pro'
      OR (subscription_expires_at IS NOT NULL AND subscription_expires_at > v_now)
    )),
    COUNT(*) FILTER (WHERE NOT is_bot AND subscription_tier = 'free' AND trial_ends_at IS NOT NULL AND trial_ends_at > v_now),
    COUNT(*) FILTER (WHERE NOT is_bot AND subscription_tier = 'free' AND trial_ends_at IS NOT NULL AND trial_ends_at <= v_now)
  INTO v_total_users, v_pro_users, v_trial_active, v_trial_expired
  FROM profiles;

  -- MAU: distinct profiles that created a session in last 30d (proxy for active)
  SELECT COUNT(DISTINCT s.user_id)
  INTO v_mau
  FROM sessions s
  JOIN profiles p ON p.id = s.user_id
  WHERE NOT p.is_bot
    AND s.created_at >= v_now - interval '30 days';

  -- Period-bound counters
  SELECT COUNT(*) INTO v_signups_in_period
  FROM profiles
  WHERE NOT is_bot AND created_at >= p_from AND created_at < p_to;

  SELECT COUNT(*) INTO v_sessions_in_period
  FROM sessions s
  JOIN profiles p ON p.id = s.user_id
  WHERE NOT p.is_bot AND s.created_at >= p_from AND s.created_at < p_to;

  SELECT COUNT(*) INTO v_shared_in_period
  FROM sessions s
  JOIN profiles p ON p.id = s.user_id
  WHERE NOT p.is_bot AND s.is_shared = true
    AND s.created_at >= p_from AND s.created_at < p_to;

  SELECT COUNT(*) INTO v_likes_in_period
  FROM likes l
  JOIN profiles p ON p.id = l.user_id
  WHERE NOT p.is_bot AND l.created_at >= p_from AND l.created_at < p_to;

  SELECT COUNT(*) INTO v_comments_in_period
  FROM comments c
  JOIN profiles p ON p.id = c.user_id
  WHERE NOT p.is_bot AND c.created_at >= p_from AND c.created_at < p_to;

  SELECT COUNT(*) INTO v_follows_in_period
  FROM follows f
  JOIN profiles p ON p.id = f.follower_id
  WHERE NOT p.is_bot AND f.created_at >= p_from AND f.created_at < p_to;

  -- Signups per day in the period
  SELECT COALESCE(jsonb_agg(jsonb_build_object('day', day, 'count', cnt) ORDER BY day), '[]'::jsonb)
  INTO v_signups_daily
  FROM (
    SELECT (created_at AT TIME ZONE 'UTC')::date AS day, COUNT(*) AS cnt
    FROM profiles
    WHERE NOT is_bot AND created_at >= p_from AND created_at < p_to
    GROUP BY day
    ORDER BY day
  ) d;

  -- Top countries (all time, real users)
  SELECT COALESCE(jsonb_agg(jsonb_build_object('country', country, 'count', cnt) ORDER BY cnt DESC), '[]'::jsonb)
  INTO v_top_countries
  FROM (
    SELECT country, COUNT(*) AS cnt
    FROM profiles
    WHERE NOT is_bot AND country IS NOT NULL
    GROUP BY country
    ORDER BY cnt DESC
    LIMIT 10
  ) c;

  -- Belt distribution (all time, real users)
  SELECT COALESCE(jsonb_agg(jsonb_build_object('belt', belt_rank, 'count', cnt) ORDER BY ord), '[]'::jsonb)
  INTO v_top_belts
  FROM (
    SELECT belt_rank, COUNT(*) AS cnt,
      CASE belt_rank
        WHEN 'white' THEN 1
        WHEN 'blue' THEN 2
        WHEN 'purple' THEN 3
        WHEN 'brown' THEN 4
        WHEN 'black' THEN 5
        ELSE 99
      END AS ord
    FROM profiles
    WHERE NOT is_bot AND belt_rank IS NOT NULL
    GROUP BY belt_rank
  ) b;

  RETURN jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'totals', jsonb_build_object(
      'total_users', v_total_users,
      'pro_users', v_pro_users,
      'trial_active', v_trial_active,
      'trial_expired_no_convert', v_trial_expired,
      'mau_30d', v_mau
    ),
    'period_metrics', jsonb_build_object(
      'signups', v_signups_in_period,
      'sessions_created', v_sessions_in_period,
      'sessions_shared', v_shared_in_period,
      'likes', v_likes_in_period,
      'comments', v_comments_in_period,
      'follows', v_follows_in_period
    ),
    'signups_daily', v_signups_daily,
    'top_countries', v_top_countries,
    'belts', v_top_belts
  );
END;
$$;

REVOKE ALL ON FUNCTION get_admin_overview(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_admin_overview(timestamptz, timestamptz) TO service_role;

-- ------------------------------------------------------------
-- 4. RPC: get_admin_users — paginated user listing with search
--    + filters. Joins auth.users for email + last_sign_in_at.
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_admin_users(text, text, text, boolean, int, int);

CREATE OR REPLACE FUNCTION get_admin_users(
  p_search        text     DEFAULT NULL,
  p_tier          text     DEFAULT NULL,    -- 'pro' | 'trial' | 'free' | NULL
  p_country       text     DEFAULT NULL,
  p_include_bots  boolean  DEFAULT false,
  p_limit         int      DEFAULT 50,
  p_offset        int      DEFAULT 0
)
RETURNS TABLE (
  total_count          bigint,    -- total matching rows (same on every row)
  id                   uuid,
  email                text,
  display_name         text,
  username             text,
  belt_rank            text,
  belt_degrees         smallint,
  country              text,
  city                 text,
  subscription_tier    text,
  trial_ends_at        timestamptz,
  subscription_expires_at timestamptz,
  is_admin             boolean,
  is_bot               boolean,
  is_public            boolean,
  sessions_count       bigint,
  follows_count        bigint,
  last_sign_in_at      timestamptz,
  banned_until         timestamptz,
  created_at           timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH filtered AS (
    SELECT p.*, u.email, u.last_sign_in_at, u.banned_until
    FROM profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    WHERE (p_include_bots OR NOT p.is_bot)
      AND (
        p_search IS NULL OR
        p.display_name ILIKE '%' || p_search || '%' OR
        p.username     ILIKE '%' || p_search || '%' OR
        u.email        ILIKE '%' || p_search || '%'
      )
      AND (
        p_tier IS NULL OR
        (p_tier = 'pro'   AND (p.subscription_tier = 'pro' OR (p.subscription_expires_at IS NOT NULL AND p.subscription_expires_at > now()))) OR
        (p_tier = 'trial' AND p.subscription_tier = 'free' AND p.trial_ends_at IS NOT NULL AND p.trial_ends_at > now()) OR
        (p_tier = 'free'  AND p.subscription_tier = 'free' AND (p.trial_ends_at IS NULL OR p.trial_ends_at <= now()))
      )
      AND (p_country IS NULL OR p.country = p_country)
  )
  SELECT
    (SELECT COUNT(*) FROM filtered) AS total_count,
    f.id,
    f.email,
    f.display_name,
    f.username,
    f.belt_rank::text,
    f.belt_degrees,
    f.country,
    f.city,
    f.subscription_tier,
    f.trial_ends_at,
    f.subscription_expires_at,
    f.is_admin,
    f.is_bot,
    f.is_public,
    (SELECT COUNT(*) FROM sessions WHERE user_id = f.id) AS sessions_count,
    (SELECT COUNT(*) FROM follows WHERE follower_id = f.id) AS follows_count,
    f.last_sign_in_at,
    f.banned_until,
    f.created_at
  FROM filtered f
  ORDER BY f.created_at DESC
  LIMIT p_limit OFFSET p_offset;
$$;

REVOKE ALL ON FUNCTION get_admin_users(text, text, text, boolean, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_admin_users(text, text, text, boolean, int, int) TO service_role;

-- ------------------------------------------------------------
-- 5. RPC: get_admin_user_detail — full breakdown for the user
--    detail page.
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_admin_user_detail(uuid);

CREATE OR REPLACE FUNCTION get_admin_user_detail(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v jsonb;
BEGIN
  SELECT jsonb_build_object(
    'profile', to_jsonb(p),
    'auth', jsonb_build_object(
      'email', u.email,
      'email_confirmed_at', u.email_confirmed_at,
      'last_sign_in_at', u.last_sign_in_at,
      'banned_until', u.banned_until,
      'created_at', u.created_at
    ),
    'sessions', jsonb_build_object(
      'total',  (SELECT COUNT(*) FROM sessions WHERE user_id = p_user_id),
      'shared', (SELECT COUNT(*) FROM sessions WHERE user_id = p_user_id AND is_shared = true),
      'total_duration_min', (SELECT COALESCE(SUM(duration_minutes), 0) FROM sessions WHERE user_id = p_user_id),
      'last_at',(SELECT MAX(created_at) FROM sessions WHERE user_id = p_user_id)
    ),
    'social', jsonb_build_object(
      'followers',         (SELECT COUNT(*) FROM follows WHERE following_id = p_user_id),
      'following',         (SELECT COUNT(*) FROM follows WHERE follower_id  = p_user_id),
      'likes_received',    (SELECT COUNT(*) FROM likes l JOIN sessions s ON s.id = l.session_id WHERE s.user_id = p_user_id),
      'likes_given',       (SELECT COUNT(*) FROM likes WHERE user_id = p_user_id),
      'comments_received', (SELECT COUNT(*) FROM comments c JOIN sessions s ON s.id = c.session_id WHERE s.user_id = p_user_id),
      'comments_made',     (SELECT COUNT(*) FROM comments WHERE user_id = p_user_id)
    ),
    'ai_usage', jsonb_build_object(
      'total_calls',    (SELECT COUNT(*)                  FROM ai_usage_logs WHERE user_id = p_user_id),
      'total_tokens',   (SELECT COALESCE(SUM(total_tokens),0) FROM ai_usage_logs WHERE user_id = p_user_id),
      'total_cost_usd', (SELECT COALESCE(SUM(cost_usd),0)     FROM ai_usage_logs WHERE user_id = p_user_id),
      'last_at',        (SELECT MAX(created_at)               FROM ai_usage_logs WHERE user_id = p_user_id)
    ),
    'reports', jsonb_build_object(
      'against_user', (SELECT COUNT(*) FROM reports WHERE target_type = 'user' AND target_id = p_user_id),
      'made_by_user', (SELECT COUNT(*) FROM reports WHERE reporter_id = p_user_id)
    )
  )
  INTO v
  FROM profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE p.id = p_user_id;

  RETURN v;
END;
$$;

REVOKE ALL ON FUNCTION get_admin_user_detail(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION get_admin_user_detail(uuid) TO service_role;
