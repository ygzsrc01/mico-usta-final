# Miço Usta Backend

Miço Usta mobil uygulamasının kendi backend'i: Node.js, Express, TypeScript ve PostgreSQL.

> Bu sürümde nelerin eklendiği, düzeltildiği ve değiştiği: **[DEGISIKLIKLER.md](DEGISIKLIKLER.md)**.

## 1. Mevcut kurulumu güncelleme (Merve'nin bilgisayarı)

Veritabanı zaten kurulu ve çalışıyorsa yalnızca şunlar yapılır:

```powershell
cd "C:\Users\merve\OneDrive\Masaüstü\mico-usta-backend"
git pull
npm.cmd install

# 1) Yedek al
pg_dump -U postgres -d mico_usta -F c -f yedek_mico_usta.dump

# 2) Yeni tablo ve sütunları ekle (var olan veriye dokunmaz, iki kez çalışsa da sorun olmaz)
psql -U postgres -d mico_usta -f sql/02_yeni_ozellikler.sql

# 3) Marmara ve Ege marinalarını ekle (aynı adlı marina varsa atlar)
psql -U postgres -d mico_usta -f sql/04_marinalar.sql

# 4) Abonelik planları ve test kullanıcıları (isteğe bağlı; kategoriler zaten varsa atlanır)
psql -U postgres -d mico_usta -f sql/03_ornek_veri.sql

# 5) Push bildirim ve demo ödeme tabloları
psql -U postgres -d mico_usta -f sql/05_push_ve_odeme.sql

# 6) Tekne kimlik alanları, Miço abonelik paketleri, tekne aboneliği
psql -U postgres -d mico_usta -f sql/06_tekne_ve_abonelik.sql

# 7) Usta profili, değerlendirme (puan), "yapılan işler"
psql -U postgres -d mico_usta -f sql/07_yonetim_ve_profil.sql

# 8) iyzico ödeme alanları ve Google ile giriş sütunları
psql -U postgres -d mico_usta -f sql/08_iyzico_ve_google.sql

# 9) micousta.com hizmet kataloğu (10 kategori, 70 hizmet; eski 6 örnek kategori pasife alınır)
psql -U postgres -d mico_usta -f sql/09_hizmet_katalogu.sql
psql -U postgres -d mico_usta -f sql/10_usta_basvuru.sql
psql -U postgres -d mico_usta -f sql/11_sifre.sql

# 10) (İsteğe bağlı) sunum için demo verisi: backend çalışırken başka terminalde
npm.cmd run demo:veri

npm.cmd run dev
```

`psql` komutu bulunamazsa pgAdmin'de veritabanına sağ tıklayıp **Query Tool** açın, dosyanın içeriğini yapıştırıp çalıştırın.

## 2. Sıfırdan kurulum (ekipten başka biri)

1. PostgreSQL'i kurun ve `mico_usta` adlı bir veritabanı oluşturun.
2. `.env.example` dosyasını `.env` olarak kopyalayıp veritabanı şifresini ve `JWT_SECRET` değerini yazın.
3. Dosyaları sırayla çalıştırın:
   ```powershell
   psql -U postgres -d mico_usta -f sql/01_temel_sema.sql
   psql -U postgres -d mico_usta -f sql/02_yeni_ozellikler.sql
   psql -U postgres -d mico_usta -f sql/03_ornek_veri.sql
   psql -U postgres -d mico_usta -f sql/04_marinalar.sql
   psql -U postgres -d mico_usta -f sql/05_push_ve_odeme.sql
   psql -U postgres -d mico_usta -f sql/06_tekne_ve_abonelik.sql
   psql -U postgres -d mico_usta -f sql/07_yonetim_ve_profil.sql
   psql -U postgres -d mico_usta -f sql/08_iyzico_ve_google.sql
   psql -U postgres -d mico_usta -f sql/09_hizmet_katalogu.sql
psql -U postgres -d mico_usta -f sql/10_usta_basvuru.sql
psql -U postgres -d mico_usta -f sql/11_sifre.sql
   ```
4. `npm.cmd install`, ardından `npm.cmd run dev`.

`01_temel_sema.sql`, mevcut tabloların backend kodundan çıkarılmış hâlidir. Gerçek veritabanının birebir yapısını
depoya koymak için Merve şu komutla şema dosyası alıp paylaşabilir (veri içermez):
`pg_dump -U postgres -d mico_usta --schema-only -f sql/00_gercek_sema.sql`

## 3. Kullanıcı rolleri

Uygulamada OTP ile giriş yapan herkes **müşteri** olarak açılır. Usta ve yönetici hesabı için:

```powershell
npm.cmd run kullanici-rolu -- +905321234567 Technician "Ahmet Usta"
npm.cmd run kullanici-rolu -- +905321234567 Admin "Operasyon"
```

Numara hangi biçimde yazılırsa yazılsın (`0532...`, `532...`, `+90 532...`) `+905321234567` olarak saklanır.
Daha önce farklı biçimde kaydolmuş kullanıcılar ilk girişlerinde otomatik olarak bu biçime taşınır. Rol değişikliği
bir sonraki girişte geçerli olur.

`03_ornek_veri.sql` şu test hesaplarını açar: `+905000000001` müşteri, `+905000000002` usta, `+905000000003` yönetici.

## 4. Hizmet talebinin yaşam döngüsü

```
Müşteri talep açar ─► Requested ──(yönetici ustayı atar, usta kabul eder)──► usta keşfe gider
                         │                                                      │
                         │ müşteri geri çeker                         usta teklif verir
                         ▼                                                      ▼
                     Cancelled ◄──── müşteri teklifi reddeder ──────────── Quoted
                                                                               │ müşteri onaylar
                                                                               ▼
                     Completed ◄── usta raporla tamamlar ◄── Started ◄── Approved
```

Her adımda ilgili kişiye bildirim gider ve adım talebin zaman çizelgesine yazılır. İş tamamlanınca servis raporu,
gider ve motor saati otomatik olarak tekne karnesine eklenir.

## 5. Uçlar (yeni ve değişenler)

| Uç | Kim | Ne yapar |
|---|---|---|
| `GET /api/requests?scope=Active\|Past` | herkes | Müşteri kendi taleplerini, usta kendisine atanan işleri görür |
| `GET /api/requests/calendar?year=&month=` | herkes | Aylık takvim (iptal edilenler hariç) |
| `GET /api/requests/:id` | herkes | Detay: zaman çizelgesi, fotoğraflar, bekleyen randevu değişikliği |
| `POST /api/requests/:id/appointment-change` | müşteri | Yeni gün ister (Requested/Quoted/Approved durumunda) |
| `DELETE /api/requests/:id/appointment-change` | müşteri | Bekleyen isteği geri çeker |
| `POST /api/requests/:id/withdraw` | müşteri | Teklif gelmeden talepten vazgeçer |
| `POST /api/requests/:id/quote/approve` | müşteri | Ödemesiz onay; yalnız `ODEME_MODU=kapali` iken. Demo modunda 402 döner |
| `POST /api/requests/:id/payment/demo` | müşteri | Demo kart ödemesi; başarılıysa teklif aynı işlemde onaylanır |
| `POST /api/requests/:id/payment/demo/:odemeId/confirm` | müşteri | 3D Secure adımı (demo kod `123456`, 3 deneme) |
| `POST /api/devices/push-token` / `DELETE` | herkes | Telefonun Expo push jetonunu kaydeder / siler |
| `GET\|POST\|DELETE /api/boats/:id/subscription` | müşteri | Tekne aboneliği ve hak kullanımı / pakete geç (demo kart) / iptal |
| `POST /api/requests` + `useSubscription: true` | müşteri | Paket hakkından talep (usta 0 ₺ teklif verir, ödemesiz onaylanır) |
| `POST /api/requests/:id/logs` + `isWorkItem: true` | usta | "Yapılan işler" maddesi; tamamlanınca servis kaydına kopyalanır |
| `POST /api/requests/:id/rating` | müşteri | Tamamlanan işe 1-5 puan ve yorum (bir kez) |
| `GET /api/overview/technician`, `/technician/boats` | usta | Genel Bakış göstergeleri, atanmış tekneler |
| `GET\|PUT /api/users/me/technician-profile` | usta | Uzmanlık, bölge, sertifikalar, "yeni işlere açık" |
| `GET /api/overview/admin` | yönetici | Gösterge paneli (sayılar, dağılımlar, son hareketler) |
| `GET\|POST\|PUT /api/admin/services`, `/:id/active` | yönetici | Hizmet ekle, düzenle, pasif yap |
| `GET\|PUT /api/admin/plans`, `/:id/active` | yönetici | Paket fiyatı ve hakları |
| `GET /api/admin/technicians/all`, `POST\|PUT /api/admin/technicians`, `/:id/active` | yönetici | Usta ekle, düzenle, pasif yap |
| `GET\|POST /api/admin/customers` | yönetici | Tekneler ve müşteriler, müşteri ekleme |
| `GET /api/admin/reports/aylik\|bakim\|segment\|gelir` | yönetici | Otomatik raporlar (yapay zekâ gerektirmez) |
| `POST /api/requests/:id/quote/reject` | müşteri | Teklifi reddeder, talep iptal olur |
| `POST /api/requests/:id/assignment/accept` | usta | Atamayı kabul eder |
| `POST /api/requests/:id/assignment/decline` | usta | Nedenini yazarak reddeder |
| `POST /api/requests/:id/quote` | usta | Keşif sonrası teklif (KDV hariç) |
| `POST /api/requests/:id/status` | usta | `Started` veya raporla `Completed` |
| `POST /api/requests/:id/logs` | usta | Fotoğraflı ilerleme notu (isteğe bağlı yalnız ekibe) |
| `POST /api/assistant/category-suggestions` | müşteri | "Sorunu Tarif Et" için kategori önerisi |
| `POST /api/assets/upload-url` → `PUT` → `POST /api/assets/:id/confirm` | herkes | Fotoğraf yükleme (`uploads/` klasörüne) |
| `GET /api/subscription-plans`, `/:slug` | herkes | Abonelik planları |
| `GET /api/pricing` | herkes | Keşif bedeli (`.env` ile ayarlanır) |
| `GET /api/admin/technicians` | yönetici | Ustalar ve açık iş sayıları |
| `GET /api/admin/requests?status=&unassigned=true` | yönetici | Tüm talepler |
| `POST /api/admin/requests/:id/assign` | yönetici | `{ "technicianId": "..." }` ile usta atar |
| `GET /api/admin/appointment-changes` | yönetici | Bekleyen randevu değişiklikleri |
| `POST /api/admin/appointment-changes/:id/approve\|reject` | yönetici | Randevu isteğini sonuçlandırır |

### Yönetici işlemleri: Operasyon paneli

Backend çalışırken tarayıcıda **`http://localhost:3000/panel`** adresini açın (telefondan ya da başka bilgisayardan:
`http://YEREL_IP:3000/panel`). Admin rolündeki numarayla giriş yapın. Panelden şunlar yapılır:

- Özet: ustası olmayan talepler, kabul bekleyen atamalar, randevu istekleri, devam eden işler
- Talep listesi ve süzme, talebe usta atama veya ustayı değiştirme
- Randevu değişikliği isteklerini onaylama veya reddetme
- Talep ayrıntısı: süreç, fotoğraflar, ekip içi notlar

Sayfa 30 saniyede bir kendini yeniler. Aynı işlemler PowerShell ya da Postman ile de yapılabilir:

```powershell
$api = "http://localhost:3000"
$tel = "+905000000003"
$kod = (Invoke-RestMethod "$api/api/auth/otp/request" -Method Post -ContentType "application/json" -Body (@{ phone = $tel } | ConvertTo-Json)).data.devCode
$token = (Invoke-RestMethod "$api/api/auth/otp/verify" -Method Post -ContentType "application/json" -Body (@{ phone = $tel; code = $kod } | ConvertTo-Json)).data.accessToken
$h = @{ Authorization = "Bearer $token" }

Invoke-RestMethod "$api/api/admin/requests?unassigned=true&status=Requested" -Headers $h | Select-Object -ExpandProperty data | Format-Table id, code, serviceNameSnapshot
Invoke-RestMethod "$api/api/admin/technicians" -Headers $h | Select-Object -ExpandProperty data
Invoke-RestMethod "$api/api/admin/requests/TALEP_ID/assign" -Method Post -Headers $h -ContentType "application/json" -Body (@{ technicianId = "USTA_ID" } | ConvertTo-Json)
```

Demo veya test sırasında atamayı elle yapmamak için `.env` dosyasında `OTOMATIK_USTA_ATAMA=true` yapın. Yeni talepler
o zaman en az işi olan ustaya otomatik atanır.

### Demo kart ödemesi

Gerçek para çekilmez, banka bağlantısı yoktur. Yalnız aşağıdaki test kartları kabul edilir; başka bir kart numarası
girilirse istek reddedilir ve **hiçbir yere kaydedilmez**. Kart numarasının tamamı ve CVC hiçbir zaman saklanmaz;
veritabanında yalnız kart markası, son 4 hane ve kart üzerindeki ad tutulur (`payments` tablosu, `is_demo = true`).

| Kart | Sonuç |
|---|---|
| 4242 4242 4242 4242 | Visa, başarılı |
| 5555 5555 5555 4444 | Mastercard, başarılı |
| 4000 0000 0000 3220 | 3D Secure ister, kod `123456` |
| 4000 0000 0000 0002 | Banka reddeder |

Son kullanma tarihi ileri bir tarih, CVC herhangi 3 hane olabilir. Ödeme başarılı olunca teklif onaylanır, usta ve
operasyon ekibi bildirim alır. Ödemeyi kapatıp eski ödemesiz onaya dönmek için `.env` → `ODEME_MODU=kapali`.

### Push bildirimleri

Her bildirim önce veritabanına yazılır (uygulama içi bildirim kutusu). Arka planda 3 saniyede bir çalışan bir görev
(`src/lib/gidenKutusu.ts`) gönderilmemiş bildirimleri alır, kullanıcının kayıtlı telefonlarına Expo Push servisi
üzerinden push gönderir ve sonucu kaydeder. Kullanıcı Profil'de "Anlık bildirim"i kapattıysa push gönderilmez,
bildirim uygulama içinde yine görünür. Silinmiş uygulamaların jetonları otomatik devre dışı kalır. Önemli olaylarda
(usta atandı, teklif geldi, iş tamamlandı, randevu sonucu) kullanıcı SMS tercihini açtıysa SMS de gönderilir.

Push yalnız ayrı derlenmiş uygulamada (APK / development build) çalışır; Expo Go push almaz. Kurulum adımları mobil
deposundaki `EKIP_KURULUM_REHBERI.md` → "Push bildirimleri" bölümünde.

### Demo verisi (sunum ve video için)

`npm.cmd run demo:veri` boş ya da test veritabanına gerçekçi veri kurar: 3 tekne sahibi, 4 tekne (abonelikli ve iş başı),
4 usta, servis geçmişi, giderler ve farklı aşamalarda işler (yeni atanan, teklif bekleyen, devam eden, tamamlanan).
Giriş numaraları (geliştirmede kod ekranda görünür):

| Rol | Numara | Kim |
|---|---|---|
| Tekne sahibi | 0532 111 22 33 | Ahmet Yılmaz · Mavi Rüzgar (Miço Standart) |
| Tekne sahibi | 0542 333 44 55 | Selin Kaya · Deniz Kızı (VIP), Karayel (Başlangıç) |
| Tekne sahibi | 0505 555 66 77 | Mehmet Demir · Lodos (iş başı) |
| Usta | 0532 444 55 66 | Kemal Arslan (devam eden acil iş + yeni atanan iş) |
| Usta | 0542 777 88 99 | Yusuf Tekin (teklif bekleyen iş) |
| Yönetici | 0500 000 00 03 | Miço Operasyon |

İkinci kez çalıştırılırsa veriyi tekrar kurmaz. Sıfırdan kurmak için veritabanını silip `sql/` dosyalarını yeniden çalıştırın.

## 6. Docker ve sunucu

`docker compose up --build -d` komutu PostgreSQL'i ve backend'i birlikte başlatır. Boş veritabanına `sql/` dosyalarını
otomatik kurar. Sunucu seçenekleri ve adımlar: [docs/SUNUCUYA_TASIMA.md](docs/SUNUCUYA_TASIMA.md).

Gerçek SMS olmayan bir demo sunucusunda `.env` içinde `OTP_KODUNU_GOSTER=true` yapın, yoksa `NODE_ENV=production`
iken giriş kodu hiçbir yerde görünmez.

## 7. Test

Backend çalışırken başka bir terminalde:

```powershell
npm.cmd run test:akis
```

Bu komut müşteri, usta ve yönetici olarak giriş yapar. Talep açma, takvim, randevu değişikliği, atama, teklif, onay,
iş günlüğü, tamamlama, geri çekme, red, demo ödeme (test kartları, 3D Secure, gerçek kart reddi, çift ödeme) ve
push (jeton kaydı, tercih kapalıyken gönderilmemesi), abonelik ve paket hakkı, yapılan işler, değerlendirme, yönetici
paneli, sistem yönetimi, raporlar ve usta profili kontrollerini gerçek isteklerle dener (154 kontrol). Push
gönderimini sahte bir sunucuyla da doğrulamak için backend'i `EXPO_PUSH_URL=http://localhost:4555/push` ile başlatıp
testi `PUSH_SAHTE=4555` ile çalıştırın. Kayıtları "TEST"
adıyla oluşturur. Tip kontrolü için: `npm.cmd run typecheck`.

## 8. Bilinen sınırlar

- **SMS:** `SMS_SAGLAYICI=konsol` iken kod gönderilmez, terminale yazılır (geliştirme modunda uygulamada da görünür).
  Gerçek SMS için NetGSM hesabı, API kullanıcısı ve onaylı gönderici adı gerekir (`.env` → `SMS_SAGLAYICI=netgsm`).
  NetGSM entegrasyonu hesap olmadan denenemedi; ilk gerçek gönderimde terminaldeki hata koduna bakın.
- **Fotoğraflar** bilgisayardaki `uploads/` klasöründe durur. Sunucuya taşınınca bir bulut depolamaya
  (ör. Google Cloud Storage) geçilmesi gerekir; değişiklik yalnız `src/routes/assets.ts` dosyasını etkiler.
- **Kart ödemesi demodur.** Gerçek ödeme için bir ödeme kuruluşu (iyzico, PayTR vb.) ile sözleşme ve entegrasyon gerekir.
- **E-posta bildirimi ve Google ile giriş yoktur** (kapsam kararı).
- **E-posta gönderimi yok.** Profildeki e-posta ve takvim tercihleri kaydedilir, ama e-posta gönderilmez.
- **Abonelik planları örnektir** (`03_ornek_veri.sql`). Miço Usta'nın gerçek paketleriyle değiştirilmeli.
- **Marina koordinatları yaklaşıktır** (`04_marinalar.sql` içindeki nota bakın).
