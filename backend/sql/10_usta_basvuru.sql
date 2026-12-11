-- 10: Usta başvurusu. Uygulamadan "Ustayım" ile giren yeni kişi onay bekleyen (Pending) usta hesabı olarak açılır,
-- bilgilerini (deneyim, uzmanlık kategorileri, CV) girer; yönetici onaylayınca (Approved) iş atanmaya başlar.
-- Mevcut ustalar otomatik "Approved" sayılır. İki kez çalışsa da sorun olmaz.
BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status  VARCHAR(20) NOT NULL DEFAULT 'Approved'; -- Pending | Approved | Rejected
ALTER TABLE users ADD COLUMN IF NOT EXISTS experience_years INT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS cv_asset_id       UUID REFERENCES media_assets(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS applied_at        TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_note     TEXT;

-- Ustanın uzman olduğu hizmet kategorileri; otomatik atama bu eşleşmeye göre usta seçer.
CREATE TABLE IF NOT EXISTS technician_categories (
  technician_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id   UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (technician_id, category_id)
);

COMMIT;
