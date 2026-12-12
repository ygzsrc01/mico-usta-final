# Miço Usta Mobil Uygulaması — Tez Taslağı (Yağız Sarıca bölümleri)

> Not (12.12.2026): Taslak, birleştirilmiş son sürüme (`ygzsrc01/mico-usta-final`: Yağız'ın ve Taylan'ın çalışmaları tek depoda)
> göre güncellenmiştir. Sayılar bu sürümde ölçülmüştür; neyin kimden geldiği için bkz. [../../DEGISIKLIKLER.md](../../DEGISIKLIKLER.md).

> Taslaktır. `[…]` ile işaretli yerler henüz ölçülmemiş ya da ekipten alınacak bilgilerdir; doldurulmadan sonuç gibi
> yazılmamalıdır. Üniversitenin tez şablonuna aktarılırken başlık numaraları ve biçim uyarlanır.

## 1. Giriş

### 1.1 Problem ve amaç
Tekne bakımında doğru uzmanı bulmak, hizmet kapsamını anlamak ve sürecin ilerlemesini izlemek tekne sahibi için zordur.
Bu proje, micousta.com’da sunulan tekne bakım ve teknik servis hizmetini mobil uygulamaya taşıyarak tekne sahibi, usta
ve operasyon ekibini tek bir akışta buluşturmayı amaçlar.

### 1.2 Kapsam
Sistem, React Native (Expo) mobil istemci ile Node.js/Express/PostgreSQL backend’inden oluşur. Mobilde üç rol
desteklenir: **tekne sahibi (Customer)**, **usta (Technician)** ve **yönetici (Admin, operasyon)**. Yönetici işlemleri
(usta atama ve onayı, hizmet/paket/usta yönetimi, raporlar) hem mobil ekranlardan hem web panelinden yapılabilir.

> Not: Proje başlangıçta ayrı bir ekibin .NET API’sine bağlanacak şekilde planlanmıştı; ekip bu bağımlılıktan ayrılıp
> Node.js tabanlı kendi backend’ini geliştirdi (ön sunumdaki “Node.js REST API” hedefine uygun). OPS ve CRM rolleri kapsam dışıdır.

## 2. Gereksinimler ve kapsam kararları

| Gereksinim | Durum | Not |
|---|---|---|
| Rol bazlı kayıt, giriş ve yetkilendirme | Tamamlandı | Rol seçimi (tekne sahibi / usta / yönetici); SMS doğrulamalı kayıt, telefon + şifre ile giriş, 5 yanlışta 2 dk kilit, "şifremi unuttum"; Google ile giriş (Android derlemesi) |
| Usta başvurusu ve onayı | Tamamlandı | Usta adayı deneyim, uzmanlık alanları ve CV girer; yönetici onaylar/reddeder; onaysız usta iş almaz |
| Uzmanlığa göre usta yönlendirme | Tamamlandı | Yönetici atamada uzman ustalar öne çıkar; otomatik atama önce kategoride uzman ustayı seçer |
| Yönetici mobil ekranları | Tamamlandı | Panel, servis emirleri, müşteriler, hizmet/paket/usta yönetimi, raporlar; telefonda kısmen, web'de tam denendi |
| Tekne karnesi (tekne, motor saati, bakım, gider) | Tamamlandı | Servis kayıtları ve giderler elle de eklenebilir |
| Hizmet talebi ve paket yönetimi | Kısmen | Talep tamam; abonelik başvurusu web’de |
| Keşif → teklif → onay → hizmet → rapor akışı | Tamamlandı | Teklif onayı ödemesiz ya da iyzico kart ödemesiyle (test ortamı) yapılır; canlı doğrulama [sonuç] |
| Usta görevleri, servis formu, fotoğraflı rapor | Tamamlandı | Canlıda usta senaryosu denenecek [sonuç] |
| Bildirim altyapısı | Tamamlandı | Bildirim kutusu, tercihler ve cihaz push'u (Expo); Expo Go sınırı nedeniyle push telefonda denenmedi |
| İki aşamalı ödeme (keşif ve hizmet bedeli) | Kısmen | Keşif ücretsizdir; hizmet bedeli (teklif) iyzico Checkout Form ile test ortamında ödenir. Canlı iyzico hesabı kapsam dışı |
| Yapay zekâ destekli tanı asistanı | Kısmen | Backend’in kategori öneri ucu kullanıldı; arıza analizi değil |

Canlı mesajlaşma kapsam dışıdır.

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
| expo-document-picker | Usta başvurusunda özgeçmiş (PDF/JPG/PNG) seçimi |
| expo-web-browser | iyzico ödeme sayfasının uygulama içi tarayıcıda açılması ve uygulamaya dönüş |

## 4. Backend entegrasyonu

### 4.1 API sözleşmesi
Backend her yanıtı `{ success, data, error }` zarfıyla döndürür. İstemci bu zarfı tek noktada açar: başarılıysa `data`
döner, başarısızsa sunucunun Türkçe hata mesajıyla bir `ApiHatasi` fırlatılır. Böylece ekranlar yalnızca iş verisiyle
ilgilenir.

### 4.2 Kimlik doğrulama
Hesap **telefon numarası + şifre** ile kullanılır. Giriş ekranı önce rolü sorar (tekne sahibi, usta, yönetici); sunucu seçilen rolü
hesapla doğrular. **Kayıt:** ad soyad, telefon, e-posta (isteğe bağlı) ve şifre tek formda girilir; form
`pending_registrations` tablosuna yazılır ve numaraya SMS kodu gönderilir. Kod doğrulanınca hesap açılır ve oturum başlar,
böylece bir numara yalnız sahibi tarafından kaydedilebilir. **Giriş:** telefon + şifre; şifre bcrypt özetiyle saklanır,
5 yanlış denemede hesap 2 dakika kilitlenir ve kalan süre ekranda gösterilir. **Şifremi unuttum:** SMS koduyla yeni şifre
belirlenir (şifresi olmayan eski hesaplar da böyle şifre alır); profilden şifre değiştirilebilir. Şifre en az 8 karakter,
bir harf ve bir rakam içermelidir. Giriş sonrası erişim/yenileme token'ları (JWT) verilir ve rol, kullanıcıyı ilgili akışa yönlendirir.
Yalnız kodla giriş ucu (`/api/auth/otp/verify`) varsayılan olarak kapalıdır (yalnız otomatik testler için bir ortam ayarıyla açılır).
**Usta kaydı:** "Usta" olarak kayıt olan hesap *onay bekliyor* durumunda açılır; usta başvuru formunu (deneyim yılı,
uzmanlık alanları = hizmet kategorileri, özgeçmiş) doldurur, yönetici onaylayınca iş atanabilir. Formu hiç göndermeyen
adaylar 7 gün sonra otomatik silinir.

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
| Kayıt / giriş | `POST /api/auth/register`, `register/verify`, `login`, `password/reset`, `otp/request`, `google`, `refresh`, `logout`; `POST /api/users/me/password` |
| Usta başvurusu | `GET/POST /api/users/me/technician-application`, `POST /api/admin/technicians/{id}/approval` |
| Yönetim | `/api/admin/...`: gösterge paneli, servis emirleri, müşteriler, hizmet/paket/usta yönetimi, raporlar |
| Ödeme | `POST /api/requests/{id}/payment/iyzico` (iyzico ödeme sayfası başlatır), `/api/payments/iyzico/callback` (geri çağrı); ödeme modu `ODEME_MODU` ile (iyzico / demo / kapalı) |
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

**Tekne sahibi:** hizmet kataloğu (70 hizmet, 10 kategori; arama ve süzme), hizmet detayı, abonelik paketleri, tekne
ekleme/düzenleme/silme ve fotoğraf, tekne karnesi (motor saati, servis geçmişi, giderler), keşif talebi (tekne, marina,
gün, açıklama, fotoğraf), İşlerim ve iş detayı (fotoğraflı süreç), talebi geri çekme, teklif reddi, randevu değişikliği
isteme, takvim, marinalar (liste, harita, bana yakın), “sorunu tarif edin” (yapay zekâ kategori önerisi), profil ve
bildirim tercihleri, bildirim kutusu.

**Yönetici:** gösterge paneli (tekne, müşteri, usta, tahsilat, servis durumu), servis emirleri (süzme, yeni emir, usta ata/değiştir;
uzman ustalar öne çıkar), müşteri ve tekne listesi, hizmet/paket/usta yönetimi (ekle, düzenle, pasife al), usta başvurularını
onaylama/reddetme, otomatik raporlar (aylık operasyon, bakım önceliği, müşteri segmenti, gelir tahmini).

**Usta:** kayıt ve başvuru, onaydan sonra atanan işler ve takvim; iş detayında atama kabul/red, keşif sonrası fiyat teklifi (fotoğraflı), işi başlatma,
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
| Denemelerin canlı veritabanına gerçek kayıt yazması | Talep geri çekme ve silme eylemleri; ayrı geliştirme veritabanı ve demo veri betikleri |
| İki ayrı depo (Yağız / Taylan) aynı özelliği farklı yazmıştı | Taylan'ın sürümü taban alınıp eksikler eklenerek tek depoda birleştirildi; her iki tarafın testleri korundu |
| Telefon numarası serbest biçimdeydi | Yalnız 05XXXXXXXXX (11 hane) kabul edilir; sunucuda +90 biçimine çevrilir |
| Usta olmak isteyen herkes hesap açabilirdi (yetkisiz iş riski) | Usta hesabı onay bekler; onaysız usta atama listesinde ve otomatik atamada yer almaz |
| Yalnız kodla giriş şifreyi atlayarak hesap açtırabiliyordu | Uç varsayılan kapatıldı (410); yalnız otomatik testlerde açılır |
| Yönetici "usta ekle/düzenle" başvuru alanları eklenince 500 verdi (SQL GROUP BY) | Uçtan uca test yakaladı; sorgu düzeltildi |
| Onay bekleyen usta uygulamada sonsuz gezinme döngüsüne girdi | Açılış yönlendirmesi başvuru ekranını tanıyacak şekilde düzeltildi |
| Teklif reddedilince açık kalan ödeme kaydı, sonradan ödenirse onaysız kalabilirdi | Red anında bekleyen ödeme kapatılır; geç ödeme geri çağrıda iade notuyla işaretlenir |

## 7. Test ve doğrulama

### 7.1 Otomatik testler (12.12.2026)
| Test | Kapsam | Sonuç |
|---|---|---|
| Mobil birim testleri (`jest`, `npm test`) | Türkçe arama, tarih/para biçimi, mesafe, durum etiketleri, telefon kuralı, API istemcisi (zarf açma, hata çevirme, 401'de yenileme, eşzamanlı yenilemenin birleşmesi) | 43/43 geçti |
| Backend uçtan uca (`npm run test:akis`, demo modu, temiz veritabanı) | Giriş, tekne, talep, atama, teklif, onay, iş, rapor, değerlendirme, abonelik, yönetim, raporlar | 151/151 geçti |
| Backend kayıt/ödeme (`npm run test:odeme`) | Telefon kuralı, rol seçimli giriş, şifreli kayıt ve giriş, 5 yanlışta kilit, şifre sıfırlama/değiştirme, usta başvurusu ve onayı (CV yükleme dahil), Google (sahte jeton), iyzico sandbox (sayfa açılışı, ödenmemiş geri çağrı, açık yönlendirme koruması) | 90/90 geçti |

Sayılar tek kayıt altında: toplam 284 otomatik kontrol. TypeScript derlemesi (mobil ve backend) hatasızdır.

### 7.2 Telefonda elle uçtan uca senaryo
iPhone 15 Pro üzerinde Expo Go ile, kendi backend'ine bağlı olarak şu akış baştan sona denenmiştir (12.12.2026): tekne sahibi olarak
talep açma → yönetici/usta ataması ve kabulü → usta teklifi → teklif onayı ve **iyzico sandbox kart ödemesi (3D Secure dahil)** →
ustanın işi başlatması ve yapılan iş maddeleri → tamamlama raporu (motor saati, parçalar) → tekne karnesinde servis kaydı ve gider →
tekne sahibinin 5 yıldız değerlendirmesi ve ustaya bildirim. Ödeme veritabanında `Succeeded` (iyzico ödeme kimliğiyle)
doğrulanmıştır. Ayrıca telefon 11 hane kuralı, giriş sonrası geri kaydırmayla giriş ekranına dönülememesi ve usta başvuru
akışı denenmiştir. Yönetici ekranları web'de (Expo web) gerçek verilerle gezilmiş, telefonda kısmen denenmiştir.
Denenmeyenler: Android, gerçek Google hesabıyla giriş, push bildirimi, PDF rapor, SMS (sağlayıcı yok).
[Senaryo tarihleri ve ayrıntılı sonuç tablosu ekip testinden sonra eklenecek]

### 7.3 Başarı kriterleri
| # | Kriter | Durum |
|---|---|---|
| 1 | Rol bazlı giriş: roller doğru ekrana yönlenir | 3 rol (müşteri, usta, yönetici) uygulandı; rol uyuşmazlığı reddedilir (otomatik test) ve telefonda denendi |
| 2 | Tekne karnesi: bilgi, motor saati, bakım, gider | Uygulandı; telefonda iş sonrası servis kaydı ve giderin karneye düştüğü doğrulandı |
| 3 | Uçtan uca akış ≥ 20 senaryoda hatasız | Backend'de 151 + 90 otomatik kontrol geçti; telefonda talepten değerlendirmeye tam akış elle denendi |
| 4 | Usta saha kaydı 5 sn içinde müşteride görünür | [Ölçülecek] |
| 5 | İki aşamalı ödeme test ortamında tamamlanır | Hizmet bedeli iyzico sandbox'ında telefonda tamamlandı (3D Secure dahil); keşif aşaması ücretsiz olduğundan tek aşamalı ödeme |
| 6 | Kullanılabilirlik: 10 kullanıcının %80’i görevi tamamlar, SUS ≥ 70 | [Test yapılacak] |

### 7.4 Kullanılabilirlik testi (SUS)
Plan `TEST_SENARYOLARI.md` sonundadır. [Katılımcı sayısı, görev tamamlama oranı ve SUS puanı eklenecek]

## 8. Yöntem

Çalışma Scrum yaklaşımıyla iki haftalık sprintler halinde planlanmıştır; kod ortak bir GitHub deposunda
(`ygzsrc01/mico-usta-final`: mobil, backend ve belgeler tek depoda) özellik dalları ve pull request ile geliştirilir. Geliştirme sürecinde, üniversitenin de
desteklediği şekilde, yapay zekâ destekli bir kodlama asistanı kullanılmıştır. Asistan; iskelet, API entegrasyonu,
ekranlar, birim testleri ve belgelerin hazırlanmasında yardımcı olmuştur. Kapsam kararları, mimari tercihler,
backend ile sunum arasındaki farkların değerlendirilmesi, canlı sistemde deneme yapıp yapmama kararı ve çıktıların
telefonda doğrulanması geliştiriciye aittir. [Kullanılan araç ve kapsam, üniversitenin beyan biçimine göre netleştirilecek]

## 9. Sınırlılıklar ve gelecek çalışma
- Kart ödemesi yalnızca iyzico sandbox’ında denenmiştir; canlıya geçiş için iyzico üye iş yeri hesabı, canlı anahtarlar
  ve genel (HTTPS) bir sunucu adresi gerekir. Kimlik doğrulama için gerçek TCKN beyanı da canlıda zorunludur.
- Google ile giriş test modundadır (yalnızca eklenen test kullanıcıları). Yayına almak için OAuth onay ekranı doğrulaması
  gerekir. iOS için ayrıca Apple Developer hesabı ve iOS istemci kimliği gerekir; şu an doğrulanan platform Android’dir.
- SMS kodları geliştirmede yanıtta döner; canlıda bir SMS sağlayıcısı (ör. Netgsm, İleti Merkezi) gerekir. Kayıt ve şifre sıfırlama buna bağlıdır.
- Usta özgeçmişi (CV) dosyaları tahmin edilemez adreste durur ama oturumsuz açılabilir; canlıda yetkili indirme gerekir.
- Demo ustalar ve test şifresi (`npm run demo:ustalar`) yalnız geliştirme/sunum içindir.
- Yüklenen dosyalar sunucu diskinde tutulur; canlıda bulut depolamaya taşınmalıdır.
- Canlı mesajlaşma yoktur; push bildirimi cihazda (geliştirme derlemesiyle) denenmelidir.
- Usta ataması otomatik modda yalnız uzmanlık ve açık iş sayısına bakar; konum/uzaklık ve müsaitlik takvimi katılmamıştır.
- Arıza analizi: şu an yalnızca kategori önerisi var; görsel/sesli tanı gelecek çalışmadır.

## 10. Kaynakça (sunumdan)
- Rochet, J.-C., Tirole, J., “Platform Competition in Two-Sided Markets”, Journal of the European Economic Association,
  Vol. 1 No. 4, 2003.
- Sommerville, I., “Software Engineering”, 10th Edition, Pearson, 2016.
- Brooke, J., “SUS: A Quick and Dirty Usability Scale”, Usability Evaluation in Industry, Taylor & Francis, 1996.
- Expo Documentation, https://docs.expo.dev
- React Native Documentation, https://reactnative.dev/docs/getting-started
