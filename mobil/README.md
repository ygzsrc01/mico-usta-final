# Miço Usta Mobil

İstanbul Gedik Üniversitesi · MFK420 Mezuniyet Projesi. [micousta.com](https://micousta.com)'daki tekne bakım ve
teknik servis hizmetinin mobil uygulaması (React Native + Expo, TypeScript). Uygulama kendi backend'imize bağlanır
(Node.js + Express + PostgreSQL, bu deponun `backend/` klasörü). Üç rol vardır: tekne sahibi, usta ve yönetici.

> Projeye yeni katılıyorsan önce **[DEVIR_TESLIM.md](DEVIR_TESLIM.md)**'yi oku: kurulum, kod haritası, kurallar ve kalan işler.
> Bu sürümde nelerin eklendiği, düzeltildiği ve değiştiği: **[DEGISIKLIKLER.md](DEGISIKLIKLER.md)**.

## Çalıştırma

Gerekenler: Node.js LTS, Git, telefonda **Expo Go** (güncel sürüm, SDK 58). Ayrıntılar: [EKIP_KURULUM_REHBERI.md](EKIP_KURULUM_REHBERI.md).

```bash
npm install
copy .env.example .env      # Mac/Linux: cp .env.example .env
npx expo start              # Windows PowerShell engellerse: npx.cmd expo start
```

QR kodu Expo Go ile okutun. Expo Go ilk kullanımda ücretsiz bir Expo hesabı ister (`npx expo login --browser`).

Testler ve tip kontrolü:

```bash
npm test               # birim testleri (jest): arama, tarih, para, mesafe, durum etiketleri, API istemcisi
npx tsc --noEmit       # tip kontrolü
```

## Yapı

```
src/
  app/                  Expo Router ekranları
    giris, dogrulama    Telefon + SMS koduyla giriş
    (musteri)/          Tekne sahibi akışı
      (sekmeler)/       Özet · Hizmetler · İşlerim · Teknelerim · Profil
      hizmet, talep, is, odeme, tekne, abonelik, marinalar, tarif-et
    (usta)/             Usta akışı
      (sekmeler)/       Genel · Takvim · İşlerim · Tekneler · Profil
      is/               İş detayı: kabul, teklif, başlat, yapılan işler, tamamla
    (yonetici)/         Yönetici (operasyon) akışı
      (sekmeler)/       Panel · Emirler · Müşteriler · Yönetim · Profil
      is, yeni-emir, is-ata, hizmet, paket, usta, rapor
    bildirimler         Bildirim kutusu (üç rol)
  components/           Ortak bileşenler
  context/              Oturum (rol, token)
  lib/api/              Backend istemcisi ve uç çağrıları
  lib/                  Yardımcılar (tarih, para, konum, durum etiketleri)
  theme/                Renk, boşluk, yazı
```

## Özellikler

| Alan | Durum |
|---|---|
| Giriş (telefon + SMS), güvenli oturum, otomatik token yenileme, üç rol | Hazır |
| Tekne sahibi Özet sayfası, hizmet kataloğu (arama, kategori, keşif etiketi) | Hazır |
| Teknelerim ve dijital karne (teknik kimlik, motor saati, servis geçmişi, giderler, PDF rapor) | Hazır |
| Keşif talebi, İşlerim, iş akışı çizelgesi, fotoğraflı süreç, yapılan işler, değerlendirme | Hazır |
| Teklif onayı: demo kart ödemesi (3D Secure) ya da paket hakkı | Hazır (ödeme demodur) |
| Abonelik: Miço Başlangıç/Standart/VIP, pakete geçiş, hak kullanımı, aboneliğe hizmet ekleme | Hazır (ödeme demodur) |
| Usta: Genel Bakış, işler, takvim, kabul/red, teklif, yapılan işler, tamamla, tekneler, profil | Hazır |
| Yönetici: gösterge paneli, servis emirleri, usta atama, müşteriler, sistem yönetimi, raporlar | Hazır |
| Push bildirimleri ve bildirim kutusu | Hazır (push APK'da; Expo Go'da yok) |
| Marinalar: liste, harita, bana yakın · "Sorunu tarif edin" kategori önerisi | Hazır |
| Google ile giriş, e-posta bildirimi, canlı mesajlaşma | Kapsam dışı |

## Notlar

- **API adresi** `.env` içindeki `EXPO_PUBLIC_API_URL` (kendi backend'imizin adresi, ör. `http://192.168.1.102:3000`).
  Sunum için gerçekçi veri: backend klasöründe `npm run demo:veri`.
- **Önizleme modu:** Giriş ekranının altındaki "çevrimdışı önizleme" düğmeleri sunucuya bağlanmadan ekranları gezdirir
  (yalnız geliştirme derlemesinde görünür).
- **Demo fiyat:** `.env` içinde `EXPO_PUBLIC_DEMO_KESIF_BEDELI` doluysa keşif bedeli yalnız ekranda o tutarla gösterilir,
  gerçek tahsilat değişmez ve detayda "Demo fiyatı" notu çıkar.
- **Push bildirimi** Expo Go'da çalışmaz; APK ve Firebase/Expo kurulumu gerekir (bkz. EKIP_KURULUM_REHBERI.md).
  Google ile giriş, e-posta bildirimi ve canlı mesajlaşma kapsam dışı bırakıldı.
- Çalışma düzeni: `main`'e doğrudan değil, `feature/…` dalı ve pull request ile.
