-- =====================================================================
-- Miço Usta Backend: YENİ ÖZELLİKLER İÇİN VERİTABANI GÜNCELLEMESİ
-- ---------------------------------------------------------------------
-- Devir raporunun 16. ve 17. maddeleri için gereken tablo ve sütunlar:
-- takvim, randevu değişikliği, usta atama ve teklif akışı, durum geçmişi,
-- fotoğraf yükleme, talebe bağlı bildirimler ve abonelik planları.
--
-- MEVCUT veritabanında güvenle çalıştırılabilir:
--   * Var olan hiçbir tablo silinmez, hiçbir veri değiştirilmez.
--   * Yalnızca eksik tablo ve sütunlar eklenir ("IF NOT EXISTS").
--   * İki kez çalıştırılırsa ikinci seferde hiçbir şey yapmaz.
--
-- Önerilen: Çalıştırmadan önce yedek alın:
--   pg_dump -U postgres -d mico_usta -F c -f yedek_mico_usta.dump
--
-- Çalıştırma:  psql -U postgres -d mico_usta -f sql/02_yeni_ozellikler.sql
-- =====================================================================

BEGIN;

-- ---------- Hizmet talepleri: usta ataması, iptal nedeni, öncelik ----------
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS technician_id            UUID REFERENCES users(id);
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS assignment_pending_until TIMESTAMPTZ;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS assignment_accepted_at   TIMESTAMPTZ;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS cancellation_reason      TEXT;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS is_priority              BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS appointment_slot         VARCHAR(20);
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS completed_at             TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_service_requests_customer   ON service_requests (customer_id, status);
CREATE INDEX IF NOT EXISTS ix_service_requests_technician ON service_requests (technician_id, status);
CREATE INDEX IF NOT EXISTS ix_service_requests_appointment ON service_requests (appointment_date);

-- ---------- Teklifler: onay / red durumu ----------
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS status        VARCHAR(20) NOT NULL DEFAULT 'Pending'; -- Pending | Approved | Rejected
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS reject_reason TEXT;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS decided_at    TIMESTAMPTZ;

-- ---------- İş günlüğü: yalnız ekibin gördüğü notlar ----------
ALTER TABLE service_request_logs ADD COLUMN IF NOT EXISTS is_internal BOOLEAN NOT NULL DEFAULT FALSE;

-- ---------- Durum geçmişi (talep detayındaki zaman çizelgesi) ----------
CREATE TABLE IF NOT EXISTS service_request_status_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id  UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  from_status VARCHAR(20),
  to_status   VARCHAR(20) NOT NULL,
  changed_by  UUID REFERENCES users(id), -- NULL ise sistem
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_status_history_request ON service_request_status_history (request_id, created_at);

-- Daha önce oluşturulmuş talepler için ilk geçmiş kaydını ekle (yalnız bir kez).
INSERT INTO service_request_status_history (request_id, from_status, to_status, changed_by, note, created_at)
SELECT sr.id, NULL, 'Requested', NULL, 'Hizmet talebi oluşturuldu.', sr.created_at
FROM service_requests sr
WHERE NOT EXISTS (
  SELECT 1 FROM service_request_status_history h WHERE h.request_id = sr.id
);

-- ---------- Randevu değişikliği istekleri ----------
CREATE TABLE IF NOT EXISTS appointment_change_requests (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id       UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  requested_by     UUID NOT NULL REFERENCES users(id),
  requested_date   DATE NOT NULL,
  requested_slot   VARCHAR(20),
  reason           TEXT,
  status           VARCHAR(20) NOT NULL DEFAULT 'Pending', -- Pending | Approved | Rejected | Withdrawn
  resolved_by      UUID REFERENCES users(id),
  resolution_note  TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at      TIMESTAMPTZ
);
-- Bir talep için aynı anda yalnız bir bekleyen istek olabilir.
CREATE UNIQUE INDEX IF NOT EXISTS ux_appointment_change_pending
  ON appointment_change_requests (request_id) WHERE status = 'Pending';

-- ---------- Yüklenen dosyalar (fotoğraflar) ----------
CREATE TABLE IF NOT EXISTS media_assets (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     UUID NOT NULL REFERENCES users(id),
  purpose      VARCHAR(30) NOT NULL, -- BoatPhoto | RequestAttachment | JobLogPhoto | Avatar
  content_type VARCHAR(50) NOT NULL,
  file_name    VARCHAR(200),
  storage_key  TEXT NOT NULL,        -- uploads/ klasöründeki dosya adı
  size_bytes   BIGINT,
  width        INT,
  height       INT,
  status       VARCHAR(20) NOT NULL DEFAULT 'Pending', -- Pending | Uploaded | Ready
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

-- Talebe, teklife ve iş günlüğüne bağlı fotoğraflar
CREATE TABLE IF NOT EXISTS service_request_assets (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  asset_id   UUID NOT NULL REFERENCES media_assets(id) ON DELETE CASCADE,
  log_id     UUID REFERENCES service_request_logs(id) ON DELETE CASCADE,
  kind       VARCHAR(30) NOT NULL DEFAULT 'Attachment', -- Attachment | QuotePhoto | LogPhoto | CompletionPhoto
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_request_assets_request ON service_request_assets (request_id);

-- ---------- Bildirimler: hangi talebe ait olduğu ----------
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS service_request_id UUID REFERENCES service_requests(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_notifications_user ON notifications (user_id, created_at DESC);

-- ---------- Tekne karnesi: Miço Usta işinden gelen kayıtlar ----------
ALTER TABLE service_records ADD COLUMN IF NOT EXISTS service_request_id UUID REFERENCES service_requests(id) ON DELETE SET NULL;
ALTER TABLE engine_hours    ADD COLUMN IF NOT EXISTS service_request_id UUID REFERENCES service_requests(id) ON DELETE SET NULL;
ALTER TABLE engine_hours    ADD COLUMN IF NOT EXISTS recorded_by        UUID REFERENCES users(id);
ALTER TABLE boat_photos     ADD COLUMN IF NOT EXISTS asset_id           UUID REFERENCES media_assets(id) ON DELETE SET NULL;

-- ---------- Abonelik planları ----------
CREATE TABLE IF NOT EXISTS subscription_plans (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                        VARCHAR(100) NOT NULL,
  slug                        VARCHAR(100) NOT NULL UNIQUE,
  summary                     TEXT,
  billing_cycle               VARCHAR(20) NOT NULL DEFAULT 'Yearly', -- Monthly | Yearly
  features                    TEXT[] NOT NULL DEFAULT '{}',
  is_highlighted              BOOLEAN NOT NULL DEFAULT FALSE,
  can_apply_online            BOOLEAN NOT NULL DEFAULT FALSE,
  auto_renews                 BOOLEAN NOT NULL DEFAULT FALSE,
  inspection_fee_discount_rate NUMERIC(5, 2) NOT NULL DEFAULT 0, -- 0..100
  has_dedicated_technician    BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order                  INT NOT NULL DEFAULT 0,
  is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subscription_plan_allowances (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id     UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id),
  quantity    INT NOT NULL DEFAULT 1,
  period      VARCHAR(20) NOT NULL DEFAULT 'Yearly'
);

COMMIT;
