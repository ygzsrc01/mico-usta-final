# Projenin Kod İşleyişi: Sunum Anlatımı

Hoca "projenin kod işleyişini açıkla" dediğinde kullanılacak anlatım.

## Kısa versiyon (30 saniye)

> "Uygulamamız React Native ve Expo ile yazılmış, TypeScript kullanıyoruz. Mevcut canlı Miço Usta backend'ine bağlanan bir mobil istemci. Kullanıcı telefon numarası ve SMS koduyla giriş yapıyor. Sunucu rolünü söylüyor: müşteri ya da usta. Uygulama da ona göre iki ayrı ekran grubundan birini açıyor. Ekranlar veriyi tek bir API istemcisi üzerinden çekiyor. Token yönetimi, hata yönetimi ve yükleme durumları ortak katmanlarda toplandı."

## Uzun versiyon (2-3 dakika)

### 1. Genel yapı

> "Proje üç katmandan oluşuyor. En üstte ekranlar var, yani kullanıcının gördüğü kısım. Ortada ortak bileşenler ve yardımcı fonksiyonlar var. En altta da sunucuyla konuşan API katmanı duruyor. Ekranlar hiçbir zaman doğrudan `fetch` çağırmıyor, hep API katmanından geçiyor. Böylece bir şeyi değiştirmek gerektiğinde tek yeri değiştirmemiz yetiyor."

### 2. Açılış ve giriş akışı

> "Uygulama açıldığında önce `OturumContext` çalışıyor. Telefonda güvenli alanda (iOS Keychain) saklı bir yenileme token'ı var mı diye bakıyor. Varsa sessizce oturumu geri yüklüyor, yoksa giriş ekranına gönderiyor. Giriş telefon numarası ve SMS koduyla yapılıyor. Doğrulama başarılı olunca sunucu bize token'ları ve kullanıcının rolünü veriyor. Admin hesabını mobilde kabul etmiyoruz."

### 3. Rol bazlı yönlendirme

> "Expo Router dosya tabanlı çalıştığı için klasör yapısı aynı zamanda rota yapısı. `(musteri)` ve `(usta)` iki ayrı grup. Müşteri Keşfet, Hizmetler, İşlerim, Teknelerim ve Profil sekmelerini görüyor. Usta Takvim, İşlerim ve Profil sekmelerini görüyor. Biri yanlış gruba girmeye çalışırsa kendi grubuna yönlendiriliyor."

### 4. API ve token yönetimi

> "Tüm istekler tek bir `istek` fonksiyonundan geçiyor. Bu fonksiyon token'ı ekliyor ve sunucunun standart yanıt zarfını açıyor. Hata varsa tek tip bir hata fırlatıyor. Erişim token'ı 15 dakikalık olduğu için süre dolunca sunucu 401 dönüyor. Biz de otomatik olarak yenileyip isteği tekrar atıyoruz, kullanıcı bunu fark etmiyor. Aynı anda birkaç istek 401 alırsa yalnızca bir yenileme yapılıyor, çünkü yenileme token'ı her kullanımda değişiyor."

### 5. Ekranlar veriyi nasıl alıyor

> "Ekranlarda `useVeri` adında ortak bir kanca kullanıyoruz. Yükleniyor, hata ve veri durumlarını tek yerde yönetiyor. Ekrana her dönüldüğünde veri tazeleniyor, aşağı çekince de yenileniyor. Böylece her ekranda aynı kodu tekrar yazmıyoruz."

### 6. Ana iş akışı: keşif talebinden işin bitmesine

> "Müşteri bir tekne ekliyor, hizmeti seçip keşif talebi oluşturuyor. Talep sunucuda usta atamasına gidiyor. Usta kendi uygulamasında atamayı kabul ediyor, teklif veriyor, işi başlatıyor ve fotoğraflı servis raporuyla bitiriyor. Müşteri bu süreci İşlerim ekranından takip ediyor. Talebi geri çekebiliyor, teklifi reddedebiliyor, randevu değişikliği isteyebiliyor. İki taraf da takvim ekranında randevularını görüyor. Takvim tek bir ortak bileşen, rol ayrımını sunucu yapıyor."

### 7. Cihaz özellikleri

> "Fotoğraf yüklerken önce görseli küçültüyoruz ve konum gibi gizli bilgileri siliyoruz. Sonra sunucudan aldığımız imzalı adrese doğrudan yüklüyoruz. Konum izniyle bize en yakın marinaları hesaplıyoruz, haritada da gösteriyoruz. Ayrıca 'Tarif et' özelliğinde kullanıcı sorununu yazıyor, sunucudaki yapay zekâ ona uygun hizmet kategorisi öneriyor."

### 8. Kalite ve test

> "Saf mantık kısımlarını Jest ile test ettik: arama, tarih, para, mesafe hesabı, durum etiketleri ve API istemcisi. Toplam 37 test var. Ekran tarafı için 22 senaryoluk elle test planımız ve kullanılabilirlik anketimiz var."

### 9. Sınırlar (dürüstçe)

> "Backend bize ait değil, mevcut canlı API'yi kullanıyoruz. Kart ödemesi o tarafta kapalı olduğu için mobilde ödeme akışını tamamlayamıyoruz. Kendi backend'imizi kurmak için altyapıyı hazırladık, ama bunu hocamıza danışıp karar vereceğiz."

## Tek çizimle özet

```
Ekran (src/app)
   │  useVeri / useOturum
   ▼
Ortak bileşenler + yardımcılar (components, lib)
   │
   ▼
API katmanı (client.ts → istek<T>)  ←→  jetonYonetici (Keychain)
   │
   ▼
Canlı Miço Usta API (.NET + PostgreSQL, Cloud Run)
```

## Sunarken

- Önce şemayı göster, sonra bir akışı baştan sona anlat: giriş → talep → usta → iş bitişi.
- "Neden böyle?" sorusunun cevabı: tekrar eden işi tek yerde topladık, bu yüzden değişiklik kolay ve hata az.
- Bilmediğin bir şeyi sorarsa uydurma. "Bu kısmı koddan bakıp net cevap veririm" demek, yanlış cevap vermekten iyidir.
