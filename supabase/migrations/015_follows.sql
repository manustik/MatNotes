-- ============================================================
-- 015_follows.sql
-- MatNotes — Follow system
-- ============================================================

-- ----------------------
-- Follows table
-- ----------------------

CREATE TABLE follows (
  follower_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id != following_id)
);

CREATE INDEX idx_follows_follower ON follows (follower_id);
CREATE INDEX idx_follows_following ON follows (following_id);

-- ----------------------
-- RLS
-- ----------------------

ALTER TABLE follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view follows"
  ON follows FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can follow others"
  ON follows FOR INSERT
  WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow"
  ON follows FOR DELETE
  USING (auth.uid() = follower_id);

-- ----------------------
-- RPC: get follow counts for a user
-- ----------------------

CREATE OR REPLACE FUNCTION get_follow_counts(target_user_id uuid)
RETURNS TABLE(followers_count bigint, following_count bigint) AS $$
BEGIN
  RETURN QUERY
  SELECT
    (SELECT count(*) FROM follows WHERE following_id = target_user_id),
    (SELECT count(*) FROM follows WHERE follower_id = target_user_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------
-- RPC: check if current user follows a target
-- ----------------------

CREATE OR REPLACE FUNCTION is_following(target_user_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM follows
    WHERE follower_id = auth.uid()
      AND following_id = target_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------
-- RPC: get followers list with profile data
-- ----------------------

CREATE OR REPLACE FUNCTION get_followers(target_user_id uuid, p_limit int DEFAULT 50, p_offset int DEFAULT 0)
RETURNS TABLE(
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
    p.id, p.display_name, p.username, p.avatar_url, p.belt_rank, p.city
  FROM follows f
  JOIN profiles p ON p.id = f.follower_id
  WHERE f.following_id = target_user_id
  ORDER BY f.created_at DESC
  LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------
-- RPC: get following list with profile data
-- ----------------------

CREATE OR REPLACE FUNCTION get_following(target_user_id uuid, p_limit int DEFAULT 50, p_offset int DEFAULT 0)
RETURNS TABLE(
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
    p.id, p.display_name, p.username, p.avatar_url, p.belt_rank, p.city
  FROM follows f
  JOIN profiles p ON p.id = f.following_id
  WHERE f.follower_id = target_user_id
  ORDER BY f.created_at DESC
  LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
