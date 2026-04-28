-- ============================================================
-- 024_discover_feed_country.sql
-- MatNotes — Add country to discover_feed RPC
-- ============================================================

DROP FUNCTION IF EXISTS discover_feed(int, int, text, belt_rank, gi_type, session_type, timestamptz, timestamptz, text);

CREATE OR REPLACE FUNCTION discover_feed(
  p_limit int DEFAULT 20,
  p_offset int DEFAULT 0,
  p_city text DEFAULT NULL,
  p_belt belt_rank DEFAULT NULL,
  p_gi gi_type DEFAULT NULL,
  p_session_type session_type DEFAULT NULL,
  p_date_from timestamptz DEFAULT NULL,
  p_date_to timestamptz DEFAULT NULL,
  p_sort text DEFAULT 'recent'
)
RETURNS TABLE(
  session_id uuid,
  session_date timestamptz,
  session_notes text,
  session_rating int,
  session_gi_type gi_type,
  session_type session_type,
  session_duration int,
  user_id uuid,
  display_name text,
  username text,
  avatar_url text,
  belt_rank belt_rank,
  country text,
  city text,
  likes_count bigint,
  comments_count bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.date,
    s.notes,
    s.rating,
    s.gi_type,
    s.session_type,
    s.duration_minutes,
    p.id,
    p.display_name,
    p.username,
    p.avatar_url,
    p.belt_rank,
    p.country,
    p.city,
    (SELECT count(*) FROM likes l WHERE l.session_id = s.id),
    (SELECT count(*) FROM comments c WHERE c.session_id = s.id)
  FROM sessions s
  JOIN profiles p ON p.id = s.user_id
  WHERE s.is_shared = true
    AND p.is_public = true
    AND (p_city IS NULL OR p.city ILIKE '%' || p_city || '%')
    AND (p_belt IS NULL OR p.belt_rank = p_belt)
    AND (p_gi IS NULL OR s.gi_type = p_gi)
    AND (p_session_type IS NULL OR s.session_type = p_session_type)
    AND (p_date_from IS NULL OR s.date >= p_date_from)
    AND (p_date_to IS NULL OR s.date <= p_date_to)
    AND NOT EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.blocker_id = auth.uid() AND b.blocked_id = s.user_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.blocker_id = s.user_id AND b.blocked_id = auth.uid()
    )
  ORDER BY
    CASE WHEN p_sort = 'recent' THEN s.date END DESC,
    CASE WHEN p_sort = 'popular' THEN (SELECT count(*) FROM likes l WHERE l.session_id = s.id) END DESC,
    s.date DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
