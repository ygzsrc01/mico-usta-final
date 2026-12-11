# Web üzerinde otomatik senaryo testi

`TEST_SENARYOLARI.md`'deki 22 senaryoyu, uygulamanın tarayıcı sürümünde (localhost:8081) gerçek tıklamalarla koşturur.
Müşteri ve usta için iki ayrı tarayıcı oturumu açılır; usta ataması yönetici API'siyle yapılır. Her adımın ekran
görüntüsü `cikti/` klasörüne yazılır.

## Önkoşullar

1. Backend çalışıyor ve **boş bir veritabanı** `sql/01–04` ile kurulmuş (test kullanıcıları ve marinalar gerekli;
   müşterinin hiç teknesi olmamalı, 9. senaryo bunu sınar).
2. Mobil web sürümü çalışıyor: `.env` → `EXPO_PUBLIC_API_URL=http://localhost:3000`, sonra `npx expo start --web`.
3. Python 3 ve Playwright: `pip install playwright pillow` ve `python -m playwright install chromium`.

## Çalıştırma

Giriş kodu aynı numaraya 60 saniyede bir istenebildiği için gruplar arasında bir dakika beklenir.

```bash
cd scripts/senaryo-testi
python grup1_giris_katalog.py        # 1–6
# 1 dk bekleyin
python grup2_tekne_talep_profil.py   # 7–13, 22
# 1 dk bekleyin
node grup3_hazirlik.mjs              # ikinci talebi açar, talepleri ustaya atar
# 1 dk bekleyin
python grup3_usta_teklif_is.py       # 14–21
```

Her satır `✅ no: açıklama` ya da `❌ no: ...` biçiminde yazılır.

## Notlar

- Fotoğraf seçimi web'de "Galeri" ile dosya seçme penceresinden yapılır. Test, kendi ürettiği bir görseli seçer.
- 13. senaryoda tarayıcının konumu Tuzla'ya (40.817, 29.300) ayarlanır.
- 22. senaryoda tarayıcı çevrimdışı yapılır, sonra "Tekrar dene" ile geri bağlanır.
- Testler web sürümünü sınar. Kamera, telefon konumu ve dokunma hissi gibi cihaza özgü şeyler ayrıca telefonda
  denenmelidir.
