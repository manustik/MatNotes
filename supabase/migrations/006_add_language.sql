-- ============================================================
-- 006_add_language.sql
-- MatNotes — Language preference
-- ============================================================

ALTER TABLE profiles ADD COLUMN language text NOT NULL DEFAULT 'en';
