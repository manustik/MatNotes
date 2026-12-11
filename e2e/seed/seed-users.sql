-- ============================================================
-- e2e/seed/seed-users.sql
-- MatNotes - Fixed E2E test users for Playwright (DEV ONLY)
--
-- This file is NOT a migration. It must never be applied to
-- production. Run it manually with psql and an explicit password:
--
--   psql "$DATABASE_URL" -v e2e_password="$E2E_PASSWORD" -f e2e/seed/seed-users.sql
--
-- The backend must use the same E2E_PASSWORD value.
-- ============================================================

\if :{?e2e_password}
\else
  \echo 'ERROR: pass the password with -v e2e_password=...'
  \quit
\endif

-- ------------------------------------------------------------
-- 1. e2e admin user
-- ------------------------------------------------------------
INSERT INTO auth.users (
  id, instance_id, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, aud, role,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current,
  email_change_confirm_status, reauthentication_token,
  phone_change, phone_change_token
)
VALUES
  (
    'e2e0e2e0-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'e2e-admin@matnotes.local',
    crypt(:'e2e_password', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"display_name":"E2E Admin"}',
    'authenticated',
    'authenticated',
    now(), now(),
    '', '', '', '', '', 0, '', '', ''
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
VALUES
  (
    'e2e0e2e0-0000-0000-0000-000000000001',
    'e2e0e2e0-0000-0000-0000-000000000001',
    'e2e0e2e0-0000-0000-0000-000000000001',
    '{"sub":"e2e0e2e0-0000-0000-0000-000000000001","email":"e2e-admin@matnotes.local"}',
    'email',
    now(), now(), now()
  )
ON CONFLICT (id) DO NOTHING;

-- The handle_new_user trigger creates the profile row. Override the
-- relevant fields for the admin user.
UPDATE profiles
SET display_name         = 'E2E Admin',
    username             = 'e2e_admin',
    is_admin             = true,
    is_public            = false,
    onboarding_completed = true,
    belt_rank            = 'black'
WHERE id = 'e2e0e2e0-0000-0000-0000-000000000001';

-- ------------------------------------------------------------
-- 2. e2e regular user
-- ------------------------------------------------------------
INSERT INTO auth.users (
  id, instance_id, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, aud, role,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current,
  email_change_confirm_status, reauthentication_token,
  phone_change, phone_change_token
)
VALUES
  (
    'e2e0e2e0-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'e2e-user@matnotes.local',
    crypt(:'e2e_password', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"display_name":"E2E User"}',
    'authenticated',
    'authenticated',
    now(), now(),
    '', '', '', '', '', 0, '', '', ''
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
VALUES
  (
    'e2e0e2e0-0000-0000-0000-000000000002',
    'e2e0e2e0-0000-0000-0000-000000000002',
    'e2e0e2e0-0000-0000-0000-000000000002',
    '{"sub":"e2e0e2e0-0000-0000-0000-000000000002","email":"e2e-user@matnotes.local"}',
    'email',
    now(), now(), now()
  )
ON CONFLICT (id) DO NOTHING;

UPDATE profiles
SET display_name         = 'E2E User',
    username             = 'e2e_user',
    is_public            = false,
    onboarding_completed = true,
    belt_rank            = 'white',
    subscription_tier    = 'free',
    subscription_expires_at = NULL,
    trial_ends_at        = NULL
WHERE id = 'e2e0e2e0-0000-0000-0000-000000000002';

