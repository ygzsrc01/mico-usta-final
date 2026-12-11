# Tez taslağı: Backend bölümü (kendi backend'imiz)

> Taslaktır. `TEZ_TASLAGI.md` canlı .NET API'ye entegrasyon dönemine göre yazılmıştı. Projeye özel backend
> yazıldığından aşağıdaki metin tezde "Sistem mimarisi" ve "Backend" bölümlerinin yerine ya da yanına konmak üzere
> hazırlanmıştır. Sayılar ve özellikler, 10.12.2026 itibarıyla `mico-usta-backend` deposundaki koddan alınmıştır.
> `[…]` ile işaretli yerler ekipten alınacak bilgilerdir.

## X.1 Kendi backend'e geçiş kararı

Projenin ilk aşamasında mobil istemci, Miço Usta'nın canlı çalışan .NET tabanlı API'sine bağlanacak şekilde
geliştirilmiştir. Danışman yönlendirmesiyle [tarih] tarihinde, canlı sistem yerine projeye özel bir backend ve
veritabanı oluşturulmasına karar verilmiştir. Bu kararın gerekçeleri şunlardır:

- Denemelerin canlı müşteri verisini etkileme riskinin ortadan kaldırılması,
- Canlı sistemde kapalı olan ya da bulunmayan işlevlerin (teklif onayı, operasyon paneli, kategori önerisi) proje
  kapsamında geliştirilebilmesi,
- Ön sunumda öngörülen Node.js tabanlı API mimarisiyle uyum,
- Sunucu tarafının da ekip tarafından tasarlanıp test edilerek bitirme projesine katkı olarak sunulabilmesi.

Mobil istemcinin API sözleşmesi (uç adresleri, `{ success, data, error }` yanıt zarfı ve veri tipleri) korunmuş, yeni
backend bu sözleşmeye uyacak şekilde yazılmıştır. Böylece mobil uygulamada ekran değişikliği gerekmeden yalnızca API
adresi değiştirilerek geçiş yapılabilmiştir.

## X.2 Mimari

Sistem üç bileşenden oluşur:

1. **Mobil istemci** (React Native, Expo, TypeScript): tekne sahibi ve usta rolleri.
2. **Backend** (Node.js, Express 5, TypeScript): REST API, kimlik doğrulama, iş kuralları, bildirim üretimi, dosya
   yükleme ve operasyon paneli.
3. **Veritabanı** (PostgreSQL): 22 tablo.

Backend'in iç yapısı:

| Katman | Dosyalar | Görev |
|---|---|---|
| Uç noktalar | `src/routes/*.ts` | auth, boats, requests, catalog, marinas, notifications, assets, assistant, plans, admin |
| Ortak kurallar | `src/lib/talep.ts`, `atama.ts`, `bildirim.ts` | Talep görünümü, durum geçişleri, usta ataması, bildirim üretimi |
| Altyapı | `src/lib/kimlik.ts`, `islem.ts`, `sms.ts`, `telefon.ts` | JWT doğrulama, rol denetimi, transaction, SMS sağlayıcı, telefon biçimi |
| Veritabanı şeması | `sql/01–04` | Temel şema, yeni özellikler, örnek veri, marinalar |
| Operasyon paneli | `public/panel/index.html` | Yönetici için tarayıcı arayüzü |

## X.3 Veri modeli

Başlıca tablolar ve ilişkileri:

- **Kullanıcı ve oturum:** `users` (rol: Customer, Technician, Admin), `otp_codes`, `refresh_tokens`
- **Katalog:** `categories` → `services`; `subscription_plans` → `subscription_plan_allowances`
- **Konum:** `marinas`, `boatyards`
- **Tekne karnesi:** `boats` → `boat_photos`, `engine_hours`, `service_records`, `boat_expenses`
- **Hizmet süreci:** `service_requests` → `quotes`, `service_request_logs`, `service_request_status_history`,
  `appointment_change_requests`, `service_request_assets` → `media_assets`
- **Bildirim:** `notifications` (ilgili talebe bağlı)

Şema değişiklikleri, mevcut veritabanını bozmadan uygulanabilecek biçimde (`IF NOT EXISTS`, tekrar çalıştırılabilir
dosyalar) yazılmıştır.

## X.4 Hizmet talebinin yaşam döngüsü

Bir talep şu durumlardan geçer: **Talep alındı (Requested) → Teklif verildi (Quoted) → Onaylandı (Approved) → Devam
ediyor (Started) → Tamamlandı (Completed)**. Talep, teklif gelmeden müşterice geri çekildiğinde ya da teklif
reddedildiğinde **İptal (Cancelled)** olur.

- Operasyon ekibi talebe bir usta atar. Usta atamayı kabul edene kadar müşteri ustanın adını görmez. Usta nedenini
  yazarak reddederse talep yeniden atanmayı bekler. İsteğe bağlı otomatik atamada iş, elinde en az açık iş olan ustaya
  verilir.
- Her durum değişikliği `service_request_status_history` tablosuna yazılır. Mobildeki "Süreç" zaman çizelgesi bu
  kayıtlardan ve iş günlüklerinden oluşturulur.
- Usta teklifi KDV hariç girer, müşteriye KDV dahil tutar gösterilir (oran ayarlanabilir).
- İş tamamlandığında servis raporu, gider ve motor saati otomatik olarak tekne karnesine işlenir.
- Müşteri randevu gününün değişmesini isteyebilir. İstek operasyon ekibince onaylanınca randevu güncellenir. Bir talep
  için aynı anda tek bir bekleyen istek olabilir (veritabanında kısmi benzersiz indeksle güvenceye alınmıştır).

Durum değiştiren her işlem tek bir veritabanı transaction'ı içinde yapılır ve ilgili talep satırı kilitlenir
(`SELECT … FOR UPDATE`). Böylece aynı talep üzerinde eşzamanlı iki işlem (ör. müşteri teklifi onaylarken usta teklifi
değiştirmeye çalışırsa) tutarsız durum oluşturamaz. Bildirimler de aynı transaction içinde yazılır; işlem geri
alınırsa bildirim de oluşmaz.

## X.5 Güvenlik

- **Şifresiz giriş:** Telefon numarasına 6 haneli tek kullanımlık kod gönderilir. Kod veritabanında düz metin değil
  bcrypt özeti olarak saklanır, 5 dakika geçerlidir, en çok 5 deneme hakkı vardır ve aynı numaraya 60 saniyede bir kod
  istenebilir.
- **Token'lar:** Erişim token'ı (JWT) 15 dakika, yenileme token'ı 30 gün geçerlidir. Yenileme token'ı veritabanında
  SHA-256 özeti olarak tutulur ve çıkışta iptal edilir.
- **Yetkilendirme:** Her uçta rol denetimi yapılır. Müşteri yalnız kendi taleplerini, usta yalnız kendisine atanan
  işleri görür. Başkasına ait bir kaydın varlığı bile açığa çıkmaz (403 yerine 404 döner).
- **Dosya yükleme:** Fotoğraf yükleme adresi, kayıt kimliği ve son kullanma zamanından üretilen HMAC imzasıyla
  korunur (15 dakika). Yalnız görsel türleri ve en çok 10 MB kabul edilir. Fotoğraflar yalnız sahibi tarafından bir
  talebe bağlanabilir.
- **Telefon biçimi:** Numaralar `+905xxxxxxxxx` biçiminde saklanır. Aynı kişinin farklı yazımlarla ikinci hesap
  açması engellenir.
- **Gizli bilgiler:** Veritabanı parolası, JWT anahtarı ve SMS hesap bilgileri `.env` dosyasında tutulur ve depoya
  konmaz.

## X.6 Bildirim sistemi

Bildirimler, olayın gerçekleştiği işlemle birlikte sunucuda üretilir: talep oluşturma (müşteri ve operasyon ekibi),
usta ataması (usta), atamanın kabulü (müşteri), teklif (müşteri), teklif onayı ve reddi (usta), işin başlaması,
ilerleme notu ve tamamlanması (müşteri), randevu değişikliği isteği ve sonucu (operasyon ekibi, müşteri, usta). Her
bildirim ilgili talebe bağlıdır. Mobilde bildirime dokunulduğunda o işin ayrıntısı açılır. Okunmamış sayısı ve
okundu durumu sunucuda tutulur.

Telefona anlık bildirim (push) "giden kutusu" (outbox) deseniyle gönderilir. Bildirim kaydı, olayı yaratan veritabanı
işlemiyle birlikte yazılır; dış servise istek işlem içinde yapılmaz. Böylece push servisi yavaşlasa ya da hata verse
bile asıl işlem (ör. teklif onayı) etkilenmez ve bildirim kaybolmaz. Arka plandaki görev 3 saniyede bir gönderilmemiş
kayıtları `FOR UPDATE SKIP LOCKED` ile kilitleyerek alır; bu sayede birden fazla sunucu örneği aynı bildirimi iki kez
göndermez. Gönderim Expo Push servisi üzerinden yapılır (Android'de Firebase Cloud Messaging, iOS'ta APNs). Her
kaydın sonucu (gönderildi, kullanıcı kapattı, jeton yok) saklanır; uygulaması silinmiş cihazların jetonları
`DeviceNotRegistered` yanıtıyla otomatik devre dışı bırakılır. Kullanıcı push tercihini kapatabilir; bu durumda
bildirim yalnız uygulama içinde görünür. E-posta bildirimi, kullanıcıların uygulama içi bildirim ve push ile yeterince
bilgilendirildiği değerlendirilerek kapsam dışı bırakılmıştır.

## X.6.1 Demo kart ödemesi

Gerçek kart ödemesi bir ödeme kuruluşuyla sözleşme, şirket belgeleri ve PCI-DSS uyumu gerektirdiğinden proje
kapsamında ödeme akışı demo olarak gerçekleştirilmiştir. Akış gerçek bir ödeme ekranının adımlarını izler: kart
bilgileri, Luhn algoritmasıyla kart numarası, son kullanma tarihi ve CVC doğrulaması, 3D Secure doğrulama adımı,
banka reddi ve başarılı ödeme. Yalnız önceden tanımlı test kartları kabul edilir; gerçek bir kart numarası
girildiğinde istek reddedilir ve hiçbir bilgi kaydedilmez. Kart numarasının tamamı ve CVC hiçbir koşulda saklanmaz;
yalnız kart markası ve son dört hane tutulur. Başarılı ödeme ve teklif onayı aynı veritabanı işleminde yapılır;
aynı teklif için ikinci başarılı ödeme benzersiz indeksle engellenir (çift ödeme koruması). Gerçek bir ödeme
kuruluşuna geçişte yalnız kart doğrulama adımının sağlayıcı çağrısıyla değiştirilmesi yeterlidir.

## X.7 Kategori önerisi ("Sorunu tarif edin")

Müşteri sorununu serbest metinle anlatır ve sistem uygun hizmet kategorilerini önerir. İki yöntem vardır:

1. **Anahtar kelime eşleştirmesi (varsayılan):** Metin küçük harfe çevrilir, Türkçe karakterler sadeleştirilir ve
   dolgu sözcükler atılır. Türkçenin eklemeli yapısı nedeniyle sözcükler kök benzerliğiyle karşılaştırılır
   ("motorum" ~ "motor"). Tekne sahiplerinin günlük ifadeleri ("marş basmıyor", "su alıyor") bir eş anlamlılar
   sözlüğüyle hizmet terimlerine bağlanır. Her kategori; adı, açıklaması ve altındaki hizmetlerin adları, etiketleri
   ve örnek sorularıyla ağırlıklı olarak puanlanır. En yüksek üç kategori uyum yüzdesiyle döndürülür.
2. **Yapay zekâ (isteğe bağlı):** Sunucuya bir Claude API anahtarı tanımlanırsa kategori listesi ve müşterinin metni
   modele gönderilir ve modelden yalnız listedeki kategorilerden seçim yapması istenir. Model yanıt vermezse birinci
   yönteme düşülür.

Örnek: "Motorum rölantide titriyor ve siyah duman atıyor" metni için birinci yöntem "Makine" kategorisini %95 uyumla
önermiştir.

## X.8 Operasyon paneli

Yönetici rolündeki kullanıcılar için backend'in `/panel` adresinden sunulan bir web arayüzü geliştirilmiştir. Panelde
özet sayılar (ustası olmayan talepler, kabul bekleyen atamalar, randevu istekleri, devam eden işler), talep listesi ve
süzme, usta atama, randevu değişikliği onayı/reddi ve talep ayrıntısı (zaman çizelgesi, fotoğraflar, ekip içi notlar)
bulunur. Panel aynı API'yi kullandığı için ayrı bir backend gerektirmez.

Prototip değerlendirmesinden sonra yönetici işlemleri mobil uygulamaya da taşınmıştır. Yönetici rolüyle giriş yapan
kullanıcı mobilde gösterge paneli (tekne, müşteri, usta ve gelir sayıları; servis durumu ve abonelik dağılımı; son
hareketler), servis emirleri (süzme, arama, usta atama, randevu kararı), tekneler ve müşteriler (son ve sonraki bakım,
paket, durum) ve sistem yönetimi (hizmet ekleme ve pasif yapma, paket fiyatı ve hakları, usta ekleme ve pasif yapma)
ekranlarını kullanır. Yeni eklenen usta, kayıtlı telefon numarasıyla SMS koduyla hemen giriş yapabilir.

## X.8.1 Abonelik ve paket hakları

Miço Usta'nın abonelik modeli (Başlangıç, Standart, VIP) tekne başına uygulanmıştır. Her paket adlı haklardan oluşur
(ör. "Motor Yağ Bakımı · 2 kez/yıl"); hakların bir kısmı bir hizmet kategorisine bağlıdır. Tekne sahibi pakete geçerken
ilk ayın bedelini demo kartla öder ve tutar tekne karnesine "Abonelik" gideri olarak işlenir. Hizmet talebi açarken
kategoride kalan hakkı varsa "Paket hakkımdan kullan" seçeneği sunulur; böyle açılan işte usta 0 ₺ teklif verebilir ve
müşteri ödeme yapmadan onaylar. Hak kullanımı, abonelik yılının başından bu yana paket hakkından açılmış ve iptal
edilmemiş talepler sayılarak hesaplanır; bu sayede ayrı bir sayaç tutulmaz ve iptal edilen talep hakkı geri verir.

## X.8.2 Otomatik raporlar

Prototipteki "AI raporlama" bölümü, ücretli bir dil modeli API'si gerektirmemesi için gerçek verilerden hesaplanan dört
rapor olarak gerçekleştirilmiştir: aylık operasyon raporu (yeni ve tamamlanan işler, hizmet ve abonelik geliri, usta
bazında iş ve puan), bakım önceliklendirme (son servis tarihinden itibaren 6 aylık bakım aralığına göre gecikme),
müşteri segmentasyonu (abonelik ve son 90 gündeki talep hareketine göre) ve 3 aylık gelir tahmini (aktif abonelikler ve
son 3 ayın ortalama hizmet tahsilatı). Tüm raporlar aynı yapıda (özet cümlesi, öne çıkan sayılar, satır dökümü)
döndüğü için mobilde tek bir ekranla gösterilir.

## X.9 Test

- **Uçtan uca akış testi** (`npm run test:akis`): çalışan backend'e gerçek HTTP istekleri gönderen 154 kontrolden
  oluşur. Müşteri, usta ve yönetici olarak giriş yapılır. Talep oluşturma, bildirim ve sayaç, takvim, randevu
  değişikliği (oluşturma, ikinci isteğin engellenmesi, geri çekme, geçmiş gün kontrolü, yönetici onayı), usta ataması,
  kabul ve red, teklif, onay, işin başlatılması, fotoğraflı ve ekip içi notlar, raporla tamamlama ve tekne karnesine
  yansıma, geri çekme, teklif reddi ile yetki kontrolleri (401, 403, 404) sınanır. Test boş bir veritabanına şemanın
  kurulmasından sonra da çalıştırılmış ve tüm kontrolleri geçmiştir. Demo ödeme (test kartları, gerçek kart reddi,
  3D Secure, banka reddi, çift ödeme) ve push (jeton kaydı, sahte push sunucusuna gönderim, tercih kapalıyken
  gönderilmemesi), abonelik ve paket hakkı, yapılan işler, değerlendirme, yönetici paneli, sistem yönetimi, raporlar
  ve usta profili kontrolleriyle birlikte toplam 154 kontrol vardır.
- **Mobil birim testleri:** 39 test (API istemcisi, token yenileme, yardımcı fonksiyonlar).
- **Kullanıcı testi (SUS):** [katılımcı sayısı, puan ve yorum eklenecek]

## X.10 Dağıtım

Backend ve veritabanı Docker ile paketlenmiştir (`Dockerfile`, `docker-compose.yml`). Veritabanı ilk açılışta şema
dosyalarıyla otomatik kurulur. Sunum için seçilen ortam: [ekip kararı: VPS / platform / tünel].

## X.11 Sınırlılıklar

- Kart ödemesi demodur; gerçek para çekilmez (bkz. X.6.1).
- Gerçek SMS gönderimi NetGSM entegrasyonu olarak yazılmış, ancak hesap olmadan denenememiştir. Geliştirmede kod
  ekranda gösterilir.
- Fotoğraflar sunucunun diskinde tutulur; ölçeklenme için bulut depolamaya geçilmesi gerekir.
- E-posta bildirimi, Google ile giriş ve canlı mesajlaşma kapsam dışıdır. Push bildirimi Expo Go'da çalışmaz;
  ayrı derlenmiş uygulama (APK) gerekir.
- Abonelik paket fiyatları prototipteki örnek değerlerdir; gerçek fiyatlar yönetim ekranından güncellenir.
- Seyir kaydı (sefer sayısı, mil) prototipte gösterilmiş ancak veri tutulmadığı için uygulanmamıştır.
