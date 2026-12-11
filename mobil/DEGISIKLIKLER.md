# Değişiklikler (Aralık 2026)

Bu belge, Merve'nin GitHub'a yüklediği son hâlin (ilk commit) üzerine yapılan çalışmayı özetler: nelerin **eklendiği**,
hangi **hataların düzeltildiği** ve nelerin **değiştirildiği**. Aynı belge iki depoda da var (`mico-mobil-app` ve
`mico-usta-backend`); her başlıkta hangi tarafın etkilendiği yazar. Ayrıntılı commit geçmişi için GitHub'da **Commits**
bölümüne bakın.

Durum: backend uçtan uca testi **154/154**, web'de otomatik koşturulan **22/22** senaryo, mobil birim testleri **39/39**,
`tsc` temiz.

---

## 1. Eklenenler

### Devir raporu 16–17. maddeler (ilk aşama)
- **Usta ataması ve kabul/red** (süreli), atama sonrası müşteriye bildirim. *(backend + mobil)*
- **Teklif → onay → başlat → iş günlüğü → raporla tamamlama** akışı; tamamlanan iş tekne karnesine servis kaydı ve
  gider olarak düşer. *(backend + mobil)*
- **Takvim** ve **randevu değişikliği** (isteme, geri çekme, yönetici onayı/reddi). *(backend + mobil)*
- **Bildirim sistemi**: olaylara bağlı bildirimler, okunmamış sayısı, bildirime dokununca ilgili iş açılır.
- **Fotoğraf yükleme** (imzalı adres), tekne ve iş günlüğü fotoğrafları.
- **"Sorunu tarif edin"**: yazılan soruna göre kategori önerisi.
- **Operasyon paneli** (web, `/panel`): talepler, usta atama, randevu kararları.
- **Docker** kurulumu, sunucuya taşıma rehberi, **KVKK aydınlatma metni** ekranı (taslak), **uygulama simgesi**.

### Bilgisayardan açma ve test
- Uygulama **tarayıcıda (localhost)** da çalışıyor: web'e özel depolama, harita (OpenStreetMap) ve onay pencereleri.
- **APK** derleme ayarları (`eas.json`, `http` izni), Android emülatörü rehberi.
- **22 senaryonun otomatik web testi** (Playwright betikleri: `scripts/senaryo-testi`).

### Ödeme ve bildirim
- **Demo kart ödemesi**: teklif onayı kartla ödenerek yapılır; **3D Secure** adımı, banka reddi, çift ödeme koruması.
  Yalnız test kartları kabul edilir, gerçek kart numarası reddedilir ve hiçbir yere yazılmaz. *(backend + mobil)*
- **Push bildirimleri** (Expo Push, "giden kutusu" deseniyle): tercih kapatılabilir, geçersiz jetonlar temizlenir.

### Figma prototipine göre eklenen ekranlar (son aşama)
**Tekne sahibi**
- **Özet** ana sayfası: tekne kartı, motor saati, toplam gider, servis sayısı, aktif iş, sıradaki randevu/bakım, son
  servisler, hızlı işlemler, motor saati güncelleme.
- **Abonelik**: Miço Başlangıç / Standart / VIP paketleri, tekneye paket (demo ödeme), **paket haklarım** ("1/2
  kullanıldı"), talepte **"Paket hakkımdan kullan"**, paket dışı hizmette **"Aboneliğime ekle (+₺/ay)"**.
- **Tekne karnesi**: teknik kimlik (tekne tipi, gövde no/HIN, kayıt limanı, motor, bağlama yeri), aktif abonelik,
  servis kayıtlarında yapılan işler, parçalar ve teknisyen notu, **PDF tekne raporu**.
- Tekne formuna **tekne tipi, gövde numarası, kayıt limanı**.
- İşlerim'de **Tümü/Aktif/Geçmiş** ve üstte sayılar; hizmet kartlarında **"Keşif ziyareti gerektirir"** etiketi.
- Biten işe **1–5 yıldız değerlendirme**.

**Usta**
- **Genel Bakış**: selamlama, açık iş, bugünkü iş, bu ay biten, usta puanı, sıradaki işler.
- İş kartlarında **Acil** etiketi ve motor saati / başlangıç / bitiş şeridi; iş detayında **5 adımlı iş akışı**.
- İş sürerken madde madde **"Yapılan işler"** (müşteri anlık görür, iş bitince karneye geçer).
- **Atanmış tekneler** sekmesi; **profil**: uzmanlık, bölge, sertifikalar, puan, "yeni işlere açık".

**Yönetici (artık mobilde)**
- **Gösterge paneli**: tekne, müşteri, usta, gelir sayıları; servis durumu ve abonelik dağılımı; son hareketler.
- **Servis emirleri**: süzgeçler, arama, usta atama, randevu kararları, **yeni servis emri** (müşteri adına).
- **Tekneler ve müşteriler**: son/sonraki bakım, paket, durum; müşteri ekleme.
- **Sistem yönetimi**: hizmet ekle/düzenle/pasif yap, paket fiyatı ve hakları, usta ekle/düzenle/pasif yap, ustalar
  listesinden **"İş ata"**.
- **Otomatik raporlar**: aylık operasyon, bakım önceliklendirme, müşteri segmentasyonu, gelir tahmini (yapay zekâ
  gerektirmez, gerçek verilerden hesaplanır).

### Sunum için
- **`npm run demo:veri`** (backend): 3 tekne sahibi, 4 tekne, 4 usta, servis geçmişi, giderler, abonelikler ve farklı
  aşamalarda işler. Giriş numaraları backend README'de.

---

## 2. Düzeltilen hatalar

| Nerede | Hata | Düzeltme |
|---|---|---|
| Backend | Tekne formundaki marina, bağlama yeri ve motor bilgisi sessizce kaydedilmiyordu | Sütunlar eklendi, kaydediliyor |
| Backend | Servis ve gider tarihleri İstanbul saatindeki bilgisayarda bir gün önce görünebiliyordu | `DATE` alanları metin olarak dönüyor |
| Backend | Bazı sorgularda parametre tipi çakışması, yönetici listesinde `status` sütun karışıklığı | Tip dönüşümleri ve takma adlar |
| Backend | Telefon numarası farklı biçimlerde kaydedilip aynı kişi ikinci hesap açabiliyordu | Numara tek biçime çevriliyor, eski kayıtlar eşleşiyor |
| Mobil | Web'de profil adı kaydedilmiyordu | Alandan çıkınca (`onBlur`) kaydediliyor |
| Mobil | Tekne düzenlenip dönülünce karne ve talep formu eski bilgiyi gösteriyordu | Ekrana dönülünce veri yenileniyor |
| Mobil | Müşteri, ustanın notunu sayfayı yenilemeden görmüyordu | İş sürerken detay 2,5 sn'de bir sessizce yenileniyor (5 sn hedefi) |
| Mobil (web) | Sayfa yenilenince hep ana sayfaya dönülüyordu | Tek sayfa çıktısı, oturum yüklenene kadar bekleme |
| Mobil (web) | Onay pencereleri tarayıcıda açılmıyordu | Ortak uyarı yardımcısı (telefonda Alert, web'de tarayıcı penceresi) |
| Mobil | Bağlantı hataları İngilizce/teknikti, istek takılı kalabiliyordu | Türkçe mesajlar, 20 sn zaman aşımı |
| Mobil | Karnede servis tarihi "Invalid Date" görünüyordu | Tarih biçimi düzeltildi |
| Mobil | Yönetici hesabı mobilde giriş yapamıyordu | Yönetici rolü mobilde açıldı |

---

## 3. Değiştirilenler

- **Görünüm**: antrasit + deniz turkuazı, sıcak kum zemin, mercan ana düğmeler, başlıklarda Fraunces yazı tipi,
  koyu giriş ekranı ve sekme çubuğu, dalga deseni (prototipin düzeni korunarak, renk ve hava bize özgü).
- Müşterinin ilk sekmesi **Keşfet → Özet**; ustanın açılış ekranı **İşlerim → Genel Bakış**.
- Profildeki **"E-posta ile bilgilendir" ve "Takvim ile bilgilendir"** kaldırıldı, yerine **"Anlık bildirim (push)"**.
- **Teklif onayı** ödemesiz değil, demo kartla ya da paket hakkıyla yapılıyor (`ODEME_MODU=kapali` ile eskisine dönülür).
- Örnek abonelik paketleri (Temel/Standart/Kapsamlı) yerine **Miço Başlangıç / Standart / VIP** (yönetim ekranından
  fiyat ve haklar değiştirilebilir).
- Yönetici işleri yalnız web panelinde değil, **mobilde de** var (web paneli çalışmaya devam ediyor).
- README, devir teslim, kurulum rehberi, test senaryoları ve tez taslakları bu duruma göre güncellendi.

---

## 4. Kurulum notu (mevcut veritabanı olanlar)

Backend klasöründe bir kez:
```powershell
npm.cmd install
psql -U postgres -d mico_usta -f sql/05_push_ve_odeme.sql
psql -U postgres -d mico_usta -f sql/06_tekne_ve_abonelik.sql
psql -U postgres -d mico_usta -f sql/07_yonetim_ve_profil.sql
```
Mobil klasöründe `npm.cmd install` (yeni paketler: yazı tipi, bildirim, PDF). Dosyalar iki kez çalışsa da sorun olmaz.

## 5. Kalanlar ve kapsam dışı

- Telefonda son deneme (kamera, PDF paylaşımı, yeni sekmeler); push için Firebase/Expo kurulumu ve APK.
- KVKK metnindeki şirket bilgileri ve hukuk onayı; paket fiyatlarının Miço Usta ile teyidi.
- SUS kullanıcı testi ve tezdeki boşluklar.
- Kapsam dışı: Google ile giriş, e-posta bildirimi, canlı mesajlaşma, seyir kaydı, yapay zekâ sohbet asistanı,
  gerçek ödeme ve gerçek SMS (demo/konsol modunda çalışır).
