# Miço Usta

İstanbul Gedik Üniversitesi · MFK420 Mezuniyet Projesi. Tekne sahiplerinin bakım, onarım ve teknik servis ihtiyaçlarını
mobil uygulamadan yönetebildiği sistem: tekne sahibi, usta ve yönetici (operasyon) rolleri, talep → teklif → ödeme → iş →
rapor akışı, tekne dijital karnesi, abonelik paketleri, bildirimler.

**Ekip:** Fatma Merve Şengün, Yağız Sarıca, Taylan Polat Bulut · **Danışman:** Dr. Öğr. Üyesi Burcu Bektaş Güneş

Bu depo projenin **son ve birleştirilmiş** sürümüdür (Aralık 2026). İçinde iki bölüm vardır:

| Klasör | İçerik | Teknoloji |
|---|---|---|
| [`mobil/`](mobil) | Mobil uygulama (iOS, Android, web) | React Native, Expo SDK 58, TypeScript |
| [`backend/`](backend) | API, yönetici paneli (`/panel`), veritabanı dosyaları | Node.js, Express 5, TypeScript, PostgreSQL |
| [`docs/`](docs) | Geliştirme derlemesi rehberi, tez taslağı | |

Nasıl birleştirildiği ve hangi özelliğin kimden geldiği: [DEGISIKLIKLER.md](DEGISIKLIKLER.md).

## Hızlı başlangıç

Gerekenler: Node.js LTS, PostgreSQL 16+ (ya da Docker), Git, telefonda **Expo Go** (SDK 58).

```bash
# 1) Veritabanı: boş bir veritabanı açıp sql/ dosyalarını sırayla çalıştırın (ayrıntı: backend/README.md)
# 2) Backend
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env  → şifre ve JWT_SECRET yazın
npm run dev                 # http://localhost:3000

# 3) Mobil (başka terminal)
cd mobil
npm install
cp .env.example .env        # EXPO_PUBLIC_API_URL: bilgisayarın yerel ağ adresi (telefondan erişim için)
npx expo start --go         # QR'ı Expo Go ile okutun  (tarayıcı için: npx expo start --web)
```

Test hesapları (`backend/sql/03_ornek_veri.sql`): `05000000001` müşteri, `05000000002` usta, `05000000003` yönetici.
SMS sağlayıcısı yokken giriş kodu geliştirmede ekranda otomatik doldurulur.

## Özellikler

| Alan | Durum |
|---|---|
| Telefon + SMS koduyla giriş (yalnız `05XXXXXXXXX`, 11 hane), oturum yenileme, 3 rol | Hazır |
| Google ile giriş | Hazır, yalnız geliştirme derlemesinde (Expo Go'da çalışmaz) · gerçek hesapla denenmedi |
| Kart ödemesi: **iyzico** (sandbox), demo kart ya da ödemesiz mod (`ODEME_MODU`) | Hazır · iyzico telefonda uçtan uca denenmedi |
| Hizmet kataloğu: 10 kategori, 70 hizmet (micousta.com'dan) | Hazır |
| Talep, usta atama, teklif, onay, iş günlüğü, rapor, değerlendirme | Hazır |
| Tekne karnesi, motor saati, giderler, PDF rapor | Hazır |
| Abonelik paketleri (Başlangıç, Standart, VIP), paket hakkı kullanımı | Hazır (ödeme demo) |
| Yönetici: mobilde panel, servis emirleri, müşteriler, sistem yönetimi, otomatik raporlar; web paneli | Hazır |
| Bildirim (uygulama içi, Expo Push), takvim, randevu değişikliği, fotoğraf yükleme | Hazır |
| Gerçek SMS (NetGSM bağlantısı yazıldı), canlı iyzico, iPhone'da Google girişi | Yapılmadı (hesap/belge gerekir) |

## Testler

| Komut | Ne yapar | Sonuç (birleştirme sonrası) |
|---|---|---|
| `cd mobil && npm test` | Birim testleri (jest) | 43/43 |
| `cd mobil && npx tsc --noEmit` | Tip kontrolü | temiz |
| `cd backend && npm run test:akis` | Uçtan uca akış (çalışan backend, `ODEME_MODU=demo`, `OTP_ILE_GIRIS=true`) | 151/151 |
| `cd backend && npm run test:odeme` | Telefon kuralı, şifreli kayıt/giriş, şifre kilidi, rol seçimli giriş, usta başvurusu ve onayı, Google, iyzico sandbox (`ODEME_MODU=iyzico`) | 90/90 |
| `mobil/TEST_SENARYOLARI.md` | 22 elle/web senaryosu | Taylan web'de otomatik koşturmuş; bu birleşik sürümde yeniden koşturulmadı |

## Belgeler

[mobil/DEVIR_TESLIM.md](mobil/DEVIR_TESLIM.md) (devir-teslim, kurulum, kod haritası) ·
[mobil/EKIP_KURULUM_REHBERI.md](mobil/EKIP_KURULUM_REHBERI.md) · [backend/README.md](backend/README.md) (kurulum, uçlar) ·
[docs/DEV_BUILD.md](docs/DEV_BUILD.md) (Google girişi için geliştirme derlemesi) ·
[docs/tez/YAGIZ_TEZ_TASLAGI.md](docs/tez/YAGIZ_TEZ_TASLAGI.md)
