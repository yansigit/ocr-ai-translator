-- Seed data for OCR AI Translator backend
-- Run after initial migration: wrangler d1 execute ocr-translator-db --file=./src/db/seed.sql

-- ── Plans ──
INSERT OR IGNORE INTO plans (id, name, stripe_price_id, price_cents, billing_interval, translations_per_day, translations_per_month, max_image_size_bytes, allowed_models, history_sync, priority_queue, custom_providers, is_active, created_at) VALUES
  ('free',       'Free',       NULL,                  0,    'month', 5,    150,   5242880,  NULL, 0, 0, 0, 1, unixepoch()),
  ('pro',        'Pro',        'price_1THwQSB0hjn1boCMxcEh2I6u',    900,  'month', 150,  1500,  20971520, NULL, 1, 1, 0, 1, unixepoch()),
  ('enterprise', 'Enterprise', 'price_1THxgJB0hjn1boCMwuwxpYZN',  2500, 'month', 480,  4800,  52428800, NULL, 1, 1, 1, 1, unixepoch());

-- ── Feature flags ──
INSERT OR IGNORE INTO feature_flags (key, value, description, updated_at) VALUES
  ('registration_enabled', 'true',  'Allow new user registrations', unixepoch()),
  ('maintenance_mode',     'false', 'Put the API in maintenance mode', unixepoch()),
  ('tesseract_fallback',   'true',  'Enable Tesseract.js fallback on AI failure', unixepoch()),
  ('max_concurrent_translations', '5', 'Max concurrent translation requests per user', unixepoch());
