-- ============================================================
-- 012_add_subscription.sql
-- MatNotes — Freemium subscription system
-- ============================================================

ALTER TABLE profiles ADD COLUMN subscription_tier text NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro'));
ALTER TABLE profiles ADD COLUMN stripe_customer_id text;
ALTER TABLE profiles ADD COLUMN stripe_subscription_id text;
ALTER TABLE profiles ADD COLUMN subscription_expires_at timestamptz;
ALTER TABLE profiles ADD COLUMN ai_uses_this_month int NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN ai_uses_reset_at timestamptz NOT NULL DEFAULT now();
