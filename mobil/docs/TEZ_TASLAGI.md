# Miço Usta Mobil Uygulaması — Tez Taslağı (Yağız Sarıca bölümleri)

> Taslaktır. `[…]` ile işaretli yerler henüz ölçülmemiş ya da ekipten alınacak bilgilerdir; doldurulmadan sonuç gibi
> yazılmamalıdır. Üniversitenin tez şablonuna aktarılırken başlık numaraları ve biçim uyarlanır.
>
> **Güncelleme (10.12.2026):** Bu taslak, canlı .NET API'ye entegrasyon dönemine göre yazıldı. Proje sonradan kendi
> Node.js + PostgreSQL backend'ine geçti. Şu bölümler artık güncel değil ve yeniden yazılmalı: **1.2 Kapsam**,
> **2. Gereksinimler** tablosu (teklif onayı, bildirim ve yapay zekâ satırları artık çalışıyor), **3.1 Genel yapı**,
> **4.5 Dosya yükleme** ve **6. Sorunlar** tablosundaki canlı veriye ilişkin satırlar. Backend'i anlatan yeni metin
> taslağı: [TEZ_BACKEND_BOLUMU.md](TEZ_BACKEND_BOLUMU.md).

## 1. Giriş

### 1.1 Problem ve amaç
Tekne bakımında doğru uzmanı bulmak, hizmet kapsamını anlamak ve sürecin ilerlemesini izlemek tekne sahibi için zordur.
Bu proje, micousta.com’da sunulan tekne bakım ve teknik servis hizmetini mobil uygulamaya taşıyarak tekne sahibi, usta
ve operasyon ekibini tek bir akışta buluşturmayı amaçlar.

### 1.2 Kapsam
Mobil uygulama, mevcut ve canlı çalışan bir backend’e (ASP.NET Core, PostgreSQL, Google Cloud Run) bağlanan bir
istemcidir; yeni backend yazılmamıştır. Mobilde iki rol desteklenir: **tekne sahibi (Customer)** ve **usta
(Technician)**. Yönetici (Admin) işlemleri web panelinde kalır.

> Not: Ön sunumda 5 rol (tekne sahibi, usta, OPS, CRM, admin) ve Node.js tabanlı bir API öngörülmüştü. Mevcut backend
> .NET tabanlıdır ve üç rol tanımlar. Bu fark, kapsamın mevcut sisteme entegrasyon olarak yeniden tanımlanmasına yol
> açmıştır. [Danışmanla netleştirildiği tarih/karar eklenecek]

## 2. Gereksinimler ve kapsam kararları

| Gereksinim | Durum | Not |
|---|---|---|
| Rol bazlı giriş ve yetkilendirme | Tamamlandı | Telefon + SMS kodu; müşteri ve usta ayrı akış |
| Tekne karnesi (tekne, motor saati, bakım, gider) | Tamamlandı | Servis kayıtları ve giderler elle de eklenebilir |
| Hizmet talebi ve paket yönetimi | Tamamlandı | Tekneye paket (demo ödeme), hak kullanımı, paket hakkından talep; yönetici paket fiyatı ve haklarını düzenler |
| Keşif → teklif → onay → hizmet → rapor akışı | Tamamlandı | Teklif onayı demo kart ödemesiyle (3D Secure adımı dahil) yapılır |
| Usta görevleri, servis formu, fotoğraflı rapor | Tamamlandı | Canlıda usta senaryosu denenecek [sonuç] |
| Bildirim altyapısı | Tamamlandı | Uygulama içi bildirim kutusu ve push bildirimi (APK’da; Expo Go push almaz) |
| İki aşamalı ödeme (keşif ve hizmet bedeli) | Kısmen | Hizmet bedeli ve abonelik demo kartla ödenir; keşif ücretsiz, gerçek ödeme kuruluşu entegrasyonu yok |
| Yapay zekâ destekli tanı asistanı | Kısmen | Backend’in kategori öneri ucu kullanıldı; arıza analizi değil |

Canlı mesajlaşma, e-posta bildirimi ve Google ile giriş kapsam dışı bırakılmıştır. Kart ödemesi, ödeme kuruluşu sözleşmesi gerektirdiğinden demo olarak gerçekleştirilmiştir.

## 3. Sistem mimarisi

### 3.1 Genel yapı
Sistem üç katmanlıdır: mobil istemci (React Native, Expo, TypeScript), canlı API (ASP.NET Core, Google Cloud Run) ve
veritabanı (PostgreSQL). İstemci yalnızca HTTPS üzerinden API ile konuşur; iş kuralları ve yetki denetimi sunucudadır.

### 3.2 İstemcinin iç yapısı
- **Ekranlar (`src/app`)**: Expo Router ile dosya tabanlı yönlendirme. Müşteri ve usta akışları ayrı rota gruplarıdır
  (`(musteri)`, `(usta)`); her biri alt çubuk (sekmeler) ve ayrıntı ekranlarından oluşur. Giriş yapan kullanıcının
  rolü yanlış akışa girmeyi engelleyen bir yönlendirme korumasıyla denetlenir.
- **API istemcisi (`src/lib/api`)**: tüm uç çağrıları tek bir `istek` fonksiyonundan geçer.
- **Oturum (`src/context`)**: rol, kullanıcı ve oturum geri yükleme.
- **Ortak bileşenler (`src/components`) ve tema (`src/theme`)**: kart, düğme, form girdileri, durum rozetleri.

### 3.3 Teknoloji seçimleri ve gerekçeleri
| Seçim | Gerekçe |
|---|---|
| React Native + Expo | Tek kod tabanıyla iOS/Android, Expo Go ile hızlı test; danışmanla kesinleşti |
| TypeScript (strict) | API sözleşmesi büyük; tip güvenliği hataları derleme zamanında yakalar |
| Expo Router | Rota yapısı klasör yapısından türer; iki ayrı akışı gruplamak kolaydır |
| expo-secure-store | Token’ların iOS Keychain / Android Keystore’da saklanması |
| expo-image-picker, expo-image-manipulator | Backend’in istediği görsel küçültme ve EXIF temizliği istemcide yapılır |
| react-native-maps, expo-location | Marina haritası ve “bana yakın” sıralaması |

## 4. Backend entegrasyonu

### 4.1 API sözleşmesi
Backend her yanıtı `{ success, data, error }` zarfıyla döndürür. İstemci bu zarfı tek noktada açar: başarılıysa `data`
döner, başarısızsa sunucunun Türkçe hata mesajıyla bir `ApiHatasi` fırlatılır. Böylece ekranlar yalnızca iş verisiyle
ilgilenir.

### 4.2 Kimlik doğrulama
Sistemde şifre yoktur. Akış: telefon numarası → SMS ile tek kullanımlık kod → doğrulama → erişim ve yenileme
token’ları. Giriş yanıtındaki rol, kullanıcıyı müşteri ya da usta akışına yönlendirir; yönetici hesapları mobilde
reddedilir ve sunucudaki oturum hemen kapatılır.

### 4.3 Token yönetimi
- **Yenileme token’ı** telefonun şifreli deposunda tutulur; **erişim token’ı** (ömrü 15 dakika) yalnızca bellekte durur.
- Bir istek `401` alırsa istemci bir kez oturumu yeniler ve isteği yeni token’la tekrarlar.
- Yenileme token’ı her kullanımda döndüğü (rotasyon) için, aynı anda birden çok istek `401` alırsa **tek bir yenileme
  çağrısı** yapılır; ikinci çağrı reddedilirdi. Bu davranış birim testleriyle doğrulanmıştır.
- Uygulama yeniden açıldığında kayıtlı yenileme token’ı varsa oturum sessizce geri yüklenir; sunucu reddederse token
  silinir, ağ hatasında korunur.

### 4.4 Entegre edilen uç noktalar
| Alan | Uçlar |
|---|---|
| Giriş | `POST /api/auth/otp/request`, `otp/verify`, `refresh`, `logout` |
| Katalog | `GET /api/categories`, `/api/services`, `/api/pricing`, `/api/subscription-plans`, `/api/marinas` |
| Tekne | `GET/POST/PUT/DELETE /api/boats`, motor saati, servis kayıtları, giderler |
| Talep | `POST/GET /api/requests`, `/calendar`, geri çekme, randevu değişikliği, teklif reddi |
| Usta | atama kabul/red, teklif, durum değiştirme (başlat/tamamla), iş günlüğü |
| Hesap | `GET/PUT /api/users/me`, `/api/notifications` |
| Dosya | `POST /api/assets/upload-url`, imzalı adrese `PUT`, `POST /api/assets/{id}/confirm` |
| Yapay zekâ | `POST /api/assistant/category-suggestions` |

### 4.5 Dosya yükleme
Backend dosya baytlarını almaz. İstemci fotoğrafı uzun kenarı en çok 1600 piksel olacak şekilde küçültür (EXIF de
temizlenir), imzalı adres ister, dosyayı doğrudan depolamaya yükler ve kaydı onaylatır. Aynı altyapı tekne fotoğrafı,
arıza fotoğrafı ve ustanın iş günlüğü/teklif fotoğrafları için kullanılır.

## 5. Gerçekleştirilen özellikler

**Tekne sahibi:** hizmet kataloğu (70 hizmet, 8 kategori; arama ve süzme), hizmet detayı, abonelik paketleri, tekne
ekleme/düzenleme/silme ve fotoğraf, tekne karnesi (motor saati, servis geçmişi, giderler), keşif talebi (tekne, marina,
gün, açıklama, fotoğraf), İşlerim ve iş detayı (fotoğraflı süreç), talebi geri çekme, teklif reddi, randevu değişikliği
isteme, takvim, marinalar (liste, harita, bana yakın), “sorunu tarif edin” (yapay zekâ kategori önerisi), profil ve
bildirim tercihleri, bildirim kutusu.

**Usta:** atanan işler ve takvim; iş detayında atama kabul/red, keşif sonrası fiyat teklifi (fotoğraflı), işi başlatma,
ilerleme notu ve fotoğraf ekleme, işi tamamlama (servis raporu: özet, parçalar, öneriler, motor saati).

## 6. Karşılaşılan sorunlar ve çözümler

| Sorun | Çözüm |
|---|---|
| Canlı API’de Türkçe karakterli aramalar sonuç vermiyor | Hizmetler bir kerede alınır, arama cihazda harf/aksan farkı gözetmeyen biçimde yapılır |
| Keşif bedeli sıfırlandı, kart ödemeleri kapandı | Bedel sıfırsa “Ücretsiz” gösterilir; talep ödemesiz açılır. Bedel dönerse mobil, kart akışı olmadığı için talebi engeller ve web’e yönlendirir |
| Expo Go’nun SDK 58’e güncellenmesiyle proje açılmaz oldu | Proje SDK 58’e yükseltildi |
| Düzenlemede tekne fotoğrafının silinme riski (PUT tüm alanları ister) | Mevcut fotoğraf kimliği korunarak gönderilir |
| Denemelerin canlı veritabanına gerçek kayıt yazması | Çevrimdışı önizleme modu, talep geri çekme ve silme eylemleri; test hesabı talebi |

## 7. Test ve doğrulama

### 7.1 Birim testleri
`jest` ile 37 birim testi yazılmıştır (`npm test`): Türkçe arama normalleştirme, tarih ve para biçimleme, mesafe
hesabı, durum etiketlerinin eksiksizliği ve API istemcisinin çekirdek davranışı (zarf açma, hata çevirme, token ekleme,
`401`’de yenileyip tekrar deneme, eşzamanlı yenilemelerin birleşmesi). Son çalıştırma: 37/37 geçti.

### 7.2 Uçtan uca senaryolar
`TEST_SENARYOLARI.md` içinde 22 senaryo tanımlıdır. Canlıda elle doğrulananlar: giriş, tekne ekleme (fotoğraflı),
fotoğraf yükleme, keşif talebi oluşturma, İşlerim, profil, bildirim ekranı. Usta akışı ve teklif sonrası adımlar için
test hesabı ve atanmış iş bekleniyor. [Senaryo sonuç tablosu ve tarihler doldurulacak]

### 7.3 Başarı kriterleri
| # | Kriter | Durum |
|---|---|---|
| 1 | Rol bazlı giriş: roller doğru ekrana yönlenir | 2 rol (müşteri, usta) uygulandı; test [sonuç] |
| 2 | Tekne karnesi: bilgi, motor saati, bakım, gider | Uygulandı; canlı doğrulama [sonuç] |
| 3 | Uçtan uca akış ≥ 20 senaryoda hatasız | 22 senaryo web’de otomatik koşturuldu, 22/22 başarılı (10.12.2026); telefonda tekrar [sonuç] |
| 4 | Usta saha kaydı 5 sn içinde müşteride görünür | Sağlandı: ekran 2,5 sn'de bir yenilenir, ölçümde 0,5 sn (en kötü durum yaklaşık 3 sn) |
| 5 | İki aşamalı ödeme test ortamında tamamlanır | Hizmet bedeli demo ödemesi (test kartları, 3D Secure) uçtan uca test edildi; keşif bedeli ödemesi yok |
| 6 | Kullanılabilirlik: 10 kullanıcının %80’i görevi tamamlar, SUS ≥ 70 | [Test yapılacak] |

### 7.4 Kullanılabilirlik testi (SUS)
Plan `TEST_SENARYOLARI.md` sonundadır. [Katılımcı sayısı, görev tamamlama oranı ve SUS puanı eklenecek]

## 8. Yöntem

Çalışma Scrum yaklaşımıyla iki haftalık sprintler halinde planlanmıştır; kod ortak bir GitHub deposunda
(`MicoUsta/mico-mobil-app`) özellik dalları ve pull request ile geliştirilir. Geliştirme sürecinde, üniversitenin de
desteklediği şekilde, yapay zekâ destekli bir kodlama asistanı kullanılmıştır. Asistan; iskelet, API entegrasyonu,
ekranlar, birim testleri ve belgelerin hazırlanmasında yardımcı olmuştur. Kapsam kararları, mimari tercihler,
backend ile sunum arasındaki farkların değerlendirilmesi, canlı sistemde deneme yapıp yapmama kararı ve çıktıların
telefonda doğrulanması geliştiriciye aittir. [Kullanılan araç ve kapsam, üniversitenin beyan biçimine göre netleştirilecek]

## 9. Sınırlılıklar ve gelecek çalışma
- Gerçek kart ödemesi: bir ödeme kuruluşu (iyzico, PayTR vb.) ile sözleşme ve entegrasyon gerekir; demo akış buna hazırdır.
- Google ile giriş ve e-posta bildirimi: kapsam dışı bırakıldı.
- Canlı mesajlaşma: kapsam dışı.
- Abonelik başvurusu ve ev hizmetleri (backend’de yeni genişliyor) mobil kapsamda değerlendirilmelidir.
- Arıza analizi: şu an yalnızca kategori önerisi var; görsel/sesli tanı gelecek çalışmadır.

## 10. Kaynakça (sunumdan)
- Rochet, J.-C., Tirole, J., “Platform Competition in Two-Sided Markets”, Journal of the European Economic Association,
  Vol. 1 No. 4, 2003.
- Sommerville, I., “Software Engineering”, 10th Edition, Pearson, 2016.
- Brooke, J., “SUS: A Quick and Dirty Usability Scale”, Usability Evaluation in Industry, Taylor & Francis, 1996.
- Expo Documentation, https://docs.expo.dev
- React Native Documentation, https://reactnative.dev/docs/getting-started
