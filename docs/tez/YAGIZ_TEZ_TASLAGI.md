# Miço Usta Mobil Uygulaması — Tez Taslağı (Yağız Sarıca bölümleri)

> Not: Bu taslak, Aralık 2026 birleştirmesinden ÖNCE yazılan (Yağız Sarıca'nın) sürüme göredir. Birleştirilmiş uygulama
> (Taylan Polat Bulut'un abonelik, yönetici mobili, puanlama, PDF rapor ve test kapsamıyla birlikte) için sayılar ve özellik
> tabloları gözden geçirilmeli; bkz. [../../DEGISIKLIKLER.md](../../DEGISIKLIKLER.md).

> Taslaktır. `[…]` ile işaretli yerler henüz ölçülmemiş ya da ekipten alınacak bilgilerdir; doldurulmadan sonuç gibi
> yazılmamalıdır. Üniversitenin tez şablonuna aktarılırken başlık numaraları ve biçim uyarlanır.

## 1. Giriş

### 1.1 Problem ve amaç
Tekne bakımında doğru uzmanı bulmak, hizmet kapsamını anlamak ve sürecin ilerlemesini izlemek tekne sahibi için zordur.
Bu proje, micousta.com’da sunulan tekne bakım ve teknik servis hizmetini mobil uygulamaya taşıyarak tekne sahibi, usta
ve operasyon ekibini tek bir akışta buluşturmayı amaçlar.

### 1.2 Kapsam
Sistem, React Native (Expo) mobil istemci ile Node.js/Express/PostgreSQL backend’inden oluşur. Mobilde iki rol
desteklenir: **tekne sahibi (Customer)** ve **usta (Technician)**. Yönetici (Admin) işlemleri (usta atama, randevu
kararı) basit bir web panelinden yapılır.

> Not: Proje başlangıçta ayrı bir ekibin .NET API’sine bağlanacak şekilde planlanmıştı; ekip bu bağımlılıktan ayrılıp
> Node.js tabanlı kendi backend’ini geliştirdi (ön sunumdaki “Node.js REST API” hedefine uygun). OPS ve CRM rolleri kapsam dışıdır.

## 2. Gereksinimler ve kapsam kararları

| Gereksinim | Durum | Not |
|---|---|---|
| Rol bazlı giriş ve yetkilendirme | Tamamlandı | Telefon + SMS kodu ve Google ile giriş; müşteri ve usta ayrı akış |
| Tekne karnesi (tekne, motor saati, bakım, gider) | Tamamlandı | Servis kayıtları ve giderler elle de eklenebilir |
| Hizmet talebi ve paket yönetimi | Kısmen | Talep tamam; abonelik başvurusu web’de |
| Keşif → teklif → onay → hizmet → rapor akışı | Tamamlandı | Teklif onayı ödemesiz ya da iyzico kart ödemesiyle (test ortamı) yapılır; canlı doğrulama [sonuç] |
| Usta görevleri, servis formu, fotoğraflı rapor | Tamamlandı | Canlıda usta senaryosu denenecek [sonuç] |
| Bildirim altyapısı | Kısmen | Bildirim kutusu ve tercihler var; cihaz push’u için backend ucu yok |
| İki aşamalı ödeme (keşif ve hizmet bedeli) | Kısmen | Keşif ücretsizdir; hizmet bedeli (teklif) iyzico Checkout Form ile test ortamında ödenir. Canlı iyzico hesabı kapsam dışı |
| Yapay zekâ destekli tanı asistanı | Kısmen | Backend’in kategori öneri ucu kullanıldı; arıza analizi değil |

Canlı mesajlaşma ve push bildirim backend’de karşılığı olmadığı için kapsam dışı bırakılmıştır.

## 3. Sistem mimarisi

### 3.1 Genel yapı
Sistem üç katmanlıdır: mobil istemci (React Native, Expo, TypeScript), API (Node.js, Express 5) ve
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
| expo-auth-session, expo-crypto, expo-dev-client | Google ile giriş; Google’ın yerel istemci kimliği Expo Go’da kullanılamadığından geliştirme derlemesi (EAS) gerekir |
| expo-web-browser | iyzico ödeme sayfasının uygulama içi tarayıcıda açılması ve uygulamaya dönüş |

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
| Giriş | `POST /api/auth/otp/request`, `otp/verify`, `google`, `refresh`, `logout` |
| Ödeme | `POST /api/requests/{id}/quote/accept` (ödemesiz), `POST /api/requests/{id}/payment` (iyzico ödeme sayfası başlatır), `/api/payments/iyzico/callback` (geri çağrı) |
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

### 4.6 Google ile giriş
Telefon doğrulamasına ek olarak kullanıcı Google hesabıyla da giriş yapabilir. Mobil istemci Google’dan bir **kimlik
jetonu (ID token)** alır ve `POST /api/auth/google` ucuna gönderir. Backend jetonu `google-auth-library` ile Google’ın
açık anahtarlarına karşı doğrular; jetonun hedef kitlesi (`aud`), `GOOGLE_CLIENT_IDS` içindeki web ve Android istemci
kimliklerinden biri olmalıdır. Hesap eşleştirme sırası: önce Google kullanıcı kimliği (`google_sub`), sonra aynı e-posta,
hiçbiri yoksa yeni bir **müşteri** hesabı açılır. Google hesabında telefon numarası olmadığından `users.phone`
alanı boş olabilir; usta ve yönetici rolleri yalnızca yönetici tarafından atanır, Google ile girişle yükseltilemez.
Geçersiz/eksik jeton ve doğrulanmamış e-posta reddi, yeni hesap açma, tekrar girişte aynı hesabı verme ve e-postayla mevcut hesaba bağlanma backend testlerinde doğrulanmıştır (sahte doğrulayıcıyla; gerçek Google jetonuyla deneme [sonuç]).

Google’ın yerel (Android) istemci kimliği paket adına ve imza sertifikasının SHA-1 parmak iziyle sınırlıdır; bu yüzden
özellik Expo Go’da değil, EAS ile derlenen geliştirme derlemesinde çalışır (paket adı `com.micousta.mobil`). Uygulama
test aşamasındadır; yalnızca Google Cloud’da test kullanıcısı olarak eklenen hesaplar giriş yapabilir.

### 4.7 Kart ödemesi (iyzico)
Teklif onaylanırken ödeme tutarı kart ile alınabilir. Tasarımda **kart bilgisi hiçbir zaman uygulamadan ya da
backend’den geçmez**: backend iyzico **Checkout Form** ile bir ödeme sayfası başlatır, mobil istemci bu sayfayı uygulama
içi tarayıcıda açar, kart bilgisini kullanıcı doğrudan iyzico’ya girer (3D Secure dahil). Akış:

1. Müşteri “Öde ve onayla” der; backend, teklif tutarıyla iyzico’da bir ödeme formu başlatır, dönen jetonu ve
   `conversationId` değerini kaydeder.
2. Mobil, iyzico ödeme sayfasını açar; ödeme sonrası iyzico backend’in geri çağrı adresine tarayıcı yönlendirmesi yapar.
3. Backend geri çağrıdaki verilere **güvenmez**: kayıtlı jetonla iyzico’dan sonucu kendisi sorgular; ödeme durumu,
   tutar ve `conversationId` eşleşmezse teklif onaylanmaz. Başarılıysa teklif kabul edilir ve talep ilerler.
4. Kullanıcı `micousta://` bağlantısıyla uygulamaya döner (dönüş adresi yalnızca izinli şemalara açıktır).

İstekler iyzico’nun IYZWSv2 imzasıyla yapılır (HMAC-SHA256: gizli anahtar, rastgele anahtar, uç yolu ve gövde).
Ödeme kaydı `payments` tablosunda tutulur. Geliştirme iyzico **sandbox** anahtarlarıyla yapılmıştır; canlı hesap için
şirket/vergi belgeleri gerekir ve kapsam dışıdır. Backend’de gerçek sandbox ödemesi (test kartı) uçtan uca doğrulanmıştır;
mobil ekranın telefonda baştan sona denemesi [sonuç].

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
| Keşif bedeli sıfırlandı, kart ödemeleri kapandı | Bedel sıfırsa “Ücretsiz” gösterilir; talep ödemesiz açılır. Teklif onayı için kendi backend’imizde iyzico ile kart ödemesi geliştirildi (bölüm 4.7) |
| iyzico geri çağrısı tarayıcı yönlendirmesidir, sahte olabilir | Backend geri çağrıdaki veriye güvenmez; sonucu kayıtlı jetonla iyzico’dan sorgular, tutar ve `conversationId` doğrular |
| Kart bilgisinin sunucudan geçmesi güvenlik/PCI yükü getirir | Checkout Form kullanıldı; kart bilgisi yalnızca iyzico sayfasına girilir |
| iyzico sandbox “e-posta biçimi hatalı” hatası verdi | Alıcı e-postası boşsa geçerli biçimli yer tutucu kullanılır |
| Google yerel istemcisi Expo Go’da çalışmaz | EAS ile geliştirme derlemesi (`expo-dev-client`); SHA-1 parmak izi APK’dan `apksigner` ile alınıp Google Cloud’a kaydedildi |
| Ekibin veritabanı şeması ile bizim şema farklı (Admin rol kısıtı, abonelik planı sütunları) | Şema idempotent yazıldı (`IF NOT EXISTS`); Merve’nin `pg_dump` çıktısı üzerine uygulanıp 21 backend testi geçirildi |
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
| 3 | Uçtan uca akış ≥ 20 senaryoda hatasız | Backend’de 21 otomatik senaryo geçti (iyzico ve Google sahte/sandbox ile dahil); mobil elle doğrulama [sonuç] |
| 4 | Usta saha kaydı 5 sn içinde müşteride görünür | [Ölçülecek] |
| 5 | İki aşamalı ödeme test ortamında tamamlanır | Hizmet bedeli iyzico sandbox’ında tamamlandı (backend, gerçek sandbox çağrısıyla); keşif aşaması ücretsiz olduğundan tek aşamalı. Telefonda doğrulama [sonuç] |
| 6 | Kullanılabilirlik: 10 kullanıcının %80’i görevi tamamlar, SUS ≥ 70 | [Test yapılacak] |

### 7.4 Kullanılabilirlik testi (SUS)
Plan `TEST_SENARYOLARI.md` sonundadır. [Katılımcı sayısı, görev tamamlama oranı ve SUS puanı eklenecek]

## 8. Yöntem

Çalışma Scrum yaklaşımıyla iki haftalık sprintler halinde planlanmıştır; kod ortak bir GitHub deposunda
(`ygzsrc01/mico-usta-mobil`) özellik dalları ve pull request ile geliştirilir. Geliştirme sürecinde, üniversitenin de
desteklediği şekilde, yapay zekâ destekli bir kodlama asistanı kullanılmıştır. Asistan; iskelet, API entegrasyonu,
ekranlar, birim testleri ve belgelerin hazırlanmasında yardımcı olmuştur. Kapsam kararları, mimari tercihler,
backend ile sunum arasındaki farkların değerlendirilmesi, canlı sistemde deneme yapıp yapmama kararı ve çıktıların
telefonda doğrulanması geliştiriciye aittir. [Kullanılan araç ve kapsam, üniversitenin beyan biçimine göre netleştirilecek]

## 9. Sınırlılıklar ve gelecek çalışma
- Kart ödemesi yalnızca iyzico sandbox’ında denenmiştir; canlıya geçiş için iyzico üye iş yeri hesabı, canlı anahtarlar
  ve genel (HTTPS) bir sunucu adresi gerekir. Kimlik doğrulama için gerçek TCKN beyanı da canlıda zorunludur.
- Google ile giriş test modundadır (yalnızca eklenen test kullanıcıları). Yayına almak için OAuth onay ekranı doğrulaması
  gerekir. iOS için ayrıca Apple Developer hesabı ve iOS istemci kimliği gerekir; şu an doğrulanan platform Android’dir.
- SMS kodları geliştirmede yanıtta döner; canlıda bir SMS sağlayıcısı (Twilio) hesabı gerekir.
- Yüklenen dosyalar sunucu diskinde tutulur; canlıda bulut depolamaya taşınmalıdır.
- Push bildirim ve canlı mesajlaşma: backend’de uç noktalar tanımlanmalıdır.
- Abonelik başvurusu ve ev hizmetleri (backend’de yeni genişliyor) mobil kapsamda değerlendirilmelidir.
- Arıza analizi: şu an yalnızca kategori önerisi var; görsel/sesli tanı gelecek çalışmadır.

## 10. Kaynakça (sunumdan)
- Rochet, J.-C., Tirole, J., “Platform Competition in Two-Sided Markets”, Journal of the European Economic Association,
  Vol. 1 No. 4, 2003.
- Sommerville, I., “Software Engineering”, 10th Edition, Pearson, 2016.
- Brooke, J., “SUS: A Quick and Dirty Usability Scale”, Usability Evaluation in Industry, Taylor & Francis, 1996.
- Expo Documentation, https://docs.expo.dev
- React Native Documentation, https://reactnative.dev/docs/getting-started
