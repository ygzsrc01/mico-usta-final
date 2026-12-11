-- =====================================================================
-- Miço Usta Backend: PUSH BİLDİRİM VE DEMO KART ÖDEMESİ
-- ---------------------------------------------------------------------
-- Mevcut veritabanında güvenle çalıştırılabilir (yalnız ekler, tekrar
-- çalıştırılabilir). 02_yeni_ozellikler.sql'den SONRA çalıştırın.
--
-- Çalıştırma:  psql -U postgres -d mico_usta -f sql/05_push_ve_odeme.sql
-- =====================================================================

BEGIN;

-- ---------- Push bildirim ----------
ALTER TABLE users ADD COLUMN IF NOT EXISTS push_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Kullanıcının uygulamayı kurduğu cihazların Expo push jetonları (bir kullanıcının birden çok cihazı olabilir)
CREATE TABLE IF NOT EXISTS push_tokens (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token        TEXT NOT NULL UNIQUE,
  platform     VARCHAR(10),             -- ios | android
  device_name  VARCHAR(100),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  disabled_at  TIMESTAMPTZ               -- Expo "DeviceNotRegistered" dönerse ya da çıkış yapılırsa
);
CREATE INDEX IF NOT EXISTS ix_push_tokens_user ON push_tokens (user_id) WHERE disabled_at IS NULL;

-- Giden kutusu: her bildirim bir kez push/SMS kanalına işlenir
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS gonderim_islendi_at TIMESTAMPTZ;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS push_sonucu        VARCHAR(200);
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS sms_sonucu         VARCHAR(200);
CREATE INDEX IF NOT EXISTS ix_notifications_giden_kutusu
  ON notifications (created_at) WHERE gonderim_islendi_at IS NULL;

-- Bu güncellemeden önce oluşmuş bildirimler telefona gönderilmesin.
UPDATE notifications SET gonderim_islendi_at = NOW(), push_sonucu = 'eski kayit'
WHERE gonderim_islendi_at IS NULL;

-- ---------- Demo kart ödemesi ----------
-- Kart numarasının tamamı ve CVC ASLA saklanmaz; yalnız marka ve son 4 hane.
CREATE TABLE IF NOT EXISTS payments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id     UUID NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  quote_id       UUID REFERENCES quotes(id),
  user_id        UUID NOT NULL REFERENCES users(id),
  purpose        VARCHAR(20) NOT NULL DEFAULT 'Quote',      -- Quote (teklif bedeli)
  amount         NUMERIC(12, 2) NOT NULL,
  currency       VARCHAR(3) NOT NULL DEFAULT 'TRY',
  status         VARCHAR(20) NOT NULL,                       -- RequiresAction | Succeeded | Failed
  card_brand     VARCHAR(20),
  card_last4     VARCHAR(4),
  card_holder    VARCHAR(100),
  failure_reason TEXT,
  is_demo        BOOLEAN NOT NULL DEFAULT TRUE,
  attempts       INT NOT NULL DEFAULT 0,                     -- 3D Secure kod denemeleri
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_payments_request ON payments (request_id, created_at DESC);
-- Bir teklif için en fazla bir başarılı ödeme
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_quote_succeeded ON payments (quote_id) WHERE status = 'Succeeded';

COMMIT;
