-- 11: Telefon + şifre ile giriş. Şifre bcrypt özetiyle saklanır; 5 yanlış denemede hesap 2 dakika kilitlenir.
-- Kayıt formu önce kaydedilir (pending_registrations), SMS kodu doğrulanınca hesap açılır.
-- Mevcut hesaplar şifresiz kalır; "Şifremi unuttum" (SMS kodu) ile şifre belirlerler. İki kez çalışsa da sorun olmaz.
BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash       TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_count  INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until        TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS pending_registrations (
  phone         VARCHAR(20) PRIMARY KEY,
  role          VARCHAR(20) NOT NULL,
  full_name     VARCHAR(150) NOT NULL,
  email         VARCHAR(150),
  password_hash TEXT NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
