-- =====================================================================
-- Miço Usta Backend: MARMARA VE EGE MARİNALARI (devir raporu 16.3)
-- ---------------------------------------------------------------------
-- Mevcut veritabanında güvenle çalıştırılabilir: aynı adlı marina zaten
-- varsa (büyük/küçük harf farkı gözetilmez) o satır eklenmez.
--
-- Doğrulama notu (09.12.2026):
--   * Marina adları, il ve ilçeleri yayımlanmış marina rehberlerinden
--     (Kültür ve Turizm Bakanlığı listesi, PredictWind, Noonsite, marina
--     işletmelerinin siteleri) kontrol edildi.
--   * Koordinatlar YAKLAŞIKTIR (birkaç yüz metre). Yalnız West İstanbul
--     Marina'nın koordinatı kaynakta birebir doğrulandı. Haritada konum
--     kritikse Google Haritalar'dan kontrol edip güncelleyin.
--   * Telefonlar yalnız kaynakta bulunduysa yazıldı, diğerleri boş
--     bırakıldı. Uydurma numara yoktur.
--
-- Çalıştırma:  psql -U postgres -d mico_usta -f sql/04_marinalar.sql
-- =====================================================================

BEGIN;

INSERT INTO marinas (name, city, district, address, latitude, longitude, phone)
SELECT v.name, v.city, v.district, v.address, v.lat, v.lng, v.phone
FROM (VALUES
  -- ---------- Marmara ----------
  ('Ataköy Marina',                          'İstanbul',  'Bakırköy',     'Ataköy 1. Kısım Mah. Rauf Orbay Cad. No:16/1, Bakırköy', 40.9733, 28.8722, '+90 212 560 42 70'),
  ('Setur Kalamış ve Fenerbahçe Marinası',   'İstanbul',  'Kadıköy',      'Fenerbahçe, Kadıköy',                                     40.9772, 29.0397, NULL),
  ('West İstanbul Marina',                   'İstanbul',  'Beylikdüzü',   'Beylikdüzü',                                              40.9603, 28.6592, NULL),
  ('Marina İstanbul',                        'İstanbul',  'Büyükçekmece', 'Büyükçekmece Körfezi',                                    40.9960, 28.5850, NULL),
  ('Güzelce Marina',                         'İstanbul',  'Büyükçekmece', 'Güzelce, Büyükçekmece',                                   41.0030, 28.5280, NULL),
  ('Viaport Marina',                         'İstanbul',  'Tuzla',        'Tuzla',                                                   40.8160, 29.2990, NULL),
  ('Pendik Marina (Marintürk İstanbul City Port)', 'İstanbul', 'Pendik', 'Pendik',                                                   40.8690, 29.2420, NULL),
  ('Setur Yalova Marina',                    'Yalova',    'Merkez',       'Yalova merkez',                                           40.6590, 29.2760, NULL),
  ('Çanakkale Belediyesi Marinası',          'Çanakkale', 'Merkez',       'Çanakkale merkez',                                        40.1520, 26.4040, NULL),
  -- ---------- Kuzey Ege ----------
  ('Setur Ayvalık Marina',                   'Balıkesir', 'Ayvalık',      'Ayvalık',                                                 39.3160, 26.6920, NULL),
  ('Burhaniye Marina',                       'Balıkesir', 'Burhaniye',    'Ören, Burhaniye',                                         39.4980, 26.9400, NULL),
  -- ---------- İzmir ----------
  ('Levent Marina',                          'İzmir',     'Balçova',      'Üçkuyular, Balçova',                                      38.4030, 27.0670, NULL),
  ('IC Çeşme Marina',                        'İzmir',     'Çeşme',        'Çeşme merkez',                                            38.3230, 26.3030, NULL),
  ('Port Alaçatı Marina',                    'İzmir',     'Çeşme',        'Alaçatı, Çeşme',                                          38.2580, 26.3750, NULL),
  ('Teos Marina',                            'İzmir',     'Seferihisar',  'Sığacık, Seferihisar',                                    38.1960, 26.7860, NULL),
  -- ---------- Aydın ----------
  ('Setur Kuşadası Marina',                  'Aydın',     'Kuşadası',     'Kuşadası',                                                37.8700, 27.2590, NULL),
  ('D-Marin Didim',                          'Aydın',     'Didim',        'Didim',                                                   37.3400, 27.2660, NULL),
  -- ---------- Bodrum (Güney Ege) ----------
  ('Yalıkavak Marina',                       'Muğla',     'Bodrum',       'Yalıkavak, Bodrum',                                       37.1050, 27.2900, NULL),
  ('D-Marin Turgutreis',                     'Muğla',     'Bodrum',       'Turgutreis, Bodrum',                                      37.0060, 27.2560, NULL),
  ('Milta Bodrum Marina',                    'Muğla',     'Bodrum',       'Bodrum merkez',                                           37.0330, 27.4230, NULL)
) AS v(name, city, district, address, lat, lng, phone)
WHERE NOT EXISTS (
  SELECT 1 FROM marinas m WHERE lower(m.name) = lower(v.name)
);

COMMIT;

-- Kontrol: SELECT city, district, name FROM marinas ORDER BY city, name;
