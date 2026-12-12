# Miço Usta Mobil Uygulaması — Makale (güncel metin, 12.12.2026)

> Bu dosya, `mico_usta_makale.pdf` taslağının güncel sisteme göre düzeltilmiş metnidir; dergi şablonuna (iki sütun) yapıştırılarak
> kullanılır. Değişen yerler: roller (üç rol), kimlik doğrulama (telefon + şifre), usta başvurusu/onayı, uzmanlığa göre yönlendirme,
> katalog sayıları, test sayıları ve Çizelge 1/Şekil 2 düzeltmeleri. Şekil 1 ve Şekil 2 görselleri taslaktaki gibi kalır (aşağıdaki notlara bakın).

**Yazarlar:** Fatma Merve Şengün (211141012), Yağız Sarıca (231041052), Taylan Polat Bulut (231041062)
**Danışman:** Dr. Öğr. Üyesi Burcu Bektaş Güneş
**Not:** Başlık bandındaki "Accepted: 14.12.2026" tarihi bugünden (12.12.2026) ileridir; gerçek kabul tarihiyle değiştirilmelidir.

## Özet

Bu çalışmada, tekne sahiplerinin bakım, onarım, temizlik ve teknik servis ihtiyaçlarını mobil ortam üzerinden yönetebilmelerini
sağlayan Miço Usta Mobil Uygulaması geliştirilmiştir. Projenin temel amacı, tekne sahipleri ile teknik servis sağlayıcıları
arasındaki hizmet süreçlerini dijital ortama taşıyarak daha erişilebilir, takip edilebilir ve düzenli bir kullanım sunmaktır.
Uygulama, React Native ve Expo ile geliştirilmiş; veri yönetimi ve iş süreçleri için Node.js, Express ve TypeScript tabanlı bir
backend ile PostgreSQL veritabanı oluşturulmuştur. Sistem; tekne sahibi, usta ve yönetici (operasyon) rollerine yönelik işlevler
içermektedir. Kullanıcılar telefon numarası ve şifreyle (SMS doğrulamalı kayıt) oturum açar; tekne bilgilerini kaydedebilir,
hizmet kategorilerini inceleyebilir, talep oluşturabilir ve talebin durumunu izleyebilir. Usta adayları deneyim, uzmanlık alanı
ve özgeçmiş bilgisiyle başvurur; yönetici başvuruyu onaylar ve işleri ustaların uzmanlık alanına göre atar. Usta tarafında iş
kabulü, teklif oluşturma, işin başlatılması ve tamamlanması; müşteri tarafında teklif onayı ve kartlı ödeme (iyzico, test ortamı)
desteklenmiştir. Randevu yönetimi, bildirimler, tekne servis geçmişi, masraf ve motor saati kayıtları sisteme dahildir.
Backend'de 151 uçtan uca ve 90 kayıt/ödeme kontrolü ile mobilde 43 birim testi başarıyla tamamlanmış; ayrıca talepten
değerlendirmeye kadar tam akış gerçek bir telefonda elle doğrulanmıştır. Sonuçlar, tekne bakım ve teknik servis süreçlerinin mobil
uygulama aracılığıyla bütünleşik biçimde yönetilebileceğini göstermektedir.

**Anahtar Kelimeler:** Mobil uygulama, tekne bakımı, React Native, backend, PostgreSQL, dijital hizmet yönetimi

## 1. Giriş

(Taslaktaki giriş metni değişmeden kalır. Yalnız son paragrafta "müşteri, usta ve operasyon süreçlerini kapsayan işlevler"
cümlesine şu eklenir: "…ve usta başvuru, onay ve uzmanlığa göre iş yönlendirme süreçleri".)

## 2. Materyal ve Yöntem

### 2.1. Kullanılan teknolojiler
Mobil uygulama geliştirmede React Native, Expo ve TypeScript kullanılmıştır. Backend tarafında Node.js, Express 5 ve TypeScript;
verilerin kalıcı saklanması için PostgreSQL tercih edilmiştir. Kullanıcı oturumları **telefon numarası ve şifreye dayalı**
kimlik doğrulama ve JSON Web Token (JWT) ile yönetilir: kayıt sırasında numara tek kullanımlık SMS koduyla (OTP) doğrulanır,
şifre bcrypt özetiyle saklanır, 5 hatalı denemede hesap 2 dakika kilitlenir [4]. Kayıtlı Google hesabıyla giriş de desteklenir.

### 2.2. Sistem mimarisi ve veritabanı
(Taslaktaki metin korunur.) Veritabanı tasarımında kullanıcılar, tekneler, hizmet talepleri, kategoriler, marinalar, bildirimler,
servis kayıtları, **usta uzmanlık alanları ve başvuru kayıtları** temel veri gruplarıdır.

### 2.3. Mobil uygulama işlevleri
Uygulama tekne sahibi, usta ve yönetici senaryolarına göre yapılandırılmıştır. Giriş ekranında önce rol seçilir; kayıt ve
giriş buna göre yönlenir. Tekne sahibi tarafında hesap doğrulama, tekne ekleme ve düzenleme, hizmet kategorilerini görüntüleme,
talep oluşturma ve takip işlevleri vardır. Katalogda **10 kategoride 70 hizmet** ve Marmara ile Ege bölgelerinde **20 marina**
bilgisi yer almaktadır.

Usta olmak isteyen kullanıcı kayıt olduktan sonra deneyim yılını, uzman olduğu hizmet kategorilerini ve özgeçmişini girerek
başvurur; yönetici başvuruyu onaylar ya da gerekçeyle reddeder. Onaylı usta kendisine atanan işi kabul eder veya reddeder, teklif
oluşturur, işi başlatır ve tamamlama raporu hazırlar. Yönetici atama sırasında talebin hizmet alanında uzman ustaları öne çıkarır;
otomatik atama modu da önce uzman, en az açık işi olan ustayı seçer. Müşteri sunulan teklifi onaylayabilir veya reddedebilir.
İşlem sırasında eklenen fotoğraf ve açıklamalar hizmet kaydıyla ilişkilendirilir.

### 2.4. Randevu, bildirim ve ödeme süreçleri
(Taslaktaki randevu ve bildirim metni korunur.) Kartlı ödeme, **teklif onayı sırasında** iyzico Checkout Form ile alınır: kart bilgisi
sunucudan geçmez, ödeme sonucu backend tarafından iyzico'dan sorgulanarak doğrulanır; geliştirme iyzico sandbox ortamında
yapılmıştır. Yönetici paneli (mobil ve web) usta atama ve onayı, randevu kararı, servis emirleri, hizmet/paket/usta yönetimi ve
otomatik raporları (aylık operasyon, bakım önceliği, müşteri segmenti, gelir tahmini) içerir.

### 2.5. Test yöntemi
Backend'de **151 uçtan uca kontrol** (giriş, tekne, talep, atama, teklif, onay, iş, rapor, değerlendirme, abonelik, yönetim) ve
**90 kayıt/ödeme kontrolü** (telefon kuralı, rol seçimli giriş, şifreli kayıt ve kilit, usta başvurusu ve onayı, Google, iyzico
sandbox) otomatik olarak çalıştırılmış ve tamamı geçmiştir. Mobil uygulamada **43 birim testi** (arama, tarih/para biçimi, telefon
kuralı, API istemcisi ve oturum yenileme) başarıyla tamamlanmıştır. Bunlara ek olarak talepten teklife, iyzico ödemesinden iş
raporuna, tekne karnesinden değerlendirmeye kadar tüm akış gerçek bir iPhone'da (Expo Go) elle doğrulanmıştır.
(Not: Taslaktaki "86 uçtan uca" ve "22 otomatik mobil test" ifadeleri güncel sayılarla değiştirilmiştir; 22 senaryo elle
yürütülen bir listeydi, otomatik test değildi.)

## 3. Bulgular

Geliştirme sonucunda Miço Usta Mobil Uygulaması'nın tekne sahibi, usta ve yönetici işlevlerini kapsayan bir yazılım sistemi ortaya
çıkarılmıştır. Mobil uygulama ile backend arasındaki iletişim sağlanmış, PostgreSQL üzerinden veri kayıt ve sorgulama
gerçekleştirilmiştir. Sistemin üç katmanlı mimarisi Şekil 1'de sunulmuştur. (Şekil 1 değişmez.)

**Çizelge 1. Rollere göre yetki dağılımı.**

| İşlev | Tekne sahibi | Usta | Yönetici |
|---|---|---|---|
| Kayıt ve giriş (telefon + şifre) | ✓ | ✓ | ✓ (hesap yönetici tarafından tanımlanır) |
| Usta başvurusu | – | ✓ | Onay / ret |
| Tekne ve motor saati | ✓ | – | İzleme |
| Hizmet talebi açma | ✓ | – | İzleme / emir açma |
| Usta atama | – | – | ✓ |
| İş kabul ve teklif | – | ✓ | İzleme |
| Teklif onay/ret | ✓ | – | İzleme |
| Kartlı ödeme (iyzico, teklif onayında) | ✓ | – | Gelir özeti (izleme) |
| Randevu değişikliği | Talep | İzleme | Onay |
| Tamamlama raporu | İzleme | ✓ | İzleme |
| Değerlendirme (puan, yorum) | ✓ | Görüntüleme | İzleme |
| Hizmet, paket ve usta yönetimi; raporlar | – | – | ✓ |

(Düzeltme: Taslakta ödeme satırı "Operasyon: Takip" idi; yönetici panelinde ayrı bir ödeme ekranı yoktur, yalnız gelir özeti
görünür.)

Hizmet talebi iş akışı Şekil 2'de gösterilmiştir. **Şekil 2 düzeltmesi:** kartlı ödeme adımı, teklif onayının *içinde* yer almalıdır
(talep → usta atama ve kabul → teklif → teklif onayı ve ödeme → iş başlar → tamamlama raporu → değerlendirme); ödeme teklif
verilmeden önce değil, müşteri teklifi onaylarken alınır. Ayrıca usta ataması öncesine "usta başvurusu ve yönetici onayı" ön
koşulu eklenebilir.

Backend'de gerçekleştirilen 151 uçtan uca ve 90 kayıt/ödeme kontrolü ile mobilde 43 birim testinin tamamının geçmesi, geliştirilen
işlevlerin teknik açıdan doğrulanmasını sağlamıştır. Gerçek telefonda yürütülen elle senaryoda iyzico sandbox ödemesi (3D
Secure dahil) tamamlanmış, ödeme kaydı ve tekne karnesindeki servis kaydı doğrulanmıştır.

## 4. Tartışma ve Sonuçlar

(Taslaktaki ilk iki paragraf korunur; "müşteri, usta ve operasyon rollerinin" ifadesine "usta başvuru ve onay sürecinin" eklenir.)

Geliştirme sürecinde gerçekleştirilen otomatik testler ve elle doğrulama, sistemin temel işlevlerinin çalıştığını göstermiştir.
Bununla birlikte gerçek kullanıcılarla yapılacak kullanılabilirlik değerlendirmesi (SUS), performans testleri ve canlı ortam
güvenlik denetimleri sonraki aşamalar için önemlidir [5]. Sınırlılıklar şunlardır: OTP doğrulaması gerçek bir SMS sağlayıcısıyla
tamamlanmamıştır (geliştirmede kod ekranda gösterilir); ödeme yalnız iyzico sandbox'ında denenmiştir; Google ile giriş yalnız
Android geliştirme derlemesinde çalışır ve gerçek hesapla denenmemiştir; push bildirimi ve PDF rapor telefonda
denenmemiştir; kullanıcı testi yapılmamıştır; usta özgeçmiş dosyaları canlıda yetkili indirmeye taşınmalıdır.

Sonuç olarak Miço Usta Mobil Uygulaması, tekne sahipleri ile teknik servis süreçleri arasındaki dijital etkileşimi destekleyen,
mobil uygulama ve backend bileşenlerinden oluşan bütünleşik bir sistem olarak geliştirilmiştir. (Son cümle taslaktaki gibi.)

## Kaynakça
Taslaktaki [1]–[5] değişmez. Yeni kaynak eklenecekse: iyzico Checkout Form dokümantasyonu (docs.iyzico.com) ve bcrypt için
Provos & Mazières, "A Future-Adaptable Password Scheme", USENIX 1999.

## Düzeltme özeti (taslağa göre)
1. "86 uçtan uca / 22 otomatik mobil test" → 151 uçtan uca + 90 kayıt/ödeme + 43 mobil birim testi (22 senaryo otomatik değildi).
2. İki rol/operasyon → üç rol (yönetici mobilde de var); kimlik doğrulama OTP → telefon + şifre (SMS doğrulamalı kayıt).
3. Katalog: "yaklaşık 70 hizmet" → 10 kategoride 70 hizmet; 20 marina doğrulandı (7 il).
4. Çizelge 1'de ödeme satırı ve yeni satırlar; Şekil 2'de ödeme teklif onayına taşınmalı.
5. Usta başvuru/onay ve uzmanlığa göre yönlendirme eklendi.
6. "Accepted: 14.12.2026" bugünden ileri; gerçek tarih yazılmalı.
