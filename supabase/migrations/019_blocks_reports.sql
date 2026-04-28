-- ============================================================
-- 019_blocks_reports.sql
-- MatNotes — Block/report system
-- ============================================================

-- ----------------------
-- Blocks table
-- ----------------------

CREATE TABLE blocks (
  blocker_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id != blocked_id)
);

CREATE INDEX idx_blocks_blocker ON blocks (blocker_id);
CREATE INDEX idx_blocks_blocked ON blocks (blocked_id);

ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own blocks"
  ON blocks FOR SELECT
  USING (auth.uid() = blocker_id);

CREATE POLICY "Users can block others"
  ON blocks FOR INSERT
  WITH CHECK (auth.uid() = blocker_id);

CREATE POLICY "Users can unblock"
  ON blocks FOR DELETE
  USING (auth.uid() = blocker_id);

-- ----------------------
-- Reports table
-- ----------------------

CREATE TYPE report_target_type AS ENUM ('user', 'session', 'comment');

CREATE TABLE reports (
  id          uuid               PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid               NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type report_target_type NOT NULL,
  target_id   uuid               NOT NULL,
  reason      text               NOT NULL CHECK (char_length(reason) > 0 AND char_length(reason) <= 500),
  created_at  timestamptz        NOT NULL DEFAULT now()
);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own reports"
  ON reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

-- ----------------------
-- Update discover_feed to exclude blocked users (bidirectional)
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
    AND NOT EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.blocker_id = auth.uid() AND b.blocked_id = s.user_id
    )
    AND NOT EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.blocker_id = s.user_id AND b.blocked_id = auth.uid()
    )
  ORDER BY s.date DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
