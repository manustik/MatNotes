-- ============================================================
-- 004_bjj_features.sql
-- MatNotes — BJJ-specific features
-- ============================================================

-- ─── NEW ENUMS ─────────────────────────────────────
CREATE TYPE gi_type AS ENUM ('gi', 'nogi', 'both');
CREATE TYPE session_type AS ENUM ('drilling', 'sparring', 'open_mat', 'competition', 'private');
CREATE TYPE sparring_result AS ENUM ('submission', 'submitted', 'positional_win', 'positional_loss', 'draw', 'reset');
CREATE TYPE match_result AS ENUM ('win_submission', 'win_points', 'win_advantage', 'win_decision', 'win_dq', 'loss_submission', 'loss_points', 'loss_advantage', 'loss_decision', 'loss_dq', 'draw');

-- ─── ALTER SESSIONS TABLE ──────────────────────────
ALTER TABLE sessions ADD COLUMN gi_type gi_type;
ALTER TABLE sessions ADD COLUMN session_type session_type;
ALTER TABLE sessions ADD COLUMN duration_minutes int CHECK (duration_minutes > 0 AND duration_minutes <= 600);

-- ─── SPARRING ROUNDS ───────────────────────────────
CREATE TABLE sparring_rounds (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id      uuid        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  partner_name    text        NOT NULL,
  result          sparring_result,
  submission_used text,
  notes           text,
  round_number    int         NOT NULL DEFAULT 1,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_sparring_rounds_session ON sparring_rounds(session_id);

-- ─── WEIGHT ENTRIES ────────────────────────────────
CREATE TABLE weight_entries (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  weight_kg   numeric(5,2) NOT NULL,
  date        date        NOT NULL DEFAULT CURRENT_DATE,
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now(),

  UNIQUE (user_id, date)
);

CREATE INDEX idx_weight_entries_user_date ON weight_entries(user_id, date DESC);

-- ─── COMPETITIONS ──────────────────────────────────
CREATE TABLE competitions (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          text        NOT NULL,
  date          date        NOT NULL,
  location      text,
  weight_class  text,
  gi_nogi       gi_type,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_competitions_user_date ON competitions(user_id, date DESC);

CREATE TABLE competition_matches (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id  uuid        NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  opponent_name   text        NOT NULL,
  result          match_result,
  submission_used text,
  match_number    int         NOT NULL DEFAULT 1,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_competition_matches_comp ON competition_matches(competition_id);

-- ─── GAME PLANS ────────────────────────────────────
CREATE TABLE game_plans (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        text        NOT NULL,
  position    text,
  notes       text,
  sort_order  int         NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_game_plans_user ON game_plans(user_id);

CREATE TABLE game_plan_techniques (
  game_plan_id  uuid  NOT NULL REFERENCES game_plans(id) ON DELETE CASCADE,
  technique_id  uuid  NOT NULL REFERENCES techniques(id) ON DELETE CASCADE,
  priority      int   NOT NULL DEFAULT 2 CHECK (priority >= 1 AND priority <= 3),

  PRIMARY KEY (game_plan_id, technique_id)
);

-- ─── BELT CURRICULUM PROGRESS ──────────────────────
CREATE TABLE belt_curriculum_progress (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  technique_id  uuid        NOT NULL REFERENCES techniques(id) ON DELETE CASCADE,
  belt_level    belt_rank   NOT NULL,
  completed     boolean     NOT NULL DEFAULT false,
  completed_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),

  UNIQUE (user_id, technique_id, belt_level)
);

CREATE INDEX idx_belt_curriculum_user ON belt_curriculum_progress(user_id, belt_level);

-- ─── RLS POLICIES ──────────────────────────────────

-- Sparring rounds (via session ownership)
ALTER TABLE sparring_rounds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own sparring rounds"
  ON sparring_rounds FOR SELECT
  USING (EXISTS (SELECT 1 FROM sessions s WHERE s.id = sparring_rounds.session_id AND s.user_id = auth.uid()));

CREATE POLICY "Users can insert sparring rounds for their own sessions"
  ON sparring_rounds FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM sessions s WHERE s.id = sparring_rounds.session_id AND s.user_id = auth.uid()));

CREATE POLICY "Users can update their own sparring rounds"
  ON sparring_rounds FOR UPDATE
  USING (EXISTS (SELECT 1 FROM sessions s WHERE s.id = sparring_rounds.session_id AND s.user_id = auth.uid()));

CREATE POLICY "Users can delete their own sparring rounds"
  ON sparring_rounds FOR DELETE
  USING (EXISTS (SELECT 1 FROM sessions s WHERE s.id = sparring_rounds.session_id AND s.user_id = auth.uid()));

-- Weight entries
ALTER TABLE weight_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own weight entries" ON weight_entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own weight entries" ON weight_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own weight entries" ON weight_entries FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own weight entries" ON weight_entries FOR DELETE USING (auth.uid() = user_id);

-- Competitions
ALTER TABLE competitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own competitions" ON competitions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own competitions" ON competitions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own competitions" ON competitions FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own competitions" ON competitions FOR DELETE USING (auth.uid() = user_id);

-- Competition matches (via competition ownership)
ALTER TABLE competition_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own competition matches"
  ON competition_matches FOR SELECT
  USING (EXISTS (SELECT 1 FROM competitions c WHERE c.id = competition_matches.competition_id AND c.user_id = auth.uid()));

CREATE POLICY "Users can insert matches for their own competitions"
  ON competition_matches FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM competitions c WHERE c.id = competition_matches.competition_id AND c.user_id = auth.uid()));

CREATE POLICY "Users can update their own competition matches"
  ON competition_matches FOR UPDATE
  USING (EXISTS (SELECT 1 FROM competitions c WHERE c.id = competition_matches.competition_id AND c.user_id = auth.uid()));

CREATE POLICY "Users can delete their own competition matches"
  ON competition_matches FOR DELETE
  USING (EXISTS (SELECT 1 FROM competitions c WHERE c.id = competition_matches.competition_id AND c.user_id = auth.uid()));

-- Game plans
ALTER TABLE game_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own game plans" ON game_plans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own game plans" ON game_plans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own game plans" ON game_plans FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own game plans" ON game_plans FOR DELETE USING (auth.uid() = user_id);

-- Game plan techniques (via game plan ownership)
ALTER TABLE game_plan_techniques ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own game plan techniques"
  ON game_plan_techniques FOR SELECT
  USING (EXISTS (SELECT 1 FROM game_plans gp WHERE gp.id = game_plan_techniques.game_plan_id AND gp.user_id = auth.uid()));

CREATE POLICY "Users can insert techniques for their own game plans"
  ON game_plan_techniques FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM game_plans gp WHERE gp.id = game_plan_techniques.game_plan_id AND gp.user_id = auth.uid()));

CREATE POLICY "Users can delete techniques from their own game plans"
  ON game_plan_techniques FOR DELETE
  USING (EXISTS (SELECT 1 FROM game_plans gp WHERE gp.id = game_plan_techniques.game_plan_id AND gp.user_id = auth.uid()));

-- Belt curriculum progress
ALTER TABLE belt_curriculum_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own curriculum progress" ON belt_curriculum_progress FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own curriculum progress" ON belt_curriculum_progress FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own curriculum progress" ON belt_curriculum_progress FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own curriculum progress" ON belt_curriculum_progress FOR DELETE USING (auth.uid() = user_id);

-- ─── TRIGGERS ──────────────────────────────────────
CREATE TRIGGER trg_competitions_updated_at
  BEFORE UPDATE ON competitions
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_game_plans_updated_at
  BEFORE UPDATE ON game_plans
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
