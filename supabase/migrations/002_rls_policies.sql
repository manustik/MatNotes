-- ============================================================
-- 002_rls_policies.sql
-- MatNotes BJJ Training Journal - Row Level Security
-- ============================================================

-- ----------------------
-- Enable RLS on all tables
-- ----------------------

ALTER TABLE profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE techniques         ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions           ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_techniques ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_summaries       ENABLE ROW LEVEL SECURITY;

-- ----------------------
-- profiles
-- ----------------------

CREATE POLICY "Users can view their own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Insert is handled by the trigger below (on auth.users creation)

-- ----------------------
-- sessions
-- ----------------------

CREATE POLICY "Users can view their own sessions"
  ON sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own sessions"
  ON sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own sessions"
  ON sessions FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own sessions"
  ON sessions FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------
-- session_techniques
-- ----------------------

CREATE POLICY "Users can view their own session techniques"
  ON session_techniques FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = session_techniques.session_id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert techniques for their own sessions"
  ON session_techniques FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = session_techniques.session_id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete techniques from their own sessions"
  ON session_techniques FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = session_techniques.session_id
        AND s.user_id = auth.uid()
    )
  );

-- ----------------------
-- techniques
-- ----------------------

CREATE POLICY "Anyone can read default techniques"
  ON techniques FOR SELECT
  USING (is_default = true OR created_by = auth.uid());

CREATE POLICY "Users can insert custom techniques"
  ON techniques FOR INSERT
  WITH CHECK (auth.uid() = created_by AND is_default = false);

CREATE POLICY "Users can update their own custom techniques"
  ON techniques FOR UPDATE
  USING (auth.uid() = created_by AND is_default = false)
  WITH CHECK (auth.uid() = created_by AND is_default = false);

CREATE POLICY "Users can delete their own custom techniques"
  ON techniques FOR DELETE
  USING (auth.uid() = created_by AND is_default = false);

-- ----------------------
-- photos
-- ----------------------

CREATE POLICY "Users can view photos of their own sessions"
  ON photos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = photos.session_id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert photos for their own sessions"
  ON photos FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = photos.session_id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update photos of their own sessions"
  ON photos FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = photos.session_id
        AND s.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = photos.session_id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete photos of their own sessions"
  ON photos FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = photos.session_id
        AND s.user_id = auth.uid()
    )
  );

-- ----------------------
-- ai_summaries
-- ----------------------

CREATE POLICY "Users can view their own AI summaries"
  ON ai_summaries FOR SELECT
  USING (auth.uid() = user_id);

-- ----------------------
-- Auto-create profile on new auth user
-- ----------------------

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'display_name', NEW.raw_user_meta_data ->> 'full_name'),
    NEW.raw_user_meta_data ->> 'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();
