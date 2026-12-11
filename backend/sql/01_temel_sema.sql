-- =====================================================================
-- Miço Usta Backend: TEMEL ŞEMA
-- ---------------------------------------------------------------------
-- Bu dosya backend kodundaki SQL sorgularından çıkarıldı. Merve'nin
-- bilgisayarındaki mevcut veritabanının yapısını yeniden kurmak içindir.
--
-- * Yeni (boş) bir veritabanı kurarken: önce bu dosyayı, sonra
--   02_yeni_ozellikler.sql ve 03_ornek_veri.sql dosyalarını çalıştırın.
-- * MEVCUT veritabanınızda bu dosyayı çalıştırmanıza gerek yok. Tüm
--   komutlar "IF NOT EXISTS" ile yazıldığı için çalıştırsanız da var
--   olan tablolara ve verilere dokunmaz.
--
-- Çalıştırma:  psql -U postgres -d mico_usta -f sql/01_temel_sema.sql
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gen_random_uuid() için (PG 13+ içinde zaten var)

-- ---------- Kullanıcılar ve oturum ----------
CREATE TABLE IF NOT EXISTS users (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone                       VARCHAR(20) UNIQUE,
  full_name                   VARCHAR(150),
  email                       VARCHAR(150),
  password_hash               TEXT,
  role                        VARCHAR(20) NOT NULL DEFAULT 'Customer'
                                CHECK (role IN ('Customer', 'Technician', 'Admin')),
  profile_image_url           TEXT,
  sms_notifications_enabled   BOOLEAN NOT NULL DEFAULT TRUE,
  email_notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  calendar_digest_enabled     BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_language          VARCHAR(10) NOT NULL DEFAULT 'Turkish',
  is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       VARCHAR(20) NOT NULL,
  code_hash   TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  verified_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_otp_codes_phone ON otp_codes (phone, created_at DESC);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Katalog ----------
CREATE TABLE IF NOT EXISTS categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(150) NOT NULL,
  slug        VARCHAR(150) NOT NULL UNIQUE,
  description TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id              UUID REFERENCES categories(id),
  name                     VARCHAR(200) NOT NULL,
  slug                     VARCHAR(200) NOT NULL UNIQUE,
  description              TEXT,
  base_price               NUMERIC(12, 2),
  currency                 VARCHAR(3) DEFAULT 'TRY',
  vat_rate                 NUMERIC(5, 2),
  estimated_duration_label VARCHAR(100),
  tags                     TEXT[],
  scope_items              TEXT[],
  sample_questions         TEXT[],
  sort_order               INT,
  is_active                BOOLEAN NOT NULL DEFAULT TRUE,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Konumlar ----------
CREATE TABLE IF NOT EXISTS marinas (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(200) NOT NULL,
  city       VARCHAR(100),
  district   VARCHAR(100),
  address    TEXT,
  latitude   NUMERIC(9, 6),
  longitude  NUMERIC(9, 6),
  phone      VARCHAR(30),
  image_url  TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS boatyards (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(200) NOT NULL,
  city       VARCHAR(100),
  district   VARCHAR(100),
  address    TEXT,
  latitude   NUMERIC(9, 6),
  longitude  NUMERIC(9, 6),
  phone      VARCHAR(30),
  image_url  TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Tekneler ve tekne karnesi ----------
CREATE TABLE IF NOT EXISTS boats (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id),
  name       VARCHAR(150) NOT NULL,
  brand      VARCHAR(150),
  model      VARCHAR(150),
  year       INT,
  length     NUMERIC(6, 2),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS boat_photos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_id    UUID NOT NULL REFERENCES boats(id) ON DELETE CASCADE,
  photo_url  TEXT NOT NULL,
  is_cover   BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS engine_hours (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_id           UUID NOT NULL REFERENCES boats(id) ON DELETE CASCADE,
  hours             NUMERIC(10, 1) NOT NULL,
  recorded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by_owner BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS service_records (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_id       UUID NOT NULL REFERENCES boats(id) ON DELETE CASCADE,
  title         VARCHAR(200) NOT NULL,
  description   TEXT,
  service_date  DATE NOT NULL,
  cost          NUMERIC(12, 2),
  source        VARCHAR(20) DEFAULT 'Manual',
  notes         TEXT,
  provider_name VARCHAR(200),
  engine_hours  NUMERIC(10, 1),
  parts         JSONB DEFAULT '[]'::jsonb,
  currency      VARCHAR(3) DEFAULT 'TRY',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS boat_expenses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_id      UUID NOT NULL REFERENCES boats(id) ON DELETE CASCADE,
  title        VARCHAR(200),
  amount       NUMERIC(12, 2) NOT NULL,
  expense_date DATE NOT NULL,
  description  TEXT,
  category     VARCHAR(20) DEFAULT 'Other',
  currency     VARCHAR(3) DEFAULT 'TRY',
  source       VARCHAR(20) DEFAULT 'Manual',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Hizmet talepleri ----------
CREATE TABLE IF NOT EXISTS service_requests (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id      UUID NOT NULL REFERENCES users(id),
  boat_id          UUID REFERENCES boats(id),
  service_id       UUID REFERENCES services(id),
  category_id      UUID REFERENCES categories(id),
  marina_id        UUID REFERENCES marinas(id),
  description      TEXT,
  status           VARCHAR(20) NOT NULL DEFAULT 'Requested',
  requested_date   TIMESTAMPTZ,
  appointment_date TIMESTAMPTZ,
  address          TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quotes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id    UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  technician_id UUID REFERENCES users(id),
  amount        NUMERIC(12, 2) NOT NULL,
  description   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_request_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id  UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES users(id),
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------- Bildirimler ----------
CREATE TABLE IF NOT EXISTS notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(50) DEFAULT 'General',
  title      VARCHAR(200) NOT NULL,
  message    TEXT,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
