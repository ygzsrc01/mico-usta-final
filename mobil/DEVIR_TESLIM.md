# Devir Teslim: Buradan Başla

Miço Usta Mobil projesine devam edecek ekip arkadaşları için giriş belgesi. Önce bunu oku, ayrıntılar için aşağıdaki
belgelere geç. Bu belge diğerlerini tekrar etmez, yalnızca yol gösterir.

## 1. Proje ne, nerede duruyor?

- **Ne:** micousta.com'daki tekne bakım ve teknik servis hizmetinin mobil uygulaması. React Native + Expo (SDK 58), TypeScript.
- **Backend:** Danışman yönlendirmesiyle **kendi backend'imize** geçildi: Node.js + Express + TypeScript + PostgreSQL,
  aynı depodaki [`backend/`](../backend) klasörü. Kurulum, uçlar ve yönetici paneli için
  [`backend/README.md`](../backend/README.md) dosyasına bakın. Canlı Miço Usta API'si (.NET) artık yalnızca karşılaştırma için.
- **Durum (11.12.2026):**
  - Üç rol de mobilde: **tekne sahibi** (Özet, hizmetler, işler, tekneler ve karne, abonelik), **usta** (Genel Bakış,
    takvim, işler, atanmış tekneler, profil) ve **yönetici** (gösterge paneli, servis emirleri, müşteriler, sistem
    yönetimi, otomatik raporlar). Ekranlar Figma prototipine göre, kendi görünümümüzle (antrasit, kum, mercan) yapıldı.
  - Akış: talep → usta ataması → teklif → iyzico kart ödemesi (test ortamı), demo kart ya da paket hakkı → iş (yapılan işler listesi) →
    tamamlama → tekne karnesi → değerlendirme. Abonelik (Miço Başlangıç/Standart/VIP), push bildirimi, PDF tekne raporu.
  - Mobil: 43 birim testi, `tsc` temiz. Backend: `npm run test:akis` ile 151 kontrol (push sahte sunucusuyla +3) ve
    `npm run test:odeme` ile 84 kontrol (telefon kuralı, rol seçimli giriş, usta başvurusu/onayı, Google, iyzico). Sunum verisi: `npm run demo:veri`.
  - Giriş: yalnız 05XXXXXXXXX (11 hane) cep numarası kabul edilir; Google ile giriş geliştirme derlemesinde çalışır
    ([docs/DEV_BUILD.md](../docs/DEV_BUILD.md)). Kart ödemesi iyzico sandbox'ıyla (`ODEME_MODU`, bkz. backend README).
  - Web paneli (`http://BACKEND_ADRESI:3000/panel`) de çalışmaya devam ediyor; aynı işler artık mobilde de var.
  - Uygulama üç yoldan açılır: bilgisayarda tarayıcı (`npx expo start --web` → localhost:8081), telefonda Expo Go,
    Android emülatörü. Gerçek simgeli APK için `eas build -p android --profile preview`.
    Ayrıntılar: [EKIP_KURULUM_REHBERI.md → Uygulamayı açmanın üç yolu](EKIP_KURULUM_REHBERI.md#uygulamayı-açmanın-üç-yolu).
  - [TEST_SENARYOLARI.md](TEST_SENARYOLARI.md)'deki 22 senaryo web'de otomatik koşturuldu: 22/22 geçti.

## 2. 15 dakikada kurulum

1. Kurulumu yap: Node.js LTS, Git, telefonda **Expo Go** (bkz. [EKIP_KURULUM_REHBERI.md](EKIP_KURULUM_REHBERI.md)).
2. Depoyu klonla ve bağımlılıkları kur:
   ```bash
   git clone https://github.com/ygzsrc01/mico-usta-final.git
   cd mico-usta-final/mobil
   npm install
   copy .env.example .env
   npx.cmd expo start
   ```
3. QR kodu Expo Go ile okut. Telefon ve bilgisayar aynı ağda olmalı. Açılmazsa `npx.cmd expo start --tunnel` dene.
4. Expo Go ilk açılışta ücretsiz bir Expo hesabı ister: `npx.cmd expo login --browser`.
5. Kontrol: `npm test` (43 test geçmeli) ve `npx.cmd tsc --noEmit` (hata vermemeli).

**Windows notları:**
- PowerShell `npx` komutunu engellerse `npx.cmd` kullan.
- npm bağımlılık çakışmasında `-- --legacy-peer-deps` ekle.
- JSON dosyalarını PowerShell `Set-Content` ile yazma. BOM ekliyor ve Expo'yu bozuyor.

**`.env`:** Depoda yok, `.env.example` var. `EXPO_PUBLIC_API_URL` backend'in adresidir: backend kendi
bilgisayarında çalışıyorsa `http://YEREL_IP:3000` (Windows'ta `ipconfig` → IPv4), sunucudaysa sunucunun adresi. Demo fiyat bayrağı
(`EXPO_PUBLIC_DEMO_KESIF_BEDELI`) yalnız sunumlarda açılır, yayın sürümünde boş kalır.

## 3. Kod haritası

| Klasör | İçerik |
|---|---|
| `src/app/` | Ekranlar (Expo Router, dosya = rota). `(musteri)/` ve `(usta)/` rol grupları, her birinde `(sekmeler)/` alt çubuk. |
| `src/lib/api/` | Sunucuyla konuşan tek katman. `client.ts` (zarf açma, 401 yenileme), `jetonYonetici.ts` (token), uç dosyaları, `tipler.ts`. |
| `src/lib/` | Yardımcılar: tarih, para, mesafe, konum, durum etiketleri, `useVeri` kancası. |
| `src/components/` | Ortak bileşenler (Ekran, Dugme, TalepKarti, TakvimEkrani, karne bölümleri...). |
| `src/context/` | `OturumContext`: oturum, rol, giriş/çıkış. |
| `src/theme/` | Renk, boşluk, yazı. |

Kodun genel işleyişini anlatan yazı: [docs/KOD_ANLATIMI.md](docs/KOD_ANLATIMI.md).

Yeni bir ekran eklerken:
- Veriyi `useVeri` ile çek.
- Sunucu çağrısını `src/lib/api/` altına koy, ekrandan doğrudan `fetch` yapma.
- Yükleme/hata için `VeriDurumu` bileşenini kullan.

## 4. Çalışma kuralları

- **Dal ve PR:** Her iş için dal aç (`feature/…`, `bugfix/…`, `chore/…`), PR ile `main`'e birleştir. `main`'e doğrudan push yok.
- **Ortak dosyalar:** `src/lib/api/` ve `src/theme/` değişiklikleri Yağız'la konuşularak yapılır.
- **Test verisi:** Deneme kayıtlarına "TEST" adını ver. Test hesapları: `+905000000001` müşteri, `+905000000002` usta,
  `+905000000003` yönetici (backend `sql/03_ornek_veri.sql`).
- **Gizli bilgi paylaşma:** `.env`, SMS kodu ve token'lar commit'e, ekran görüntüsüne ya da gruba konmaz.
- **Commit:** Commit mesajı Türkçe ve kısa olur (`feat: …`, `fix: …`, `docs: …`). Push'tan önce `npm test` ve `tsc` çalıştırılır.
- **Referans backend deposu** (`MicoUsta/micousta`) yalnız okunur. Ona push yapılmaz, çünkü her push canlıya otomatik deploy tetikler.

## 5. Kalan işler

Dağılım [GOREV_DAGILIMI.md](GOREV_DAGILIMI.md)'deki sorumluluk alanlarına göre yapıldı. Ekip içinde değiştirilebilir.

### Taylan Polat Bulut (mobil arayüz)
- [x] ~~Usta akışını canlıda uçtan uca dene~~ (kendi backend'de yapıldı; telefonda yeniden denenmeli): atama kabul → teklif → başlat → fotoğraflı günlük → tamamla. Bunun için bir test
      ustası hesabı ve atanmış iş gerekir. Hatalar için issue aç veya düzelt.
- [x] Uygulama simgesi ve açılış ekranı (öneri: antrasit zemin, turkuaz çapa; gerçek logo gelirse değiştirilir).
- [x] Ekranları Figma prototipiyle karşılaştır: eksik ekranlar eklendi (Özet, Genel Bakış, abonelik, yönetici ekranları). Telefonda son bir göz kontrolü yapılmalı.
- [x] Boş durum ve hata metinlerini gözden geçir (bağlantı hataları artık Türkçe, istekler 20 sn'de zaman aşımına uğrar).

### Fatma Merve Şengün (tasarım, bildirim, ödeme, doküman)
- [ ] Figma prototipinin linkini ve ekran görüntülerini depoya ekle (`docs/tasarim/`).
- [ ] KVKK / aydınlatma metni: **taslak ve ekran hazır** (`src/lib/kvkk.ts`, Profil → KVKK, giriş ekranında bağlantı). Köşeli parantezli şirket bilgileri doldurulup hukukçuya onaylatılmalı.
- [x] Ödeme ekranı: demo kart ödemesi ve 3D Secure adımı yapıldı (`src/app/(musteri)/odeme/[id].tsx`). Figma'yla görsel uyum kontrol edilmeli.
- [ ] Push için Firebase projesi ve Expo hesabı kurulumu (bkz. [EKIP_KURULUM_REHBERI.md](EKIP_KURULUM_REHBERI.md) → Push bildirimleri), ardından APK'da deneme.
- [ ] Tez raporunun kendi bölümleri ve kaynakça. Yağız'ın bölümleri [docs/TEZ_TASLAGI.md](docs/TEZ_TASLAGI.md)'de.
- [ ] Kullanıcı testi (SUS) organizasyonu: katılımcı bulma ve anket.

### Yağız Sarıca (API entegrasyonu, test)
- [x] [TEST_SENARYOLARI.md](TEST_SENARYOLARI.md)'deki 22 senaryoyu koştur, sonuçları kaydet (web'de otomatik, 22/22; cihaza özgü adımlar telefonda tekrar denenmeli).
- [ ] SUS sonuçlarını hesapla, tez taslağındaki `[…]` yerlerini doldur.
- [x] Kart ödemesi: demo olarak yapıldı (karar: gerçek ödeme kapsam dışı).
- [x] Google ile giriş: kapsam dışı (karar). E-posta bildirimi de kapsam dışı; yerine push bildirimi yapıldı.
- [x] Kendi backend kararı: verildi, Node.js + PostgreSQL backend kuruldu.

### İsteğe bağlı geliştirmeler
- Yapay zekâ sohbet asistanı (raporlar şu an yapay zekâsız, gerçek verilerden hesaplanıyor; API anahtarı ücretli).
- Seyir kaydı (sefer, mil) — prototipte var, uygulamada veri tutulmuyor.
- TestFlight ile iPhone'a dağıtım (Apple geliştirici hesabı gerekir).

## 6. Bilinen sorunlar ve sınırlar

- **Kart ödemesi:** Demo. Yalnız test kartları kabul edilir, gerçek para çekilmez (backend `.env` → `ODEME_MODU`).
- **Keşif bedeli 0:** Canlıda keşif ücretsiz, ekranda "Ücretsiz" yazıyor. Sunum için demo fiyat bayrağı var.
- **Türkçe karakterli arama:** Canlı API'de sonuç vermediği için arama cihazda yapılıyor.
- **Web sürümü:** Tam çalışır. Farklar: harita OpenStreetMap ile çizilir (internet gerekir), giriş bilgisi sekme
  kapanınca silinir, onay pencereleri tarayıcının kendi pencereleridir. Kamera ve gerçek konum için telefonda deneyin.
- **Expo Go simgesi:** Expo Go her projeyi kendi simgesiyle açar. Uygulamanın simgesi APK'da görünür.
- **Önizleme modu:** Giriş ekranındaki "çevrimdışı önizleme" sunucuya bağlanmaz. Bu modda takvim ve işler yüklenmez.
- **Push bildirimi:** Expo Go'da ve web'de çalışmaz; APK gerekir ve Firebase/Expo kurulumu yapılmadan jeton alınmaz.
  Bildirimler her durumda uygulama içindeki zil ikonunda görünür.
- **Backend tek bilgisayarda:** Sunucuya taşınana kadar Merve'nin bilgisayarı açık ve aynı ağda olmalı
  (bkz. backend `docs/SUNUCUYA_TASIMA.md`).
- **Kapsam dışı:** e-posta bildirimi, canlı mesajlaşma, Google girişi.

## 7. Belgeler

| Belge | Ne için |
|---|---|
| [README.md](README.md) | Proje özeti, çalıştırma, özellik tablosu |
| [EKIP_KURULUM_REHBERI.md](EKIP_KURULUM_REHBERI.md) | Bilgisayar ve telefon kurulumu |
| [GOREV_DAGILIMI.md](GOREV_DAGILIMI.md) | Kişi bazlı sorumluluk ve 14 haftalık plan |
| [TEST_SENARYOLARI.md](TEST_SENARYOLARI.md) | 22 uçtan uca senaryo ve SUS anketi |
| [docs/KOD_ANLATIMI.md](docs/KOD_ANLATIMI.md) | Kodun işleyişi (sunum anlatımı) |
| [docs/TEZ_TASLAGI.md](docs/TEZ_TASLAGI.md) | Tez taslağı (mimari, entegrasyon, test, yöntem) |
| [docs/TEKNOLOJI_OZETI.pdf](docs/TEKNOLOJI_OZETI.pdf) | Hangi araç, nerede, niye (tablo) |

## 8. Takılırsan

- Kurulum veya Expo sorunu: önce bu belgedeki Windows notlarına bak, sonra gruba yaz.
- API'nin bir alanı ne döndürüyor diye merak edersen `src/lib/api/tipler.ts`'e bak.
- Karar gerektiren konular (kapsam, backend, ödeme): ekip toplantısında konuşulur, danışmana Yağız iletir.
