-- ============================================================
-- 018_notifications.sql
-- MatNotes — Notifications with auto-creation triggers
-- ============================================================

CREATE TYPE notification_type AS ENUM ('new_follower', 'like', 'comment');

CREATE TABLE notifications (
  id         uuid              PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid              NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type       notification_type NOT NULL,
  actor_id   uuid              NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_id  uuid,
  read       boolean           NOT NULL DEFAULT false,
  created_at timestamptz       NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON notifications (user_id, read, created_at DESC);
CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------
-- Trigger: notify on follow
-- ----------------------

CREATE OR REPLACE FUNCTION notify_on_follow()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO notifications (user_id, type, actor_id)
  VALUES (NEW.following_id, 'new_follower', NEW.follower_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_follow
  AFTER INSERT ON follows
  FOR EACH ROW
  EXECUTE FUNCTION notify_on_follow();

-- ----------------------
-- Trigger: notify on like (don't notify self-likes)
-- ----------------------

CREATE OR REPLACE FUNCTION notify_on_like()
RETURNS TRIGGER AS $$
DECLARE
  session_owner uuid;
BEGIN
  SELECT user_id INTO session_owner FROM sessions WHERE id = NEW.session_id;
  IF session_owner IS NOT NULL AND session_owner != NEW.user_id THEN
    INSERT INTO notifications (user_id, type, actor_id, target_id)
    VALUES (session_owner, 'like', NEW.user_id, NEW.session_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_like
  AFTER INSERT ON likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_on_like();

-- ----------------------
-- Trigger: notify on comment (don't notify self-comments)
-- ----------------------

CREATE OR REPLACE FUNCTION notify_on_comment()
RETURNS TRIGGER AS $$
DECLARE
  session_owner uuid;
BEGIN
  SELECT user_id INTO session_owner FROM sessions WHERE id = NEW.session_id;
  IF session_owner IS NOT NULL AND session_owner != NEW.user_id THEN
    INSERT INTO notifications (user_id, type, actor_id, target_id)
    VALUES (session_owner, 'comment', NEW.user_id, NEW.session_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_comment
  AFTER INSERT ON comments
  FOR EACH ROW
  EXECUTE FUNCTION notify_on_comment();
