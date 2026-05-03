-- ============================================================
-- 028_ai_usage_logs.sql
-- MatNotes — AI token usage tracking + admin flag
--
-- SAFE FOR PRODUCTION:
--  * Only ADDs new objects (table, column, indexes, policies, RPCs)
--  * Uses IF NOT EXISTS / IF EXISTS guards everywhere
--  * Does NOT touch existing user data
--  * No destructive operations
-- ============================================================

-- ------------------------------------------------------------
-- 1. is_admin flag on profiles (used by /admin endpoints)
-- ------------------------------------------------------------
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

-- ------------------------------------------------------------
-- 2. ai_usage_logs — one row per AI call (success or failure)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  feature         text        NOT NULL,        -- insights | weekly_summary | post_session_tip | daily_suggestion | sparring_analysis
  model           text        NOT NULL,        -- e.g. google/gemini-2.5-flash
  input_tokens    integer     NOT NULL DEFAULT 0,
  output_tokens   integer     NOT NULL DEFAULT 0,
  total_tokens    integer     NOT NULL DEFAULT 0,
  cost_usd        numeric(12,6) NOT NULL DEFAULT 0,
  success         boolean     NOT NULL DEFAULT true,
  error_message   text,
  duration_ms     integer,                     -- optional latency tracking
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Indexes for the queries we'll actually run
CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_created
  ON ai_usage_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created
  ON ai_usage_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_feature
  ON ai_usage_logs (feature);

-- ------------------------------------------------------------
-- 3. RLS — users can read their own logs, admins can read all
--    Inserts only happen via service_role (no INSERT policy)
-- ------------------------------------------------------------
ALTER TABLE ai_usage_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own ai usage" ON ai_usage_logs;
CREATE POLICY "Users can read own ai usage"
  ON ai_usage_logs
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can read all ai usage" ON ai_usage_logs;
CREATE POLICY "Admins can read all ai usage"
  ON ai_usage_logs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.is_admin = true
    )
  );

-- ------------------------------------------------------------
-- 4. RPC: per-user aggregate (admin-only via app guard)
--    Returns totals + cost per user for a given period.
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_ai_usage_by_user(timestamptz, timestamptz);

CREATE OR REPLACE FUNCTION get_ai_usage_by_user(
  p_from timestamptz DEFAULT (now() - interval '30 days'),
  p_to   timestamptz DEFAULT now()
)
RETURNS TABLE (
  user_id          uuid,
  display_name     text,
  username         text,
  subscription_tier text,
  total_calls      bigint,
  total_input      bigint,
  total_output     bigint,
  total_tokens     bigint,
  total_cost_usd   numeric,
  last_call_at     timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    l.user_id,
    p.display_name,
    p.username,
    p.subscription_tier,
    COUNT(*)                       AS total_calls,
    COALESCE(SUM(l.input_tokens), 0)  AS total_input,
    COALESCE(SUM(l.output_tokens), 0) AS total_output,
    COALESCE(SUM(l.total_tokens), 0)  AS total_tokens,
    COALESCE(SUM(l.cost_usd), 0)      AS total_cost_usd,
    MAX(l.created_at)              AS last_call_at
  FROM ai_usage_logs l
  JOIN profiles p ON p.id = l.user_id
  WHERE l.created_at >= p_from
    AND l.created_at <  p_to
  GROUP BY l.user_id, p.display_name, p.username, p.subscription_tier
  ORDER BY total_cost_usd DESC;
$$;

-- ------------------------------------------------------------
-- 5. RPC: per-feature aggregate
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_ai_usage_by_feature(timestamptz, timestamptz);

CREATE OR REPLACE FUNCTION get_ai_usage_by_feature(
  p_from timestamptz DEFAULT (now() - interval '30 days'),
  p_to   timestamptz DEFAULT now()
)
RETURNS TABLE (
  feature        text,
  total_calls    bigint,
  total_tokens   bigint,
  total_cost_usd numeric,
  avg_tokens     numeric,
  success_rate   numeric
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    feature,
    COUNT(*)                                   AS total_calls,
    COALESCE(SUM(total_tokens), 0)             AS total_tokens,
    COALESCE(SUM(cost_usd), 0)                 AS total_cost_usd,
    ROUND(AVG(total_tokens)::numeric, 1)       AS avg_tokens,
    ROUND(
      (COUNT(*) FILTER (WHERE success))::numeric / NULLIF(COUNT(*), 0) * 100,
      2
    )                                          AS success_rate
  FROM ai_usage_logs
  WHERE created_at >= p_from
    AND created_at <  p_to
  GROUP BY feature
  ORDER BY total_cost_usd DESC;
$$;

-- ------------------------------------------------------------
-- 6. RPC: daily totals (for time-series chart)
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS get_ai_usage_daily(timestamptz, timestamptz);

CREATE OR REPLACE FUNCTION get_ai_usage_daily(
  p_from timestamptz DEFAULT (now() - interval '30 days'),
  p_to   timestamptz DEFAULT now()
)
RETURNS TABLE (
  day            date,
  total_calls    bigint,
  total_tokens   bigint,
  total_cost_usd numeric
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (created_at AT TIME ZONE 'UTC')::date AS day,
    COUNT(*)                              AS total_calls,
    COALESCE(SUM(total_tokens), 0)        AS total_tokens,
    COALESCE(SUM(cost_usd), 0)            AS total_cost_usd
  FROM ai_usage_logs
  WHERE created_at >= p_from
    AND created_at <  p_to
  GROUP BY day
  ORDER BY day;
$$;

-- ------------------------------------------------------------
-- 7. Grants — RPCs are SECURITY DEFINER but we still need
--    EXECUTE granted to authenticated. The app-level admin
--    guard enforces who actually receives the data.
-- ------------------------------------------------------------
GRANT EXECUTE ON FUNCTION get_ai_usage_by_user(timestamptz, timestamptz)    TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_ai_usage_by_feature(timestamptz, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_ai_usage_daily(timestamptz, timestamptz)      TO authenticated, service_role;
