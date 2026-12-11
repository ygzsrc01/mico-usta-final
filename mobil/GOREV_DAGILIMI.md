# Miço Usta Mobil — Görev Dağılımı

İstanbul Gedik Üniversitesi · MFK420 · Danışman: Dr. Öğr. Üyesi Burcu Bektaş Güneş
Ekip: Taylan Polat Bulut · Yağız Sarıca · Fatma Merve Şengün

Temel: Ön sunum v7'deki dağılım (slayt 10) korunur, mevcut backend gerçeğine göre netleştirilir.

> **Güncelleme (10.12.2026):** Danışman yönlendirmesiyle canlı .NET API yerine projeye özel bir backend yazıldı
> (Node.js + Express + PostgreSQL, depo: `mico-usta-backend`). Aşağıda "backend hazırdır" denen yerler bu tarihten
> önceki durumu anlatır. Sunumdaki "Node.js REST API" ifadesi artık gerçek durumla örtüşüyor.

## Kişi bazlı sorumluluk

### Taylan Polat Bulut — Mobil arayüz
- Expo ekranları ve rol akışları (tekne sahibi, usta)
- Müşteri: Keşfet, Hizmetler, İşlerim, Teknelerim, Profil ekranları
- Usta: işler, takvim, fiyat girme, statü ilerletme, fotoğraflı log, profil
- Ortak bileşenler (kart, liste, boş durum), tema uyumu

### Yağız Sarıca — Analiz, API entegrasyonu, test
- Proje iskeleti (Expo, navigasyon, tema) ve klasör yapısı
- API istemcisi, kimlik doğrulama (telefon + OTP, Google, refresh token), rol yönlendirmesi
- Talep, teklif ve ödeme akışının API tarafı; dosya yükleme (imzalı adres)
- Gereksinim analizi, test senaryoları (20 uçtan uca senaryo), SUS kullanılabilirlik testi

### Fatma Merve Şengün — Tasarım, bildirim, ödeme, doküman
- UI/UX tasarımı (Figma Make prototipi) ve ekranların prototiple uyumu
- Bildirim kutusu ve bildirim tercihleri; cihaz push bildirimi (backend desteği netleşince)
- Ödeme ekranları: keşif ve hizmet bedeli, kayıtlı kartlar, 3D Secure dönüşü
- Dokümantasyon: tez raporu, kaynakça, KVKK metni, sunum

## Haftalık plan (14 hafta, 2 haftalık sprint)

| Hafta | Aşama | Taylan | Yağız | Fatma Merve |
|---|---|---|---|---|
| 1–2 | Analiz ve gereksinim | Ekran envanteri | Gereksinim, API incelemesi | Figma gözden geçirme |
| 3–4 | Tasarım + iskelet | Ortak bileşenler | Expo iskeleti, API istemcisi | Figma ekranlarının tamamlanması |
| 5–6 | Giriş ve rol yönetimi | Giriş ekranları | OTP/Google giriş, token yenileme | Giriş akışı tasarımı, KVKK metni |
| 7–8 | Tekne karnesi, talep, teklif | Müşteri ekranları | Talep/teklif/onay API bağlantıları | Teklif ekranları tasarım denetimi |
| 9–10 | Usta görevleri, foto rapor | Usta ekranları | Dosya yükleme, statü/log API | Rapor bölümleri |
| 11–12 | Ödeme, bildirim, AI asistan | Asistan ekranı | Ödeme akışı entegrasyonu | Ödeme ekranları, bildirim |
| 13 | Test ve düzeltme | Hata düzeltme | Test senaryoları, SUS | Kullanıcı testi organizasyonu |
| 14 | Rapor ve sunum | Demo hazırlığı | Demo akışı | Tez raporu, final sunum |

## Çalışma kuralları
- `main`'e doğrudan commit yok; dal adları `feature/…`, `bugfix/…`, `chore/…`, PR ile birleşir.
- Ortak dosyalara (`src/theme`, `src/lib/api`) Yağız dokunur; değişiklik ihtiyacı ona iletilir.
- Her sprint sonunda kısa demo ve görev tahtası güncellemesi.

## Sunum ile gerçek durum arasında netleşmesi gerekenler
- ~~Sunum "Node.js REST API" diyor; mevcut backend **.NET (ASP.NET Core) + PostgreSQL**.~~ Çözüldü: kendi Node.js backend'imiz kuruldu.
- Sunum **5 rol** (Tekne Sahibi, Usta, OPS, CRM, Admin) diyor; backend'de **3 rol** var (Customer, Technician, Admin). OPS ve CRM mobilde kapsam dışı olabilir.
- Yağız'ın slayttaki "API, veritabanı" işi, backend hazır olduğu için "API entegrasyonu" olarak yorumlandı.
- "Expo Push" için backend'de karşılık yok (cihaz jetonu ucu yok). "AI asistanı": kategori önerisi kendi backend'de var
  (anahtar kelime eşleştirmesi, isteğe bağlı Claude), sesli not ve servis raporu taslağı yok.
- Canlı mesajlaşma sunumda yok, brifte vardı; kapsam kararı bekliyor.
