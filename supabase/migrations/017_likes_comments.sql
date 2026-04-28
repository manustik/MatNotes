-- ============================================================
-- 017_likes_comments.sql
-- MatNotes — Likes and comments
-- ============================================================

-- ----------------------
-- Likes table
-- ----------------------

CREATE TABLE likes (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE (user_id, session_id)
);

CREATE INDEX idx_likes_session ON likes (session_id);
CREATE INDEX idx_likes_user ON likes (user_id);

ALTER TABLE likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view likes"
  ON likes FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can like sessions"
  ON likes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike"
  ON likes FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------
-- Comments table
-- ----------------------

CREATE TABLE comments (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  content    text        NOT NULL CHECK (char_length(content) > 0 AND char_length(content) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_comments_session ON comments (session_id, created_at);
CREATE INDEX idx_comments_user ON comments (user_id);

ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view comments on shared sessions"
  ON comments FOR SELECT
  USING (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM sessions s WHERE s.id = comments.session_id AND s.is_shared = true
    )
  );

CREATE POLICY "Users can comment on shared sessions"
  ON comments FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM sessions s WHERE s.id = comments.session_id AND s.is_shared = true
    )
  );

CREATE POLICY "Users can delete their own comments"
  ON comments FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------
-- Update discover_feed RPC with likes_count and comments_count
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
  ORDER BY s.date DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
