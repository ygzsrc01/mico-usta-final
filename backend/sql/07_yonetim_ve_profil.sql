-- 07: Usta profili (uzmanlık, şehir, biyografi, sertifikalar, müsaitlik) ve müşteri değerlendirmesi (usta puanı).
-- İki kez çalışsa da sorun olmaz.
BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS specialty       VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS city            VARCHAR(80);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio             TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS certifications  TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS expertise_areas TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_available    BOOLEAN NOT NULL DEFAULT TRUE;

-- Tamamlanan iş için müşterinin 1-5 puanı ve yorumu (her işe bir kez).
CREATE TABLE IF NOT EXISTS service_ratings (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id     UUID NOT NULL UNIQUE REFERENCES service_requests(id) ON DELETE CASCADE,
  technician_id  UUID NOT NULL REFERENCES users(id),
  customer_id    UUID NOT NULL REFERENCES users(id),
  rating         SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment        TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_service_ratings_usta ON service_ratings (technician_id);

-- "Yapılan işler" listesi: usta iş sürerken madde madde ekler; tamamlanınca servis kaydına kopyalanır.
ALTER TABLE service_request_logs ADD COLUMN IF NOT EXISTS is_work_item BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE service_records      ADD COLUMN IF NOT EXISTS work_items   JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Hizmet keşif ziyareti gerektiriyor mu? Sütun ilk kez eklenirken temizlik hizmetleri "gerekmez" yapılır;
-- sonraki çalıştırmalarda yöneticinin yaptığı değişikliklere dokunulmaz.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'services' AND column_name = 'requires_inspection') THEN
    ALTER TABLE services ADD COLUMN requires_inspection BOOLEAN NOT NULL DEFAULT TRUE;
    UPDATE services s SET requires_inspection = FALSE FROM categories c WHERE c.id = s.category_id AND c.slug = 'temizlik-ve-bakim';
  END IF;
END $$;

-- Aboneliğe sonradan eklenen hizmet (prototip: "Aboneliğime ekle +₺/ay"). Yıllık hak ve aylık ek ücret.
CREATE TABLE IF NOT EXISTS boat_subscription_extras (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_subscription_id UUID NOT NULL REFERENCES boat_subscriptions(id) ON DELETE CASCADE,
  service_id           UUID REFERENCES services(id),
  category_id          UUID REFERENCES categories(id),
  name                 VARCHAR(200) NOT NULL,
  quantity             INT NOT NULL DEFAULT 2,
  monthly_price        NUMERIC(12, 2) NOT NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS subscription_extra_id UUID REFERENCES boat_subscription_extras(id);

COMMIT;
