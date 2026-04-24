-- ============================================================
-- 003_seed_techniques.sql
-- MatNotes BJJ Training Journal - Default Techniques
-- ============================================================

INSERT INTO techniques (name, category, is_default, created_by) VALUES
  -- Guard (10)
  ('Closed Guard',          'guard', true, NULL),
  ('Open Guard',            'guard', true, NULL),
  ('Half Guard',            'guard', true, NULL),
  ('Butterfly Guard',       'guard', true, NULL),
  ('De La Riva',            'guard', true, NULL),
  ('Spider Guard',          'guard', true, NULL),
  ('Lasso Guard',           'guard', true, NULL),
  ('X-Guard',               'guard', true, NULL),
  ('Reverse De La Riva',    'guard', true, NULL),
  ('Rubber Guard',          'guard', true, NULL),

  -- Passes (8)
  ('Toreando',              'passes', true, NULL),
  ('Knee Slice',            'passes', true, NULL),
  ('Over-Under',            'passes', true, NULL),
  ('Leg Drag',              'passes', true, NULL),
  ('Stack Pass',            'passes', true, NULL),
  ('Long Step',             'passes', true, NULL),
  ('Smash Pass',            'passes', true, NULL),
  ('X-Pass',                'passes', true, NULL),

  -- Sweeps (8)
  ('Scissor Sweep',         'sweeps', true, NULL),
  ('Hip Bump',              'sweeps', true, NULL),
  ('Flower Sweep',          'sweeps', true, NULL),
  ('Pendulum Sweep',        'sweeps', true, NULL),
  ('Berimbolo',             'sweeps', true, NULL),
  ('Waiter Sweep',          'sweeps', true, NULL),
  ('Lumberjack Sweep',      'sweeps', true, NULL),
  ('Butterfly Sweep',       'sweeps', true, NULL),

  -- Takedowns (8)
  ('Single Leg',            'takedowns', true, NULL),
  ('Double Leg',            'takedowns', true, NULL),
  ('Osoto Gari',            'takedowns', true, NULL),
  ('Seoi Nage',             'takedowns', true, NULL),
  ('Arm Drag',              'takedowns', true, NULL),
  ('Pull Guard',            'takedowns', true, NULL),
  ('Ankle Pick',            'takedowns', true, NULL),
  ('Snap Down',             'takedowns', true, NULL),

  -- Submissions (12)
  ('Armbar',                'submissions', true, NULL),
  ('Triangle',              'submissions', true, NULL),
  ('Kimura',                'submissions', true, NULL),
  ('Guillotine',            'submissions', true, NULL),
  ('Rear Naked Choke',      'submissions', true, NULL),
  ('Omoplata',              'submissions', true, NULL),
  ('Americana',             'submissions', true, NULL),
  ('Leg Locks',             'submissions', true, NULL),
  ('Ezekiel',               'submissions', true, NULL),
  ('Darce Choke',           'submissions', true, NULL),
  ('Anaconda Choke',        'submissions', true, NULL),
  ('North-South Choke',     'submissions', true, NULL),

  -- Escapes (6)
  ('Mount Escape',          'escapes', true, NULL),
  ('Side Control Escape',   'escapes', true, NULL),
  ('Back Escape',           'escapes', true, NULL),
  ('Turtle Recovery',       'escapes', true, NULL),
  ('Leg Lock Defense',      'escapes', true, NULL),
  ('Submission Defense',    'escapes', true, NULL),

  -- Positions (8)
  ('Mount',                 'positions', true, NULL),
  ('Back Control',          'positions', true, NULL),
  ('Side Control',          'positions', true, NULL),
  ('Knee on Belly',         'positions', true, NULL),
  ('North-South',           'positions', true, NULL),
  ('Half Guard Top',        'positions', true, NULL),
  ('Turtle Top',            'positions', true, NULL),
  ('Closed Guard Top',      'positions', true, NULL),

  -- Transitions (8)
  ('Shrimping',             'transitions', true, NULL),
  ('Granby Roll',           'transitions', true, NULL),
  ('Inversions',            'transitions', true, NULL),
  ('Re-Guard',              'transitions', true, NULL),
  ('Berimbolo Entry',       'transitions', true, NULL),
  ('Leg Drag Transition',   'transitions', true, NULL),
  ('Wrestling Up',          'transitions', true, NULL),
  ('Technical Stand Up',    'transitions', true, NULL);
