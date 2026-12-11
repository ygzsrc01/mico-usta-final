-- 06: Tekne kimlik alanları (prototip: tekne tipi, gövde no, kayıt limanı, motor, marina) ve
-- tekne aboneliği (paket, hak kullanımı). İki kez çalışsa da sorun olmaz.
BEGIN;

ALTER TABLE boats ADD COLUMN IF NOT EXISTS boat_type           VARCHAR(40);
ALTER TABLE boats ADD COLUMN IF NOT EXISTS hull_number         VARCHAR(40);
ALTER TABLE boats ADD COLUMN IF NOT EXISTS registry_port       VARCHAR(80);
ALTER TABLE boats ADD COLUMN IF NOT EXISTS engine_manufacturer VARCHAR(80);
ALTER TABLE boats ADD COLUMN IF NOT EXISTS engine_model        VARCHAR(80);
ALTER TABLE boats ADD COLUMN IF NOT EXISTS home_marina_id      UUID REFERENCES marinas(id) ON DELETE SET NULL;
ALTER TABLE boats ADD COLUMN IF NOT EXISTS home_marina_name    VARCHAR(200);
ALTER TABLE boats ADD COLUMN IF NOT EXISTS berth_number        VARCHAR(40);

-- ---------- Abonelik paketleri (Miço Usta: Başlangıç, Standart, VIP) ----------
ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS monthly_price NUMERIC(12, 2);
ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS price_note    VARCHAR(200);

-- Paket hakları artık adlı kalemlerdir (ör. "Motor Yağ Bakımı 2 kez/yıl"); kategoriye bağlı olanlar
-- hizmet talebinde "paket hakkımdan kullan" ile düşülür.
ALTER TABLE subscription_plan_allowances ALTER COLUMN category_id DROP NOT NULL;
ALTER TABLE subscription_plan_allowances ADD COLUMN IF NOT EXISTS name         VARCHAR(150);
ALTER TABLE subscription_plan_allowances ADD COLUMN IF NOT EXISTS unit_label   VARCHAR(40);
ALTER TABLE subscription_plan_allowances ADD COLUMN IF NOT EXISTS is_unlimited BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE subscription_plan_allowances ADD COLUMN IF NOT EXISTS sort_order   INT NOT NULL DEFAULT 0;

-- Örnek paketler (Temel/Standart/Kapsamlı) yerine Miço Usta paketleri.
UPDATE subscription_plans SET is_active = FALSE WHERE slug IN ('temel', 'standart', 'kapsamli');

INSERT INTO subscription_plans
  (name, slug, summary, billing_cycle, features, is_highlighted, can_apply_online, auto_renews, inspection_fee_discount_rate,
   has_dedicated_technician, sort_order, monthly_price, price_note)
VALUES
  ('Miço Başlangıç', 'mico-baslangic', 'Temel bakım ve düzenli kontrol', 'Monthly',
     ARRAY['Fotoğraflı durum raporu', 'Dijital bakım geçmişi', 'Paket hizmetlerinde keşif bedeli alınmaz'], FALSE, TRUE, TRUE, 100, FALSE, 10, 5500, 'Tekneye göre · boyut ve sistemlere göre fiyatlandırılır'),
  ('Miço Standart', 'mico-standart', 'Daha fazla bakım, daha fazla temizlik', 'Monthly',
     ARRAY['Fotoğraflı durum raporu', 'Dijital bakım geçmişi', 'Paket hizmetlerinde keşif bedeli alınmaz'], TRUE, TRUE, TRUE, 100, FALSE, 20, 8500, 'Tekneye göre · Başlangıç paketi + ek hizmetler'),
  ('Miço VIP', 'mico-vip', 'Tekneniz yıl boyunca Miço Usta kontrolünde', 'Monthly',
     ARRAY['Tekneye özel sorumlu Miço', 'Teknenin kullanım öncesi hazırlanması', 'Arıza tespiti ve onarım organizasyonu'], FALSE, TRUE, TRUE, 100, TRUE, 30, 13500, 'Tekneye göre · Standart paket + VIP ayrıcalıklar')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO subscription_plan_allowances (plan_id, category_id, quantity, period, name, unit_label, is_unlimited, sort_order)
SELECT p.id, c.id, v.adet, 'Yearly', v.ad, v.birim, v.sinirsiz, v.sira
FROM (VALUES
  ('mico-baslangic', 'makine',            'Motor Yağ Bakımı',                     1,  'kez/yıl', FALSE, 1),
  ('mico-baslangic', 'temizlik-ve-bakim', 'İç ve Güverte Temizliği',              2,  'kez/yıl', FALSE, 2),
  ('mico-baslangic', 'mekanik-ve-hidrolik','Motor Çalıştırma ve Genel Tekne Kontrolü', 12, 'kez/yıl', FALSE, 3),
  ('mico-baslangic', NULL,                'Fotoğraflı Durum Raporu',              0,  'her kontrolde', TRUE, 4),
  ('mico-baslangic', NULL,                'Dijital Bakım Geçmişi',                0,  'aktif', TRUE, 5),
  ('mico-standart',  'makine',            'Motor Yağ Bakımı',                     2,  'kez/yıl', FALSE, 1),
  ('mico-standart',  'temizlik-ve-bakim', 'İç ve Güverte Temizliği',              4,  'kez/yıl', FALSE, 2),
  ('mico-standart',  'mekanik-ve-hidrolik','Motor Çalıştırma ve Genel Tekne Kontrolü', 12, 'kez/yıl', FALSE, 3),
  ('mico-standart',  NULL,                'Fotoğraflı Durum Raporu',              0,  'her kontrolde', TRUE, 4),
  ('mico-standart',  NULL,                'Dijital Bakım Geçmişi',                0,  'aktif', TRUE, 5),
  ('mico-vip',       'temizlik-ve-bakim', 'İç ve Güverte Temizliği',              12, 'kez/yıl', FALSE, 1),
  ('mico-vip',       'mekanik-ve-hidrolik','Haftalık Kapsamlı Tekne Kontrolü',    52, 'kez/yıl', FALSE, 2),
  ('mico-vip',       'makine',            'Arıza Tespiti ve Onarım Organizasyonu', 0, 'sınırsız', TRUE, 3),
  ('mico-vip',       NULL,                'Detaylı Fotoğraflı Raporlama',         0,  'sınırsız', TRUE, 4),
  ('mico-vip',       NULL,                'Dijital Bakım Geçmişi',                0,  'aktif', TRUE, 5)
) AS v(plan, kategori, ad, adet, birim, sinirsiz, sira)
JOIN subscription_plans p ON p.slug = v.plan
LEFT JOIN categories c ON c.slug = v.kategori
WHERE NOT EXISTS (SELECT 1 FROM subscription_plan_allowances a WHERE a.plan_id = p.id AND a.name = v.ad);

-- ---------- Tekne aboneliği ----------
CREATE TABLE IF NOT EXISTS boat_subscriptions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  boat_id         UUID NOT NULL REFERENCES boats(id) ON DELETE CASCADE,
  plan_id         UUID NOT NULL REFERENCES subscription_plans(id),
  status          VARCHAR(20) NOT NULL DEFAULT 'Active',   -- Active | Cancelled
  monthly_price   NUMERIC(12, 2) NOT NULL,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at    TIMESTAMPTZ,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_boat_subscriptions_aktif ON boat_subscriptions (boat_id) WHERE status = 'Active';

-- Paket hakkından açılan talepler (hak kullanımı bu bağlantıdan sayılır).
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS subscription_allowance_id UUID REFERENCES subscription_plan_allowances(id);
ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS boat_subscription_id      UUID REFERENCES boat_subscriptions(id);

-- Abonelik ödemeleri de payments tablosuna yazılır (purpose = 'Subscription').
ALTER TABLE payments ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS boat_subscription_id UUID REFERENCES boat_subscriptions(id) ON DELETE SET NULL;

COMMIT;
