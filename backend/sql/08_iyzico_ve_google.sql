-- =====================================================================
-- Miço Usta Backend: GERÇEK KART ÖDEMESİ (iyzico) VE GOOGLE İLE GİRİŞ
-- ---------------------------------------------------------------------
-- Mevcut veritabanında güvenle çalıştırılabilir (yalnız ekler, tekrar
-- çalıştırılabilir). 05_push_ve_odeme.sql'den SONRA çalıştırın.
--
-- Çalıştırma:  psql -U postgres -d mico_usta -f sql/08_iyzico_ve_google.sql
-- =====================================================================

BEGIN;

-- ---------- iyzico: ödeme sağlayıcısı alanları ----------
-- Demo ödemelerde provider = 'demo'; iyzico ödemelerinde 'iyzico' (kart bilgisi bizde saklanmaz).
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider            VARCHAR(20) NOT NULL DEFAULT 'demo';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_token      TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_payment_id VARCHAR(64);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS return_url          TEXT;

-- ---------- Google ile giriş ----------
-- Google ile açılan hesabın telefonu olmayabilir (phone UNIQUE olduğundan birden çok NULL serbesttir).
ALTER TABLE users ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users (google_sub) WHERE google_sub IS NOT NULL;

COMMIT;
