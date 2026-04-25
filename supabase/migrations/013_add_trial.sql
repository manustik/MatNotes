-- Add trial expiration tracking
ALTER TABLE profiles ADD COLUMN trial_ends_at timestamptz;

-- Set existing users to no trial (they're already past onboarding)
-- New users will get trial_ends_at = now() + 3 days during onboarding
