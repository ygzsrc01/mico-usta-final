# Birleştirme (Aralık 2026)

Projenin iki ayrı çizgisi tek depoda birleştirildi:

- **Taylan Polat Bulut sürümü** (`T4ylanS3C/micousta-backend`, `T4ylanS3C/mico-mobil-app`), Merve'nin ilk yüklediği kod
  üzerine kurulu: 48 mobil ekran, abonelik, yönetici mobili, puanlama, PDF rapor, push, demo verisi, belgeler.
  **Taban olarak bu alındı**; çünkü kapsamı daha geniş.
- **Yağız Sarıca sürümü** (`ygzsrc01/MicoUstaMobile`, `ygzsrc01/mico-usta-node-backend`): gerçek iyzico, Google ile giriş,
  11 haneli telefon kuralı, korumalı rotalar, 70 hizmetlik katalog. **Bunlar tabana taşındı.**

`backend/DEGISIKLIKLER.md` ve `mobil/DEGISIKLIKLER.md`, Taylan'ın kendi değişiklik günlüğüdür (birleştirmeden önceki hâl).

## Taban sürümde olup Yağız sürümünde olmayanlar (aynen korundu)
Abonelik paketleri ve paket hakkı, yönetici mobil ekranları (gösterge paneli, servis emirleri, müşteriler, sistem yönetimi,
otomatik raporlar), usta puanı/profili/atanmış tekneler, müşteri değerlendirmesi, "yapılan işler" listesi, 5 adımlı iş
akışı, teknik kimlikli karne ve PDF rapor, Expo Push, demo kart ödemesi (3D Secure), KVKK ekranı, web desteği, Docker,
demo veri betiği, `uctan-uca-test.mjs` ve 22 senaryolu web testi, belgeler.

## Yağız sürümünden taşınanlar

| Konu | Backend | Mobil |
|---|---|---|
| Gerçek kart ödemesi (iyzico Ödeme Formu, sandbox) | `src/lib/iyzico.ts`, `src/routes/iyzico.ts`, `sql/08_*.sql`; `ODEME_MODU=iyzico` | `is/[id].tsx` iyzico sayfasını açar, `lib/api/odeme.ts` |
| Google ile giriş | `src/lib/google.ts`, `POST /api/auth/google`, `users.google_sub` | `components/GoogleGirisi.tsx`, `lib/api/auth.ts`, `eas.json` (geliştirme derlemesi) |
| Telefon: yalnız 05XXXXXXXXX (11 hane) | `cepTelefonuDuzenle` (`lib/telefon.ts`), tek biçimde (`+905…`) saklama | `lib/telefon.ts` + test, giriş ekranında canlı uyarı, kod 6 hane |
| Geri kaydırınca girişe dönmeme | – | `_layout.tsx` `Stack.Protected` |
| 70 hizmetlik katalog | `sql/09_hizmet_katalogu.sql` (eski 6 örnek kategori pasife alınır, paket hakları yeni kategorilere taşınır) | – |
| Geliştirme derlemesi rehberi, tez taslağı | – | `docs/DEV_BUILD.md`, `docs/tez/YAGIZ_TEZ_TASLAGI.md` |
| Testler | `scripts/iyzico-google-test.mjs` (`npm run test:odeme`) | `lib/telefon.test.ts` |

## Ödeme modu
`ODEME_MODU` boşsa iyzico anahtarları (`IYZICO_API_KEY`, `IYZICO_SECRET_KEY`, `PUBLIC_URL`) varsa **iyzico**, yoksa **demo**.
`kapali`: ödemesiz onay. Uygulama modu `GET /api/pricing` → `paymentMode` ile öğrenir. Abonelik başvurusu her iki modda da
demo karttır (iyzico yalnız hizmet teklifi ödemesinde).

## Bilinen noktalar
- Taylan'ın 154 kontrolünden 3'ü sahte push sunucusu ister (`PUSH_SAHTE`); burada sunucusuz 151 koşuldu.
- İyzico'da başarılı ödemenin geri çağrısı (gerçek sandbox kartı ile) bu birleşik sürümde telefonda denenmedi; ödemenin
  başlatılması, ödenmemiş geri çağrı ve açık yönlendirme koruması testlerle doğrulandı.
- Google ile giriş gerçek bir Google hesabıyla bu sürümde denenmedi.
- Dosyalar LF satır sonuna çevrildi (`.gitattributes`); bu yüzden bazı dosyalar Taylan'ın deposuna göre tamamen değişmiş görünür.

## Rol seçimli giriş ve usta başvurusu (12.12.2026)

- Giriş ekranı önce rol sorar: "Tekne sahibi" / "Usta" (küçük bağlantı: "Yönetici girişi"); seçimden "Geri" ile dönülür. Çevrimdışı önizleme düğmeleri kaldırıldı.
- Sunucu `expectedRole` ile rolü doğrular: farklı roldeki numara girişi reddedilir (ör. usta numarası tekne sahibi olarak giremez).
- Yeni numara "Usta" ile girerse `Pending` usta hesabı açılır; mobilde `usta-basvuru` ekranı: ad soyad, deneyim yılı, şehir, uzmanlık alanları (kategoriler), özgeçmiş (PDF/JPG/PNG, `TechnicianCv`). Başvuru yöneticiye bildirim gönderir.
- Yönetici (Yönetim → Ustalar): başvuruyu, alanları ve CV'yi görür; onaylar ya da gerekçeyle reddeder. Reddedilen usta güncelleyip yeniden başvurur. Onaysız usta atama listelerinde ve otomatik atamada yer almaz.
- Otomatik atama (`OTOMATIK_USTA_ATAMA=true`) önce talebin kategorisinde uzman, onaylı ustayı seçer; yoksa en az açık işi olanı.
- Veritabanı: `sql/10_usta_basvuru.sql` (mevcut ustalar otomatik `Approved`). Test: `npm run test:odeme` 54/54.
- Formu göndermeyen usta adayı hesapları 7 gün sonra otomatik silinir (`lib/ustaTemizlik.ts`, 6 saatte bir çalışır; açılışta da).
- Demo ustalar: `cd backend && npm run demo:ustalar` 50 erkek, farklı isimli, onaylı usta ekler (1-3 uzmanlık alanı, deneyim, şehir). Her kategoride en az 4 usta vardır; tekrar çalıştırılabilir.
- Yönetici "Usta ata" listesi talebin hizmet alanında uzman ustaları "★ Uzman" ile en üstte gösterir; otomatik atama da önce uzman ustayı seçer.

## Şifreli kayıt ve giriş (12.12.2026)

- Kayıt: ad soyad, telefon, e-posta (isteğe bağlı), şifre tek formda; form `pending_registrations`'a yazılır, numara SMS koduyla doğrulanınca hesap açılır (`POST /api/auth/register` → `/register/verify`). Usta kaydı onay bekleyen hesap açar.
- Giriş: `POST /api/auth/login` (telefon + şifre). Şifre bcrypt özetiyle saklanır; 5 yanlış denemede hesap 2 dakika kilitlenir, kalan süre giriş ekranında küçük yazıyla görünür.
- Şifre kuralı: en az 8 karakter, en az bir harf ve bir rakam. "Şifremi unuttum": `POST /api/auth/password/reset` (SMS kodu + yeni şifre). Şifresi olmayan eski hesaplar (demo müşteri/usta/yönetici) da bu yolla şifre belirler.
- Eski `/api/auth/otp/*` uçları (yalnız kodla giriş) test betikleri ve geriye uyumluluk için duruyor; mobil artık kullanmıyor. Canlıya çıkmadan önce kapatılabilir.
- Veritabanı: `sql/11_sifre.sql`. Test: `npm run test:odeme` 84/84.

## Güvenlik ve düzeltmeler (12.12.2026)

- Profilden şifre değiştirme: `POST /api/users/me/password` (mevcut şifre doğrulanır, yanlış denemeler girişle aynı kilide sayılır); profil ekranında "Şifre değiştir".
- Yalnız kodla giriş (`POST /api/auth/otp/verify`) varsayılan KAPALI (410). Yalnız otomatik testler için `.env`'de `OTP_ILE_GIRIS=true` yapılır; canlıda false kalmalı. (`/otp/request` "Şifremi unuttum" için açık.)
- `npm run demo:ustalar` demo ustalara ve demo hesaplara (05000000001-3) test şifresi yazar (`DEMO_SIFRE`, varsayılan `12345678A`). Yalnız geliştirme/sunum için.
- Düzeltme: yönetici "usta ekle/düzenle" (`/api/admin/technicians`) başvuru alanları eklendikten sonra 500 veriyordu (GROUP BY); uçtan uca test yakaladı, giderildi.
- Düzeltme: `yeni-db.sh` yalnız 01-09 numaralı SQL'leri çalıştırıyordu; artık tüm numaralı dosyaları (10, 11 dahil) çalıştırır.
- Testler: uçtan uca 151/151 (demo modu, temiz veritabanı), `test:odeme` 90/90, mobil birim 43/43. Test ortamında `.env`'de `OTP_ILE_GIRIS=true` gerekir.
