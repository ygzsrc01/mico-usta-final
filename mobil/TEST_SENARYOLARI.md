# Uçtan uca test senaryoları

Başarı kriteri: keşif → teklif → onay → hizmet → rapor akışı en az 20 senaryoda hatasız tamamlanmalı. Aşağıdaki liste
bu akışı ve çevresini kapsar. Her senaryonun yanına sonucu (✅ geçti / ❌ kaldı) ve tarihi yazın.

> Uygulama kendi backend'imize bağlı (`mico-usta-backend`). Deneme kayıtlarına "TEST" adı verin. Teklif onayı demo
> kart ödemesiyle yapılır (yalnız test kartları).
>
> **10.12.2026 sonucu: 22/22 geçti.** Senaryolar uygulamanın web sürümünde (localhost:8081), boş bir veritabanında,
> gerçek tıklamalarla otomatik koşturuldu. Betikler: [scripts/senaryo-testi](scripts/senaryo-testi/README.md),
> ekran görüntüleri: [docs/test-sonuclari](docs/test-sonuclari/). Koşum sırasında bulunan ve düzeltilen hatalar
> aşağıda. Kamera, telefon konumu ve uygulamayı kapatıp açma gibi cihaza özgü adımlar telefonda ayrıca doğrulanmalı.

| # | Rol | Senaryo | Beklenen sonuç | Sonuç |
|---|---|---|---|---|
| 1 | Müşteri | Telefon numarasıyla kod isteyip girişi doğrula | Müşteri akışı (Özet) açılır | ✅ 11.12 web |
| 2 | Müşteri | Hatalı kod gir | Anlaşılır hata mesajı, giriş olmaz | ✅ 10.12 web — "Doğrulama kodu hatalı." |
| 3 | Müşteri | Uygulamayı kapatıp yeniden aç | Yeniden giriş istenmez, oturum geri gelir | ✅ 10.12 web (sayfa yenileme) — telefonda da denenecek |
| 4 | Müşteri | Hizmetler'de bir kategoriye bas | Yalnız o kategorinin hizmetleri listelenir | ✅ 11.12 web |
| 5 | Müşteri | Hizmetlerde "dümen" ara | Dümen hizmeti listelenir (Türkçe karakter olmadan da) | ✅ 10.12 web — "dumen" → Hidrolik Dümen Servisi |
| 6 | Müşteri | Bir hizmetin detayını aç | Açıklama, kapsam, süre, keşif bedeli görünür | ✅ 10.12 web |
| 7 | Müşteri | Tekne ekle (fotoğraflı) | Teknelerim'de görünür, fotoğraf küçük resimde çıkar | ✅ 10.12 web |
| 8 | Müşteri | Tekneyi düzenle, birincil yap | Değişiklik kaydedilir, fotoğraf korunur | ✅ 10.12 web (ilk koşuda ❌, düzeltildi) |
| 9 | Müşteri | Tekne yokken talep oluşturmayı dene | "Önce tekne tanımlayın" yönlendirmesi | ✅ 10.12 web |
| 10 | Müşteri | Keşif talebi oluştur (fotoğraf + açıklama) | "Talebiniz alındı", İşlerim > Aktif'te görünür | ✅ 10.12 web |
| 11 | Müşteri | "Sorunu tarif edin" ile kategori öner | Öneri listesi gelir, öneriye basınca talep formu açılır | ✅ 10.12 web — akü/marş → Elektrik ve Elektronik |
| 12 | Müşteri | Profilde ad ve bildirim tercihini değiştir | "Kaydedildi", yeniden açınca kalıcı | ✅ 10.12 web (ilk koşuda ❌, düzeltildi) |
| 13 | Müşteri | Marinalarda "Bana yakın" dene | Yakından uzağa sıralı, km görünür | ✅ 10.12 web — Tuzla'dan Viaport 1 km |
| 14 | Usta | Usta hesabıyla giriş | Usta Genel Bakış açılır, İşlerim'de atanan işler görünür | ✅ 11.12 web |
| 15 | Usta | Atanan işi kabul et | İş "kabul bekliyor" etiketinden çıkar | ✅ 10.12 web |
| 16 | Usta | Keşif sonrası fiyat teklifi ver (fotoğraflı) | Durum "Teklif verildi", müşteride teklif görünür | ✅ 10.12 web — 15.000 + KDV = ₺18.000 |
| 17 | Müşteri | Gelen teklifi reddet (neden yaz) | Durum "İptal edildi", neden süreçte görünür | ✅ 10.12 web |
| 18 | Müşteri | Teklifi onayla ve demo kartla öde | Gerçek kart reddedilir; 3220 kartında 3D Secure (kod 123456); "Ödeme alındı", durum "Onaylandı", detayda "Ödendi · Visa •••• 3220 (demo)" | ✅ 10.12 web — demo ödeme + 3D Secure |
| 19 | Usta | Onaylı işi başlat, ilerleme notu + fotoğraf ekle | Müşteride 5 saniye içinde süreçte görünür | ✅ 10.12 web — 0,5 sn'de, sayfa yenilemeden (yenileme aralığı 2,5 sn, en kötü durum ~3 sn) |
| 20 | Usta | İşi tamamla (servis raporu ile) | Durum "Tamamlandı", müşteri geçmişte görür | ✅ 10.12 web |
| 21 | İkisi | Bildirim kutusu ve zil rozeti | Yeni gelişmede rozet artar, okununca azalır | ✅ 10.12 web — rozet arttı, okununca azaldı |
| 22 | Müşteri | Hizmet listesini internet kapalıyken aç | "Yüklenemedi" ve "Tekrar dene" | ✅ 10.12 web — Türkçe bağlantı mesajı + Tekrar dene |

### Prototipten eklenen özellikler (11.12.2026)

Aşağıdakiler Figma prototipine göre eklendi. Backend tarafı `npm run test:akis` ile (154 kontrol), ekranlar web'de
gerçek tıklamalarla denendi. Telefonda da bir kez denenmeli.

| # | Rol | Senaryo | Beklenen sonuç |
|---|---|---|---|
| 23 | Müşteri | Özet sayfasında motor saatini güncelle | Göstergede yeni saat, karnede yeni kayıt |
| 24 | Müşteri | Abonelik > Miço Standart > Bu pakete geç (4242 kartı) | "Paketiniz aktif", paket hakları ve karnede abonelik gideri |
| 25 | Müşteri | Paketteki bir kategoride "Paket hakkımdan kullan" ile talep aç | Hak kullanımı 1 artar; usta 0 ₺ teklif verince ödemesiz onay |
| 26 | Usta | İş sürerken "Yapılanlara ekle" ile 2 madde ekle, işi tamamla | Müşteride tikli liste; karnede maddeler, parçalar ve teknisyen notu |
| 27 | Müşteri | Tamamlanan işe 5 yıldız ver | Usta profilinde ve Genel Bakış'ta puan görünür |
| 28 | Yönetici | Yönetici numarasıyla giriş, Emirler > Ustası yok > usta ata | Usta bildirim alır, talep "Usta kabulü bekleniyor" olur |
| 29 | Yönetici | Yönetim > Usta ekle, yeni numarayla giriş yap | Usta akışı açılır |
| 30 | Yönetici | Panel > Bakım önceliklendirme raporu | Tekneler gecikme durumuna göre sıralı |
| 31 | Müşteri | Karne > PDF raporunu oluştur | Telefonda PDF paylaşımı, web'de yazdır penceresi |
| 32 | Müşteri | Paket dışı bir hizmette "Aboneliğime ekle" | Aylık ücret artar, hizmet paket haklarında "ek hizmet" olarak görünür |
| 33 | Yönetici | Emirler > + Yeni servis emri (müşteri, tekne, kategori, usta) | Müşteriye bildirim, seçilen ustaya atama |
| 34 | Yönetici | Yönetim > Ustalar > İş ata | Teklif verilmemiş talepler listelenir, dokununca ustaya atanır |

### Koşum sırasında bulunan ve düzeltilen hatalar (10.12.2026)

| Senaryo | Hata | Düzeltme |
|---|---|---|
| 8 | Tekne düzenlenip geri dönülünce karne ve talep formu eski bilgiyi gösteriyordu (telefonda da) | Ekrana dönülünce veri yenileniyor (`useOdaktaYenile`) |
| 12 | Web'de profil adı kaydedilmiyordu (`onEndEditing` tarayıcıda tetiklenmiyor) | Alandan çıkınca kaydetme `onBlur` ile yapılıyor |
| 19 | Müşteri, ustanın notunu ancak ekranı aşağı çekip yenileyince görüyordu | İş sürerken detay 2,5 sn'de bir sessizce yenileniyor |
| Web | Tarayıcıda sayfa yenilenince her seferinde ana sayfaya dönülüyordu | Web çıktısı tek sayfa uygulama (`single`), oturum yüklenene kadar yönlendirme bekliyor |
| Web | Onay pencereleri (silme, talep alındı) tarayıcıda hiç açılmıyordu | `Uyari` yardımcısı: telefonda Alert, web'de tarayıcı pencereleri |

## Kullanılabilirlik testi (SUS)

Hedef: 10 test kullanıcısının en az %80'i ana görevi (tekne ekle → keşif talebi oluştur → işi takip et) yardımsız
tamamlamalı; SUS puanı en az 70.

1. Görev: "Teknenizi ekleyin ve elektrik arızası için keşif talebi oluşturun." Süreyi ve takılma noktalarını not edin.
2. Görev bitince SUS anketinin 10 maddesini doldurtun (1-5 puan).
3. SUS puanı: tek maddeler için (puan − 1), çift maddeler için (5 − puan) toplanır, toplam 2,5 ile çarpılır.
