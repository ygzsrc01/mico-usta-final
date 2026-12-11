-- =====================================================================
-- Miço Usta Backend: ÖRNEK VERİ
-- ---------------------------------------------------------------------
-- Boş bir veritabanını denemeye hazır hâle getirir. Mevcut veritabanında
-- çalıştırılırsa var olan kayıtlara dokunmaz: aynı slug/telefon zaten
-- varsa o satır atlanır (ON CONFLICT DO NOTHING).
--
-- İçerik:
--   * 6 örnek kategori ve birkaç hizmet (gerçek liste Merve'nin veritabanında)
--   * 3 abonelik planı — ÖRNEKTİR, Miço Usta'nın gerçek paketleriyle değiştirin
--   * 3 test kullanıcısı (müşteri, usta, yönetici)
--
-- Çalıştırma:  psql -U postgres -d mico_usta -f sql/03_ornek_veri.sql
-- =====================================================================

BEGIN;

-- ---------- Kategoriler ----------
INSERT INTO categories (name, slug, description) VALUES
  ('Makine',                'makine',                'Motor bakımı, arıza tespiti, yakıt ve soğutma sistemleri'),
  ('Mekanik ve Hidrolik',   'mekanik-ve-hidrolik',   'Şaft, pervane, dümen ve hidrolik sistemler'),
  ('Elektrik ve Elektronik','elektrik-ve-elektronik','Akü, şarj, aydınlatma, navigasyon ve haberleşme cihazları'),
  ('Boya ve Gövde',         'boya-ve-govde',         'Zehirli boya, karina bakımı, fiberglas onarımı'),
  ('Temizlik ve Bakım',     'temizlik-ve-bakim',     'Detaylı temizlik, cila, tik güverte bakımı'),
  ('Tesisat',               'tesisat',               'Sintine pompası, temiz su, WC ve pis su sistemleri')
ON CONFLICT (slug) DO NOTHING;

-- ---------- Hizmetler (her kategoriden örnekler) ----------
INSERT INTO services (category_id, name, slug, description, base_price, currency, estimated_duration_label, tags, scope_items, sample_questions, sort_order)
SELECT c.id, v.name, v.slug, v.description, v.base_price, 'TRY', v.sure, v.tags, v.kapsam, v.sorular, v.sira
FROM (VALUES
  ('makine', 'Motor Periyodik Bakımı', 'motor-periyodik-bakimi', 'Yağ, filtre ve kayış değişimi ile genel motor kontrolü.', 12000, '3-5 saat',
     ARRAY['motor','yağ','filtre','bakım','periyodik'], ARRAY['Motor yağı ve filtre değişimi','Yakıt filtresi değişimi','Kayış kontrolü'], ARRAY['Motor yağını ne sıklıkla değiştirmeliyim?'], 1),
  ('makine', 'Motor Arıza Tespiti', 'motor-ariza-tespiti', 'Çalışmayan, titreyen veya duman atan motorlarda arıza tespiti.', 3500, '1-2 saat',
     ARRAY['motor','arıza','duman','titreşim','çalışmıyor','hararet'], ARRAY['Yerinde inceleme','Arıza raporu'], ARRAY['Motorum rölantide titriyor, neden olabilir?'], 2),
  ('mekanik-ve-hidrolik', 'Şaft ve Pervane Bakımı', 'saft-ve-pervane-bakimi', 'Şaft keçesi, rulman ve pervane kontrolü.', 9000, '4-6 saat',
     ARRAY['şaft','pervane','keçe','rulman','titreşim'], ARRAY['Şaft keçesi değişimi','Pervane balans kontrolü'], ARRAY['Seyirde titreşim var, pervane mi?'], 1),
  ('mekanik-ve-hidrolik', 'Hidrolik Dümen Servisi', 'hidrolik-dumen-servisi', 'Dümen sisteminde kaçak ve sertlik giderme.', 7000, '2-4 saat',
     ARRAY['dümen','hidrolik','yağ kaçağı','sertlik'], ARRAY['Hidrolik yağ yenileme','Hava alma'], ARRAY['Dümen sertleşti, ne yapmalıyım?'], 2),
  ('elektrik-ve-elektronik', 'Akü ve Şarj Sistemi Kontrolü', 'aku-ve-sarj-sistemi-kontrolu', 'Akü, alternatör ve şarj cihazlarının test edilmesi.', 2500, '1-2 saat',
     ARRAY['akü','şarj','alternatör','marş','elektrik'], ARRAY['Akü testi','Şarj voltajı ölçümü'], ARRAY['Motor marş basmıyor, akü mü?'], 1),
  ('elektrik-ve-elektronik', 'Navigasyon Cihazı Kurulumu', 'navigasyon-cihazi-kurulumu', 'Plotter, radar, GPS ve telsiz kurulumu.', 6000, '3-6 saat',
     ARRAY['navigasyon','gps','radar','plotter','telsiz','elektronik'], ARRAY['Cihaz montajı','Kablolama','Kalibrasyon'], ARRAY['Yeni plotter takılabilir mi?'], 2),
  ('boya-ve-govde', 'Zehirli Boya Uygulaması', 'zehirli-boya-uygulamasi', 'Karina temizliği ve zehirli boya (antifouling) uygulaması.', 25000, '2-3 gün',
     ARRAY['boya','zehirli boya','karina','antifouling','çekek'], ARRAY['Karina yıkama ve zımpara','İki kat zehirli boya'], ARRAY['Zehirli boya ne sıklıkla yapılır?'], 1),
  ('boya-ve-govde', 'Fiberglas Onarımı', 'fiberglas-onarimi', 'Çatlak, darbe ve jelkot hasarlarının onarımı.', 8000, '1-2 gün',
     ARRAY['fiber','fiberglas','çatlak','jelkot','gövde'], ARRAY['Hasar tespiti','Laminasyon ve jelkot'], ARRAY['Gövdede çatlak var, su alır mı?'], 2),
  ('temizlik-ve-bakim', 'Detaylı Tekne Temizliği', 'detayli-tekne-temizligi', 'İç ve dış detaylı temizlik, cila.', 6000, '1 gün',
     ARRAY['temizlik','cila','pasta','yıkama'], ARRAY['Dış yıkama','İç temizlik','Cila'], ARRAY['Sezon öncesi temizlik ne kadar sürer?'], 1),
  ('temizlik-ve-bakim', 'Tik Güverte Bakımı', 'tik-guverte-bakimi', 'Tik güvertenin temizliği ve yağlanması.', 7500, '1 gün',
     ARRAY['tik','teak','güverte','yağlama'], ARRAY['Tik temizliği','Tik yağı uygulaması'], ARRAY['Tik güverte kararmış, ne yapılır?'], 2),
  ('tesisat', 'Sintine Pompası Servisi', 'sintine-pompasi-servisi', 'Sintine pompası ve şamandıra şalterinin kontrolü veya değişimi.', 3000, '1-2 saat',
     ARRAY['sintine','pompa','su alıyor','sızıntı','şamandıra'], ARRAY['Pompa testi','Şalter kontrolü'], ARRAY['Sintinede sürekli su birikiyor.'], 1),
  ('tesisat', 'WC ve Pis Su Sistemi', 'wc-ve-pis-su-sistemi', 'Tuvalet, pis su tankı ve vana arızaları.', 4000, '2-3 saat',
     ARRAY['wc','tuvalet','pis su','tank','vana','koku'], ARRAY['Tıkanıklık giderme','Conta değişimi'], ARRAY['Tuvalet su basmıyor.'], 2)
) AS v(kategori, name, slug, description, base_price, sure, tags, kapsam, sorular, sira)
JOIN categories c ON c.slug = v.kategori
ON CONFLICT (slug) DO NOTHING;

-- ---------- Abonelik planları (ÖRNEK) ----------
INSERT INTO subscription_plans
  (name, slug, summary, billing_cycle, features, is_highlighted, can_apply_online, auto_renews, inspection_fee_discount_rate, has_dedicated_technician, sort_order)
VALUES
  ('Temel', 'temel', 'Sezon boyunca düzenli kontrol isteyen tekne sahipleri için.', 'Yearly',
     ARRAY['Yılda 2 periyodik kontrol', 'Keşif bedelinde %25 indirim', 'Bakım hatırlatmaları'], FALSE, FALSE, FALSE, 25, FALSE, 1),
  ('Standart', 'standart', 'Motor bakımı ve öncelikli randevu dahil en çok tercih edilen paket.', 'Yearly',
     ARRAY['Yılda 1 motor periyodik bakımı', 'Yılda 4 periyodik kontrol', 'Öncelikli randevu', 'Keşif bedelinde %50 indirim'], TRUE, FALSE, FALSE, 50, FALSE, 2),
  ('Kapsamlı', 'kapsamli', 'Teknesini tamamen bize bırakmak isteyenler için, size özel usta ile.', 'Yearly',
     ARRAY['Size özel usta', 'Yılda 2 motor bakımı', 'Aylık kontrol', 'Ücretsiz keşif'], FALSE, FALSE, FALSE, 100, TRUE, 3)
ON CONFLICT (slug) DO NOTHING;

-- Paket hakları (kategori slug'ı eşleşmezse satır eklenmez)
INSERT INTO subscription_plan_allowances (plan_id, category_id, quantity, period)
SELECT p.id, c.id, v.adet, 'Yearly'
FROM (VALUES
  ('standart', 'makine', 1),
  ('kapsamli', 'makine', 2),
  ('kapsamli', 'temizlik-ve-bakim', 2)
) AS v(plan, kategori, adet)
JOIN subscription_plans p ON p.slug = v.plan
JOIN categories c ON c.slug = v.kategori
WHERE NOT EXISTS (
  SELECT 1 FROM subscription_plan_allowances a WHERE a.plan_id = p.id AND a.category_id = c.id
);

-- ---------- Test kullanıcıları ----------
-- Uygulamada bu numaralarla giriş yapın; SMS_SAGLAYICI=konsol iken kod uygulamada ve terminalde görünür.
INSERT INTO users (phone, full_name, role) VALUES
  ('+905000000001', 'Test Müşteri', 'Customer'),
  ('+905000000002', 'Test Usta',    'Technician'),
  ('+905000000003', 'Test Yönetici','Admin')
ON CONFLICT (phone) DO NOTHING;

COMMIT;
