-- ============================================================
-- 027_following_feed.sql
-- MatNotes — Feed filtered by followed users
-- ============================================================

CREATE OR REPLACE FUNCTION following_feed(
  p_limit int DEFAULT 20,
  p_offset int DEFAULT 0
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
    CASE WHEN p.is_public THEN p.country ELSE NULL END,
    CASE WHEN p.is_public THEN p.city ELSE NULL END,
    (SELECT count(*) FROM likes l WHERE l.session_id = s.id),
    (SELECT count(*) FROM comments c WHERE c.session_id = s.id)
  FROM sessions s
  JOIN profiles p ON p.id = s.user_id
  WHERE s.is_shared = true
    AND EXISTS (
      SELECT 1 FROM follows f
      WHERE f.follower_id = auth.uid()
        AND f.following_id = s.user_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.blocker_id = auth.uid() AND b.blocked_id = s.user_id
    )
  ORDER BY s.date DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
