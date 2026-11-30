-- Phase 1b: Auth — users, OTPs, payment method tokens
-- Run after 0000_init.sql

-- ── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE users (
  id         TEXT        PRIMARY KEY,
  phone      TEXT        NOT NULL UNIQUE,
  name       TEXT,
  role       TEXT        NOT NULL DEFAULT 'rider'
               CHECK (role IN ('rider', 'driver')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_phone ON users (phone);

-- ── OTPs ─────────────────────────────────────────────────────────────────────
CREATE TABLE otps (
  id         TEXT        PRIMARY KEY,
  user_id    TEXT        NOT NULL REFERENCES users(id),
  code       TEXT        NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_otps_user_pending ON otps (user_id, expires_at)
  WHERE used_at IS NULL;

-- ── Payment Methods (gateway-tokenised references — no raw card data) ─────────
CREATE TABLE payment_methods (
  id         TEXT        PRIMARY KEY,
  user_id    TEXT        NOT NULL REFERENCES users(id),
  gateway    TEXT        NOT NULL
               CHECK (gateway IN ('peach', 'stitch', 'ozow', 'capitec_pay')),
  token      TEXT        NOT NULL,
  last4      TEXT,
  scheme     TEXT        CHECK (scheme IN ('visa', 'mastercard', 'eft')),
  is_default BOOLEAN     NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payment_methods_user ON payment_methods (user_id);
