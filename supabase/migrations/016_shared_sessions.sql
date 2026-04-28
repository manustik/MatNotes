-- ============================================================
-- 016_shared_sessions.sql
-- MatNotes — Session sharing + Discover feed
-- ============================================================

-- ----------------------
-- Add is_shared to sessions
-- ----------------------

ALTER TABLE sessions ADD COLUMN is_shared boolean NOT NULL DEFAULT false;

CREATE INDEX idx_sessions_shared ON sessions (is_shared, date DESC)
  WHERE is_shared = true;

-- ----------------------
-- RLS: allow viewing shared sessions from public profiles
-- ----------------------

CREATE POLICY "Anyone can view shared sessions from public profiles"
  ON sessions FOR SELECT
  USING (
    is_shared = true
    AND EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = sessions.user_id
        AND p.is_public = true
    )
  );

CREATE POLICY "Anyone can view techniques of shared sessions"
  ON session_techniques FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      JOIN profiles p ON p.id = s.user_id
      WHERE s.id = session_techniques.session_id
        AND s.is_shared = true
        AND p.is_public = true
    )
  );

CREATE POLICY "Anyone can view photos of shared sessions"
  ON photos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      JOIN profiles p ON p.id = s.user_id
      WHERE s.id = photos.session_id
        AND s.is_shared = true
        AND p.is_public = true
    )
  );

-- ----------------------
-- RPC: discover feed (basic version, likes/comments added in phase 5)
-- ----------------------

CREATE OR REPLACE FUNCTION discover_feed(
  p_limit int DEFAULT 20,
  p_offset int DEFAULT 0,
  p_city text DEFAULT NULL,
  p_belt belt_rank DEFAULT NULL,
  p_gi gi_type DEFAULT NULL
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
  city text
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
    p.city
  FROM sessions s
  JOIN profiles p ON p.id = s.user_id
  WHERE s.is_shared = true
    AND p.is_public = true
    AND (p_city IS NULL OR p.city ILIKE '%' || p_city || '%')
    AND (p_belt IS NULL OR p.belt_rank = p_belt)
    AND (p_gi IS NULL OR s.gi_type = p_gi)
  ORDER BY s.date DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
