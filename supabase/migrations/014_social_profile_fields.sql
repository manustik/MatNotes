-- ============================================================
-- 014_social_profile_fields.sql
-- MatNotes — Social profile fields (username, city, bio, privacy, social links)
-- ============================================================

-- ----------------------
-- Add social columns to profiles
-- ----------------------

ALTER TABLE profiles ADD COLUMN username text UNIQUE;
ALTER TABLE profiles ADD COLUMN city text;
ALTER TABLE profiles ADD COLUMN bio text;
ALTER TABLE profiles ADD COLUMN is_public boolean NOT NULL DEFAULT true;

-- Username: lowercase alphanumeric + underscores, 3-30 chars
ALTER TABLE profiles ADD CONSTRAINT chk_username_format
  CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,30}$');

-- Bio: max 160 chars
ALTER TABLE profiles ADD CONSTRAINT chk_bio_length
  CHECK (bio IS NULL OR char_length(bio) <= 160);

-- Indexes
CREATE INDEX idx_profiles_username ON profiles (username) WHERE username IS NOT NULL;
CREATE INDEX idx_profiles_city ON profiles (city) WHERE city IS NOT NULL;
CREATE INDEX idx_profiles_is_public ON profiles (is_public) WHERE is_public = true;

-- ----------------------
-- Social links table
-- ----------------------

CREATE TYPE social_platform AS ENUM (
  'instagram', 'x', 'facebook', 'youtube', 'tiktok', 'linkedin', 'website'
);

CREATE TABLE social_links (
  id         uuid            PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid            NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform   social_platform NOT NULL,
  url        text            NOT NULL,
  created_at timestamptz     NOT NULL DEFAULT now(),

  UNIQUE (user_id, platform)
);

CREATE INDEX idx_social_links_user ON social_links (user_id);

-- ----------------------
-- RLS for social_links
-- ----------------------

ALTER TABLE social_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view social links of public profiles or own"
  ON social_links FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = social_links.user_id
        AND p.is_public = true
    )
  );

CREATE POLICY "Users can insert their own social links"
  ON social_links FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own social links"
  ON social_links FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own social links"
  ON social_links FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------
-- Update profiles RLS: allow viewing public profiles
-- ----------------------

DROP POLICY "Users can view their own profile" ON profiles;

CREATE POLICY "Users can view own or public profiles"
  ON profiles FOR SELECT
  USING (auth.uid() = id OR is_public = true);

-- ----------------------
-- Update handle_new_user trigger (add is_public default)
-- ----------------------

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url, is_public)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'display_name', NEW.raw_user_meta_data ->> 'full_name'),
    NEW.raw_user_meta_data ->> 'avatar_url',
    true
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ----------------------
-- RPC: check username availability
-- ----------------------

CREATE OR REPLACE FUNCTION check_username_available(desired_username text)
RETURNS boolean AS $$
BEGIN
  RETURN NOT EXISTS (
    SELECT 1 FROM profiles WHERE username = lower(desired_username)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
