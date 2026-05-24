-- ============================================================
--  Real Estate Portfolio — Full Database Schema
--  PostgreSQL 14+
--  Run via: node migrations/run.js  OR  psql -f migrations/001_schema.sql
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── USERS ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(120)  NOT NULL,
  email       VARCHAR(180)  NOT NULL UNIQUE,
  password    TEXT          NOT NULL,
  role        VARCHAR(20)   NOT NULL DEFAULT 'agent'   -- 'admin' | 'agent'
              CHECK (role IN ('admin', 'agent')),
  phone       VARCHAR(30),
  avatar_url  TEXT,
  is_active   BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ─── PROPERTIES ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS properties (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id        UUID          REFERENCES users(id) ON DELETE SET NULL,
  title           VARCHAR(220)  NOT NULL,
  description     TEXT,
  type            VARCHAR(40)   NOT NULL DEFAULT 'sale'
                  CHECK (type IN ('sale', 'rent', 'shortlet')),
  status          VARCHAR(30)   NOT NULL DEFAULT 'available'
                  CHECK (status IN ('available', 'sold', 'rented', 'off_market')),
  price           NUMERIC(15,2) NOT NULL,
  currency        VARCHAR(5)    NOT NULL DEFAULT 'NGN',
  bedrooms        SMALLINT,
  bathrooms       SMALLINT,
  toilets         SMALLINT,
  size_sqm        NUMERIC(10,2),
  address         TEXT          NOT NULL,
  city            VARCHAR(100)  NOT NULL,
  state           VARCHAR(100)  NOT NULL,
  country         VARCHAR(100)  NOT NULL DEFAULT 'Nigeria',
  latitude        NUMERIC(10,7),
  longitude       NUMERIC(10,7),
  features        TEXT[],                              -- e.g. ['pool','gym','security']
  is_featured     BOOLEAN       NOT NULL DEFAULT FALSE,
  views           INTEGER       NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ─── PROPERTY IMAGES ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS property_images (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id   UUID          NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  url           TEXT          NOT NULL,
  alt_text      VARCHAR(200),
  is_cover      BOOLEAN       NOT NULL DEFAULT FALSE,
  sort_order    SMALLINT      NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ─── TRANSACTIONS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id     UUID          NOT NULL REFERENCES properties(id) ON DELETE RESTRICT,
  agent_id        UUID          REFERENCES users(id) ON DELETE SET NULL,
  buyer_name      VARCHAR(150)  NOT NULL,
  buyer_email     VARCHAR(180)  NOT NULL,
  buyer_phone     VARCHAR(30),
  type            VARCHAR(20)   NOT NULL DEFAULT 'sale'
                  CHECK (type IN ('sale', 'rent', 'shortlet')),
  amount          NUMERIC(15,2) NOT NULL,
  currency        VARCHAR(5)    NOT NULL DEFAULT 'NGN',
  status          VARCHAR(30)   NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'completed', 'cancelled', 'refunded')),
  notes           TEXT,
  transaction_date TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ─── CONTACT SUBMISSIONS ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS contact_submissions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(120)  NOT NULL,
  email       VARCHAR(180)  NOT NULL,
  phone       VARCHAR(30),
  subject     VARCHAR(200),
  message     TEXT          NOT NULL,
  property_id UUID          REFERENCES properties(id) ON DELETE SET NULL,
  is_read     BOOLEAN       NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ─── INDEXES ─────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_properties_city     ON properties(city);
CREATE INDEX IF NOT EXISTS idx_properties_state    ON properties(state);
CREATE INDEX IF NOT EXISTS idx_properties_type     ON properties(type);
CREATE INDEX IF NOT EXISTS idx_properties_status   ON properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_price    ON properties(price);
CREATE INDEX IF NOT EXISTS idx_properties_bedrooms ON properties(bedrooms);
CREATE INDEX IF NOT EXISTS idx_properties_agent    ON properties(agent_id);
CREATE INDEX IF NOT EXISTS idx_prop_images_prop    ON property_images(property_id);
CREATE INDEX IF NOT EXISTS idx_transactions_prop   ON transactions(property_id);
CREATE INDEX IF NOT EXISTS idx_contact_read        ON contact_submissions(is_read);

-- ─── AUTO-UPDATE updated_at ──────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at') THEN
    CREATE TRIGGER trg_users_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_properties_updated_at') THEN
    CREATE TRIGGER trg_properties_updated_at
      BEFORE UPDATE ON properties
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_transactions_updated_at') THEN
    CREATE TRIGGER trg_transactions_updated_at
      BEFORE UPDATE ON transactions
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END $$;
