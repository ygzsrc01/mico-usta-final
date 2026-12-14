# Herkesin kullanabileceği yayın rehberi

Amaç: hocalar ve başka kişiler **kendi telefonundan** (iPhone/Android) uygulamayı kurup kendi numarasıyla hesap açsın.
Bunun için backend senin bilgisayarında değil internette çalışmalıdır. Üç adım: **(1) bulutta backend + veritabanı, (2) telefon uygulaması, (3) ekibe davet linki.**

## 1) Backend + veritabanı (bir kez, ~30 dk, ücretsiz)

Gerekli hesaplar: **Neon** (veritabanı), **Render** (sunucu). İkisine GitHub hesabınla girilir.

1. **Neon** (neon.tech) → New project → bölge Frankfurt. "Connection details" ekranından host, database, user, password al.
2. Tabloları kur (bilgisayarında, `backend` klasöründe):
   ```powershell
   $env:DB_HOST="<neon host>"; $env:DB_NAME="<db>"; $env:DB_USER="<user>"; $env:DB_PASSWORD="<şifre>"; $env:DB_SSL="true"
   node scripts/db-kur.mjs
   ```
   İsteğe bağlı: 50 demo usta için `npm run demo:ustalar` (aynı ortam değişkenleriyle).
3. **Render** (render.com) → New → Blueprint → `ygzsrc01/mico-usta-final` deposunu seç, kök olarak `render.yaml` (depo kökünde).
   Sorulan değerler: `DB_*` (Neon'dan), `PUBLIC_BASE_URL` (Render'ın verdiği `https://....onrender.com`), `IYZICO_API_KEY` / `IYZICO_SECRET_KEY` (sandbox anahtarların; yalnız Render paneline yaz, depoya değil).
4. Yönetici hesabı: Render → Shell → `npm run kullanici-rolu -- +905XXXXXXXXX Admin`, sonra uygulamada "Şifremi unuttum" ile şifre belirle.
5. Kontrol: `https://....onrender.com/api/health` açılmalı.

Notlar:
- Ücretsiz Render planı 15 dk kullanılmazsa uyur; ilk istek ~50 sn sürer. Sunumdan önce linki bir kez açıp uyandır.
- Ücretsiz planda **yüklenen fotoğraf ve CV'ler yeniden başlatmada silinir.** Kalıcı olsun istersen `starter` plan + `render.yaml`daki disk (~7 $/ay).
- `OTP_KODUNU_GOSTER=true` olduğu için SMS kodu ekranda kendiliğinden dolar (gerçek SMS sağlayıcısı yok). Gerçek kullanıcıya açmadan önce kapatılmalı.

## 2) Telefon uygulaması

`mobil/eas.json` içindeki `production` ve `preview` profillerinde `EXPO_PUBLIC_API_URL` değerini Render adresiyle (`https://...onrender.com`) değiştir.

### iPhone → TestFlight (hocalar için en temizi)
Gerekli: **Apple Developer** (99 $/yıl, onayı 1-2 gün sürebilir) ve **Expo** hesabı (ücretsiz).
```powershell
cd mobil
npx eas-cli login
npx eas-cli build --platform ios --profile production
npx eas-cli submit --platform ios
```
App Store Connect → TestFlight → "Harici test" grubu aç → **herkese açık davet linki** oluştur. Hocalar linke dokunur, TestFlight'ı kurar, uygulamayı yükler. (İlk harici test sürümü Apple incelemesinden geçer, ~1 gün.) Aynı yapı güncellemeler için yeniden build + submit ile yenilenir.

### Android → APK linki (ücretsiz)
```powershell
npx eas-cli build --platform android --profile preview
```
Çıkan linki paylaş; telefonda indirilip kurulur.

### Apple hesabı gelene kadar geçici yol (ücretsiz): Expo Go
```powershell
npx eas-cli update --channel onizleme
```
Hocalar Expo Go'yu kurup linki/QR'ı açar. Bilgisayarın açık olması gerekmez. Sınır: push bildirimi ve Google girişi çalışmaz.

## 3) Sunumda
- Her kişi kendi numarasıyla "Tekne sahibi" olarak kayıt olur, kod ekranda kendiliğinden dolar.
- Usta tarafı için hazır hesaplar: demo ustalar (şifre `12345678A`) veya yeni usta başvurusu → yöneticiden onay.
- Ödeme için iyzico sandbox test kartı kullanılır (gerçek kart çekilmez).
