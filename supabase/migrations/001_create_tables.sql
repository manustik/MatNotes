-- ============================================================
-- 001_create_tables.sql
-- MatNotes BJJ Training Journal - Schema
-- ============================================================

-- ----------------------
-- Enums
-- ----------------------

CREATE TYPE belt_rank AS ENUM ('white', 'blue', 'purple', 'brown', 'black');

CREATE TYPE theme AS ENUM ('dark', 'light');

CREATE TYPE technique_category AS ENUM (
  'guard',
  'passes',
  'sweeps',
  'takedowns',
  'submissions',
  'escapes',
  'positions',
  'transitions'
);

-- ----------------------
-- Tables
-- ----------------------

-- Profiles (extends Supabase auth.users)
CREATE TABLE profiles (
  id            uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name  text,
  avatar_url    text,
  belt_rank     belt_rank   NOT NULL DEFAULT 'white',
  belt_degrees  int         NOT NULL DEFAULT 0,
  weekly_goal   int         NOT NULL DEFAULT 3,
  ai_frequency  int         NOT NULL DEFAULT 7,
  theme         theme       NOT NULL DEFAULT 'dark',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Techniques catalogue
CREATE TABLE techniques (
  id          uuid               PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text               NOT NULL,
  category    technique_category NOT NULL,
  icon_slug   text,
  is_default  boolean            NOT NULL DEFAULT true,
  created_by  uuid               REFERENCES auth.users(id),
  created_at  timestamptz        NOT NULL DEFAULT now(),

  UNIQUE (name, category, created_by)
);

-- Training sessions
CREATE TABLE sessions (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date                  timestamptz NOT NULL DEFAULT now(),
  notes                 text,
  rating                int         CHECK (rating >= 0 AND rating <= 10),
  rating_fun            int         CHECK (rating_fun >= 0 AND rating_fun <= 10),
  rating_effort         int         CHECK (rating_effort >= 0 AND rating_effort <= 10),
  rating_effectiveness  int         CHECK (rating_effectiveness >= 0 AND rating_effectiveness <= 10),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_sessions_user_date ON sessions (user_id, date DESC);

-- Session <-> Technique join table
CREATE TABLE session_techniques (
  session_id   uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  technique_id uuid NOT NULL REFERENCES techniques(id) ON DELETE CASCADE,

  PRIMARY KEY (session_id, technique_id)
);

-- Session photos
CREATE TABLE photos (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id   uuid        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  storage_path text        NOT NULL,
  caption      text,
  sort_order   int         NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- AI-generated periodic summaries
CREATE TABLE ai_summaries (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  period_end   timestamptz NOT NULL,
  content      jsonb       NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_summaries_user_created ON ai_summaries (user_id, created_at DESC);

-- ----------------------
-- updated_at trigger
-- ----------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_sessions_updated_at
  BEFORE UPDATE ON sessions
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
