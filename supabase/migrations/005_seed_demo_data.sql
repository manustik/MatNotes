-- ============================================================
-- 005_seed_demo_data.sql
-- MatNotes — Demo training data for AI testing
-- Run AFTER logging in with your user account
-- Replace YOUR_USER_ID with your actual auth.users id
-- ============================================================

-- First, get your user ID. Run this separately if needed:
-- SELECT id FROM auth.users LIMIT 1;

DO $$
DECLARE
  uid uuid;
  s1 uuid; s2 uuid; s3 uuid; s4 uuid; s5 uuid;
  s6 uuid; s7 uuid; s8 uuid; s9 uuid; s10 uuid;
  s11 uuid; s12 uuid; s13 uuid; s14 uuid; s15 uuid;
  s16 uuid; s17 uuid; s18 uuid; s19 uuid; s20 uuid;
  t_closed_guard uuid; t_half_guard uuid; t_butterfly uuid; t_dlr uuid; t_spider uuid;
  t_toreando uuid; t_knee_slice uuid; t_over_under uuid; t_leg_drag uuid;
  t_scissor uuid; t_hip_bump uuid; t_butterfly_sweep uuid; t_pendulum uuid;
  t_single_leg uuid; t_double_leg uuid; t_arm_drag uuid;
  t_armbar uuid; t_triangle uuid; t_kimura uuid; t_guillotine uuid; t_rnc uuid; t_omoplata uuid; t_darce uuid; t_leg_locks uuid;
  t_mount_escape uuid; t_sc_escape uuid; t_back_escape uuid;
  t_mount uuid; t_back_control uuid; t_side_control uuid; t_kob uuid;
  t_shrimping uuid; t_granby uuid; t_reguard uuid;
BEGIN
  -- Get the first user
  SELECT id INTO uid FROM auth.users LIMIT 1;
  IF uid IS NULL THEN
    RAISE EXCEPTION 'No user found. Please register first.';
  END IF;

  -- Get technique IDs
  SELECT id INTO t_closed_guard FROM techniques WHERE name = 'Closed Guard' AND is_default = true LIMIT 1;
  SELECT id INTO t_half_guard FROM techniques WHERE name = 'Half Guard' AND is_default = true LIMIT 1;
  SELECT id INTO t_butterfly FROM techniques WHERE name = 'Butterfly Guard' AND is_default = true LIMIT 1;
  SELECT id INTO t_dlr FROM techniques WHERE name = 'De La Riva' AND is_default = true LIMIT 1;
  SELECT id INTO t_spider FROM techniques WHERE name = 'Spider Guard' AND is_default = true LIMIT 1;
  SELECT id INTO t_toreando FROM techniques WHERE name = 'Toreando' AND is_default = true LIMIT 1;
  SELECT id INTO t_knee_slice FROM techniques WHERE name = 'Knee Slice' AND is_default = true LIMIT 1;
  SELECT id INTO t_over_under FROM techniques WHERE name = 'Over-Under' AND is_default = true LIMIT 1;
  SELECT id INTO t_leg_drag FROM techniques WHERE name = 'Leg Drag' AND is_default = true LIMIT 1;
  SELECT id INTO t_scissor FROM techniques WHERE name = 'Scissor Sweep' AND is_default = true LIMIT 1;
  SELECT id INTO t_hip_bump FROM techniques WHERE name = 'Hip Bump' AND is_default = true LIMIT 1;
  SELECT id INTO t_butterfly_sweep FROM techniques WHERE name = 'Butterfly Sweep' AND is_default = true LIMIT 1;
  SELECT id INTO t_pendulum FROM techniques WHERE name = 'Pendulum Sweep' AND is_default = true LIMIT 1;
  SELECT id INTO t_single_leg FROM techniques WHERE name = 'Single Leg' AND is_default = true LIMIT 1;
  SELECT id INTO t_double_leg FROM techniques WHERE name = 'Double Leg' AND is_default = true LIMIT 1;
  SELECT id INTO t_arm_drag FROM techniques WHERE name = 'Arm Drag' AND is_default = true LIMIT 1;
  SELECT id INTO t_armbar FROM techniques WHERE name = 'Armbar' AND is_default = true LIMIT 1;
  SELECT id INTO t_triangle FROM techniques WHERE name = 'Triangle' AND is_default = true LIMIT 1;
  SELECT id INTO t_kimura FROM techniques WHERE name = 'Kimura' AND is_default = true LIMIT 1;
  SELECT id INTO t_guillotine FROM techniques WHERE name = 'Guillotine' AND is_default = true LIMIT 1;
  SELECT id INTO t_rnc FROM techniques WHERE name = 'Rear Naked Choke' AND is_default = true LIMIT 1;
  SELECT id INTO t_omoplata FROM techniques WHERE name = 'Omoplata' AND is_default = true LIMIT 1;
  SELECT id INTO t_darce FROM techniques WHERE name = 'Darce Choke' AND is_default = true LIMIT 1;
  SELECT id INTO t_leg_locks FROM techniques WHERE name = 'Leg Locks' AND is_default = true LIMIT 1;
  SELECT id INTO t_mount_escape FROM techniques WHERE name = 'Mount Escape' AND is_default = true LIMIT 1;
  SELECT id INTO t_sc_escape FROM techniques WHERE name = 'Side Control Escape' AND is_default = true LIMIT 1;
  SELECT id INTO t_back_escape FROM techniques WHERE name = 'Back Escape' AND is_default = true LIMIT 1;
  SELECT id INTO t_mount FROM techniques WHERE name = 'Mount' AND is_default = true LIMIT 1;
  SELECT id INTO t_back_control FROM techniques WHERE name = 'Back Control' AND is_default = true LIMIT 1;
  SELECT id INTO t_side_control FROM techniques WHERE name = 'Side Control' AND is_default = true LIMIT 1;
  SELECT id INTO t_kob FROM techniques WHERE name = 'Knee on Belly' AND is_default = true LIMIT 1;
  SELECT id INTO t_shrimping FROM techniques WHERE name = 'Shrimping' AND is_default = true LIMIT 1;
  SELECT id INTO t_granby FROM techniques WHERE name = 'Granby Roll' AND is_default = true LIMIT 1;
  SELECT id INTO t_reguard FROM techniques WHERE name = 'Re-Guard' AND is_default = true LIMIT 1;

  -- ═══════════════════════════════════════════════════
  -- SESSION 1: 3 weeks ago — Monday (Gi, Drilling)
  -- ═══════════════════════════════════════════════════
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '21 days',
    'Focused on closed guard fundamentals with Professor Marco. Worked on breaking posture and setting up attacks from closed guard. Need to improve hip movement when transitioning to submissions.',
    7, 'gi', 'drilling', 90)
  RETURNING id INTO s1;
  INSERT INTO session_techniques VALUES (s1, t_closed_guard), (s1, t_armbar), (s1, t_triangle), (s1, t_hip_bump);

  -- SESSION 2: 3 weeks ago — Wednesday (Gi, Sparring)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '19 days',
    'Hard sparring session. Got caught in a guillotine twice. My guard retention needs work when they start passing. Managed to get one armbar from mount though.',
    5, 'gi', 'sparring', 60)
  RETURNING id INTO s2;
  INSERT INTO session_techniques VALUES (s2, t_closed_guard), (s2, t_mount), (s2, t_armbar), (s2, t_mount_escape);
  INSERT INTO sparring_rounds (session_id, partner_name, result, submission_used, notes, round_number) VALUES
    (s2, 'Carlos (Blue belt)', 'submitted', 'Guillotine', 'Got caught when I was trying to pass his guard', 1),
    (s2, 'Ana (Purple belt)', 'positional_loss', NULL, 'She passed my guard 3 times. Need better frames', 2),
    (s2, 'Miguel (White belt)', 'submission', 'Armbar', 'Clean armbar from mount transition', 3),
    (s2, 'Carlos (Blue belt)', 'submitted', 'Guillotine', 'Same mistake again. Head position terrible', 4);

  -- SESSION 3: 2.5 weeks ago — Friday (No-Gi, Open Mat)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '17 days',
    'No-gi open mat. Focused on wrestling and leg locks. My single legs are getting better but still struggle with finishing against bigger guys. Tried some leg lock entries from half guard.',
    6, 'nogi', 'open_mat', 120)
  RETURNING id INTO s3;
  INSERT INTO session_techniques VALUES (s3, t_single_leg), (s3, t_half_guard), (s3, t_leg_locks), (s3, t_butterfly);
  INSERT INTO sparring_rounds (session_id, partner_name, result, submission_used, notes, round_number) VALUES
    (s3, 'Pedro (Brown belt)', 'submitted', 'Heel hook', 'He caught me with an outside heel hook. I had no idea how to defend', 1),
    (s3, 'Diego (Blue belt)', 'draw', NULL, 'Even match, lots of scrambles', 2),
    (s3, 'Pedro (Brown belt)', 'positional_loss', NULL, 'He dominated from top. My butterfly guard crumbled', 3),
    (s3, 'Laura (Purple belt)', 'submission', 'Kimura', 'Got a kimura from half guard bottom', 4);

  -- SESSION 4: 2 weeks ago — Monday (Gi, Drilling)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '14 days',
    'Guard passing day. Drilled toreando and knee slice for 45 minutes. Professor showed a detail on the knee slice where you control the far arm. Game changer. Also worked on dealing with De La Riva hooks.',
    8, 'gi', 'drilling', 90)
  RETURNING id INTO s4;
  INSERT INTO session_techniques VALUES (s4, t_toreando), (s4, t_knee_slice), (s4, t_dlr), (s4, t_leg_drag);

  -- SESSION 5: 2 weeks ago — Tuesday (Gi, Sparring)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '13 days',
    'Applied the knee slice details from yesterday. It worked great! Passed guard 4 times using it. Still getting caught in guillotines though. Professor says I need to keep my chin tucked.',
    8, 'gi', 'sparring', 60)
  RETURNING id INTO s5;
  INSERT INTO session_techniques VALUES (s5, t_knee_slice), (s5, t_toreando), (s5, t_side_control), (s5, t_kob);
  INSERT INTO sparring_rounds (session_id, partner_name, result, submission_used, notes, round_number) VALUES
    (s5, 'Ana (Purple belt)', 'positional_win', NULL, 'Passed her guard twice with knee slice!', 1),
    (s5, 'Carlos (Blue belt)', 'submitted', 'Guillotine', 'Again with the guillotine... I keep making the same mistake', 2),
    (s5, 'Miguel (White belt)', 'submission', 'Kimura', 'Easy kimura from side control', 3),
    (s5, 'Diego (Blue belt)', 'positional_win', NULL, 'Good pressure from knee on belly', 4);

  -- SESSION 6: 2 weeks ago — Thursday (No-Gi, Drilling)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '11 days',
    'Guillotine defense workshop! Finally addressing my biggest weakness. Learned the Von Flue choke counter and proper hand fighting to strip the grip. Also worked on darce choke setups.',
    9, 'nogi', 'drilling', 90)
  RETURNING id INTO s6;
  INSERT INTO session_techniques VALUES (s6, t_guillotine), (s6, t_darce), (s6, t_sc_escape), (s6, t_side_control);

  -- SESSION 7: 2 weeks ago — Saturday (Gi, Competition)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '9 days',
    'Local competition at the academy. Won 2, lost 1. First match won by points with knee slice pass. Second match lost to a triangle - got stacked and swept. Third match won by armbar from closed guard. Good experience overall.',
    7, 'gi', 'competition', 45)
  RETURNING id INTO s7;
  INSERT INTO session_techniques VALUES (s7, t_knee_slice), (s7, t_armbar), (s7, t_triangle), (s7, t_closed_guard);

  -- SESSION 8: 1.5 weeks ago — Monday (Gi, Drilling)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '8 days',
    'Back to basics. Worked on sweeps from closed guard — scissor sweep and pendulum. The pendulum sweep is beautiful when timed right. Also drilled the flower sweep but need more reps.',
    7, 'gi', 'drilling', 90)
  RETURNING id INTO s8;
  INSERT INTO session_techniques VALUES (s8, t_closed_guard), (s8, t_scissor), (s8, t_pendulum), (s8, t_shrimping);

  -- SESSION 9: 1 week ago — Tuesday (Gi, Sparring)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '7 days',
    'Best sparring session in weeks! My guard passing is really improving. The knee slice is becoming my go-to. Also defended a guillotine for the first time — the Von Flue drill is paying off!',
    9, 'gi', 'sparring', 75)
  RETURNING id INTO s9;
  INSERT INTO session_techniques VALUES (s9, t_knee_slice), (s9, t_toreando), (s9, t_guillotine), (s9, t_back_control);
  INSERT INTO sparring_rounds (session_id, partner_name, result, submission_used, notes, round_number) VALUES
    (s9, 'Carlos (Blue belt)', 'positional_win', NULL, 'Defended his guillotine! Von Flue counter. Then passed to side control', 1),
    (s9, 'Ana (Purple belt)', 'draw', NULL, 'Very competitive roll. She almost got my back but I recovered', 2),
    (s9, 'Pedro (Brown belt)', 'submitted', 'Arm triangle', 'He got me from mount. My mount escapes need work', 3),
    (s9, 'Diego (Blue belt)', 'submission', 'Rear naked choke', 'Got his back from a scramble. Clean RNC finish', 4),
    (s9, 'Laura (Purple belt)', 'positional_win', NULL, 'Great knee slice pass to knee on belly', 5);

  -- SESSION 10: 1 week ago — Wednesday (No-Gi, Private)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '6 days',
    'Private lesson with Professor Marco. Focused on my weak areas: mount escapes and leg lock defense. He showed me the elbow-knee escape and the T-Rex defense for heel hooks. Extremely valuable session.',
    10, 'nogi', 'private', 60)
  RETURNING id INTO s10;
  INSERT INTO session_techniques VALUES (s10, t_mount_escape), (s10, t_leg_locks), (s10, t_back_escape), (s10, t_half_guard);

  -- SESSION 11: 6 days ago — Thursday (Gi, Drilling)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '5 days',
    'Spider guard day. Never really played spider guard before. It feels awkward but the lasso variation is interesting. Need more time with this.',
    5, 'gi', 'drilling', 90)
  RETURNING id INTO s11;
  INSERT INTO session_techniques VALUES (s11, t_spider), (s11, t_dlr), (s11, t_scissor), (s11, t_reguard);

  -- SESSION 12: 5 days ago — Friday (No-Gi, Sparring)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '4 days',
    'No-gi sparring. Felt strong today. My butterfly guard is getting better. Landed two butterfly sweeps and one single leg. Got caught with a darce choke — need to protect the underhook better.',
    7, 'nogi', 'sparring', 90)
  RETURNING id INTO s12;
  INSERT INTO session_techniques VALUES (s12, t_butterfly), (s12, t_butterfly_sweep), (s12, t_single_leg), (s12, t_darce);
  INSERT INTO sparring_rounds (session_id, partner_name, result, submission_used, notes, round_number) VALUES
    (s12, 'Pedro (Brown belt)', 'submitted', 'Darce choke', 'Lost the underhook and he snapped the darce. Quick finish', 1),
    (s12, 'Diego (Blue belt)', 'submission', 'Guillotine', 'Got a guillotine from a front headlock! Tables turned', 2),
    (s12, 'Carlos (Blue belt)', 'positional_win', NULL, 'Two butterfly sweeps. My timing is getting better', 3),
    (s12, 'Ana (Purple belt)', 'draw', NULL, 'Competitive round. Neither of us got dominant position', 4);

  -- SESSION 13: 4 days ago — Saturday (Gi, Open Mat)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '3 days',
    'Open mat. Mixed gi and no-gi rolls. Worked on transitioning from guard to submissions. The closed guard to armbar combo is becoming second nature. Also hit a nice omoplata for the first time in live rolling!',
    8, 'gi', 'open_mat', 120)
  RETURNING id INTO s13;
  INSERT INTO session_techniques VALUES (s13, t_closed_guard), (s13, t_armbar), (s13, t_omoplata), (s13, t_kimura), (s13, t_mount);
  INSERT INTO sparring_rounds (session_id, partner_name, result, submission_used, notes, round_number) VALUES
    (s13, 'Miguel (White belt)', 'submission', 'Armbar', 'Clean armbar from closed guard', 1),
    (s13, 'Diego (Blue belt)', 'submission', 'Omoplata', 'First ever omoplata in rolling! So hyped', 2),
    (s13, 'Ana (Purple belt)', 'submitted', 'Triangle', 'She caught me with a tight triangle. Need better posture in guard', 3),
    (s13, 'Carlos (Blue belt)', 'positional_win', NULL, 'Passed to mount, held it for 2 minutes', 4),
    (s13, 'Pedro (Brown belt)', 'submitted', 'Arm triangle', 'Same arm triangle from mount. He sees it every time', 5);

  -- SESSION 14: 3 days ago — Sunday (No-Gi, Drilling)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '2 days',
    'Arm triangle defense drilling with Carlos. Professor showed how to frame and create space. Also worked on the granby roll as an escape from turtle. Feeling like my defensive game is getting more solid.',
    7, 'nogi', 'drilling', 60)
  RETURNING id INTO s14;
  INSERT INTO session_techniques VALUES (s14, t_mount_escape), (s14, t_sc_escape), (s14, t_granby), (s14, t_side_control);

  -- SESSION 15: 2 days ago — Monday (Gi, Sparring)
  INSERT INTO sessions (id, user_id, date, notes, rating, gi_type, session_type, duration_minutes)
  VALUES (gen_random_uuid(), uid, NOW() - INTERVAL '1 day',
    'Solid sparring day. Really focused on applying the guillotine defense and mount escape techniques from recent sessions. Escaped mount twice using the elbow-knee method. Only got guillotined once but escaped it! Progress!',
    8, 'gi', 'sparring', 75)
  RETURNING id INTO s15;
  INSERT INTO session_techniques VALUES (s15, t_guillotine), (s15, t_mount_escape), (s15, t_knee_slice), (s15, t_closed_guard), (s15, t_rnc);
  INSERT INTO sparring_rounds (session_id, partner_name, result, submission_used, notes, round_number) VALUES
    (s15, 'Carlos (Blue belt)', 'draw', NULL, 'He tried the guillotine but I defended it! Big improvement', 1),
    (s15, 'Ana (Purple belt)', 'positional_loss', NULL, 'She controlled from back but I escaped. Good defense', 2),
    (s15, 'Pedro (Brown belt)', 'submitted', 'Arm triangle', 'That arm triangle again from mount. I need to address this specifically', 3),
    (s15, 'Miguel (White belt)', 'submission', 'RNC', 'Clean back take and RNC', 4),
    (s15, 'Diego (Blue belt)', 'submission', 'Armbar', 'Armbar from closed guard. Smooth transition', 5);

  -- ═══════════════════════════════════════════════════
  -- WEIGHT ENTRIES (last 3 weeks)
  -- ═══════════════════════════════════════════════════
  INSERT INTO weight_entries (user_id, weight_kg, date, notes) VALUES
    (uid, 82.5, CURRENT_DATE - 21, 'Starting weight tracking'),
    (uid, 82.3, CURRENT_DATE - 19, NULL),
    (uid, 82.8, CURRENT_DATE - 17, 'Ate too much over weekend'),
    (uid, 82.1, CURRENT_DATE - 14, NULL),
    (uid, 81.9, CURRENT_DATE - 13, NULL),
    (uid, 82.0, CURRENT_DATE - 11, NULL),
    (uid, 81.5, CURRENT_DATE - 9, 'Competition day weight'),
    (uid, 81.8, CURRENT_DATE - 8, NULL),
    (uid, 81.3, CURRENT_DATE - 7, NULL),
    (uid, 81.6, CURRENT_DATE - 6, NULL),
    (uid, 81.0, CURRENT_DATE - 5, NULL),
    (uid, 81.2, CURRENT_DATE - 4, 'Feeling good'),
    (uid, 80.8, CURRENT_DATE - 3, NULL),
    (uid, 81.1, CURRENT_DATE - 2, NULL),
    (uid, 80.5, CURRENT_DATE - 1, 'New low! Diet is working');

  -- ═══════════════════════════════════════════════════
  -- COMPETITION
  -- ═══════════════════════════════════════════════════
  INSERT INTO competitions (id, user_id, name, date, location, weight_class, gi_nogi, notes)
  VALUES (gen_random_uuid(), uid, 'Academy Internal Tournament', CURRENT_DATE - 9, 'Club BJJ Barcelona', '-82kg', 'gi', 'First competition in 6 months. Felt nervous but performed well.')
  RETURNING id INTO s16;
  INSERT INTO competition_matches (competition_id, opponent_name, result, submission_used, match_number, notes) VALUES
    (s16, 'Marcos (Blue belt)', 'win_points', NULL, 1, 'Won 8-2. Two guard passes and a sweep.'),
    (s16, 'Roberto (Blue belt)', 'loss_submission', 'Triangle', 2, 'Got triangled in the second match. Was winning on points.'),
    (s16, 'Javier (White 4-stripe)', 'win_submission', 'Armbar', 3, 'Pulled guard, swept, mounted, armbar. Best match of the day.');

  -- ═══════════════════════════════════════════════════
  -- GAME PLAN
  -- ═══════════════════════════════════════════════════
  INSERT INTO game_plans (id, user_id, name, position, notes, sort_order)
  VALUES (gen_random_uuid(), uid, 'Bottom Game', 'Guard', 'My main game is closed guard with transitions to submissions. Working on adding butterfly guard as a secondary option.', 0)
  RETURNING id INTO s17;
  INSERT INTO game_plan_techniques VALUES (s17, t_closed_guard, 1), (s17, t_armbar, 1), (s17, t_triangle, 1), (s17, t_kimura, 2), (s17, t_butterfly, 2), (s17, t_omoplata, 3);

  INSERT INTO game_plans (id, user_id, name, position, notes, sort_order)
  VALUES (gen_random_uuid(), uid, 'Top Game', 'Passing & Control', 'Knee slice is my A-game pass. Working on toreando as backup. Goal: reach mount or back control.', 1)
  RETURNING id INTO s18;
  INSERT INTO game_plan_techniques VALUES (s18, t_knee_slice, 1), (s18, t_toreando, 2), (s18, t_side_control, 1), (s18, t_mount, 1), (s18, t_kob, 2), (s18, t_back_control, 1);

  -- ═══════════════════════════════════════════════════
  -- BELT CURRICULUM PROGRESS (some techniques mastered)
  -- ═══════════════════════════════════════════════════
  INSERT INTO belt_curriculum_progress (user_id, technique_id, belt_level, completed, completed_at) VALUES
    (uid, t_closed_guard, 'white', true, NOW() - INTERVAL '6 months'),
    (uid, t_half_guard, 'white', true, NOW() - INTERVAL '5 months'),
    (uid, t_mount_escape, 'white', true, NOW() - INTERVAL '6 months'),
    (uid, t_sc_escape, 'white', true, NOW() - INTERVAL '4 months'),
    (uid, t_back_escape, 'white', false, NULL),
    (uid, t_armbar, 'white', true, NOW() - INTERVAL '3 months'),
    (uid, t_triangle, 'white', true, NOW() - INTERVAL '3 months'),
    (uid, t_rnc, 'white', true, NOW() - INTERVAL '4 months'),
    (uid, t_double_leg, 'white', true, NOW() - INTERVAL '5 months'),
    (uid, t_mount, 'white', true, NOW() - INTERVAL '4 months'),
    (uid, t_side_control, 'white', true, NOW() - INTERVAL '3 months'),
    (uid, t_back_control, 'white', false, NULL),
    (uid, t_scissor, 'white', true, NOW() - INTERVAL '2 months'),
    (uid, t_hip_bump, 'white', true, NOW() - INTERVAL '3 months'),
    (uid, t_toreando, 'white', true, NOW() - INTERVAL '2 months'),
    (uid, t_knee_slice, 'white', true, NOW() - INTERVAL '1 month'),
    (uid, t_shrimping, 'white', true, NOW() - INTERVAL '6 months');

  -- Update profile
  UPDATE profiles SET belt_rank = 'white', belt_degrees = 3, weekly_goal = 4, display_name = 'Manuel' WHERE id = uid;

END $$;
