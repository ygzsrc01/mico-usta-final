// KVKK aydınlatma metni (6698 sayılı Kanun md. 10 ve Aydınlatma Yükümlülüğünün Yerine Getirilmesinde Uyulacak
// Usul ve Esaslar Hakkında Tebliğ, RG 10.03.2018/30356).
//
// TASLAKTIR: Köşeli parantezli [ ... ] alanlar Miço Usta'nın gerçek bilgileriyle doldurulmalı ve metin yayına
// alınmadan önce şirketin hukuk danışmanına onaylatılmalıdır. Metin uygulamanın içinde durur; internet olmadan da
// okunabilir. Değiştirildiğinde SURUM ve GUNCELLEME_TARIHI güncellenir.

export const KVKK_SURUM = "1.0-taslak";
export const KVKK_GUNCELLEME_TARIHI = "10 Aralık 2026";

export type KvkkBolum = { baslik: string; paragraflar?: string[]; maddeler?: string[] };

export const KVKK_BASLIK = "Kişisel Verilerin İşlenmesine İlişkin Aydınlatma Metni";

export const KVKK_BOLUMLER: KvkkBolum[] = [
  {
    baslik: "1. Veri sorumlusu",
    paragraflar: [
      "Miço Usta mobil uygulaması (\"Uygulama\") aracılığıyla işlenen kişisel verileriniz bakımından veri sorumlusu " +
        "[ŞİRKET UNVANI] (\"Miço Usta\"), [MERSİS NO], [ADRES] adresinde mukimdir. " +
        "Kişisel verileriniz 6698 sayılı Kişisel Verilerin Korunması Kanunu (\"KVKK\") ve ilgili mevzuata uygun olarak işlenir.",
    ],
  },
  {
    baslik: "2. Hangi kişisel verilerinizi işliyoruz?",
    maddeler: [
      "Kimlik ve iletişim: ad soyad, cep telefonu numarası, e-posta adresi (girerseniz).",
      "Hesap ve güvenlik: kullanıcı rolü, giriş için gönderilen tek kullanımlık kodun kayıtları, oturum bilgileri, işlem zamanları.",
      "Tekne bilgileri: tekne adı, markası, modeli, üretim yılı, boyu, fotoğrafı; motor saati, servis geçmişi ve gider kayıtları.",
      "Hizmet talebi: seçtiğiniz hizmet ve marina, randevu günü, konum notu, sorun açıklaması, yüklediğiniz fotoğraflar, teklif ve iş süreci kayıtları.",
      "Konum: \"Bana yakın marinalar\" özelliğini kullandığınızda cihazınızın anlık konumu. Konum yalnız cihazınızda mesafe hesaplamak için kullanılır, sunucuya gönderilmez.",
      "Tercihler: bildirim tercihleri ve bildirim dili.",
    ],
    paragraflar: [
      "Uygulama özel nitelikli kişisel veri (sağlık, biyometrik veri vb.) talep etmez. Lütfen sorun açıklamalarına ve fotoğraflara bu tür bilgiler eklemeyin.",
    ],
  },
  {
    baslik: "3. Kişisel verilerinizi hangi amaçlarla işliyoruz?",
    maddeler: [
      "Üyelik oluşturma, telefon numaranızı doğrulama ve hesabınızın güvenliğini sağlama,",
      "Tekne bakım ve teknik servis taleplerinizi almak, uygun ustayı atamak, keşif, teklif, randevu ve iş süreçlerini yürütmek,",
      "Talebinizin durumu hakkında uygulama içi bildirim ve (tercihinize bağlı olarak) SMS ile bilgilendirme yapmak,",
      "Tekne karnenizi (motor saati, servis geçmişi, giderler) tutmak ve size göstermek,",
      "Sorununuzu tarif ettiğinizde uygun hizmet kategorisini önermek,",
      "Hizmet kalitesini ölçmek, şikâyet ve talepleri yanıtlamak, hukuki yükümlülükleri yerine getirmek ve olası uyuşmazlıklarda hakları korumak.",
    ],
  },
  {
    baslik: "4. Hukuki sebepler ve toplama yöntemi",
    paragraflar: [
      "Kişisel verileriniz; Uygulama'ya girdiğiniz bilgiler, yüklediğiniz fotoğraflar ve hizmet süreci boyunca usta ile " +
        "operasyon ekibinin oluşturduğu kayıtlar aracılığıyla elektronik ortamda, otomatik yollarla toplanır.",
      "Verileriniz KVKK md. 5/2 kapsamında; (c) bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması " +
        "(hizmet talebinin alınması ve yerine getirilmesi), (ç) veri sorumlusunun hukuki yükümlülüğünü yerine getirmesi, " +
        "(e) bir hakkın tesisi, kullanılması veya korunması ve (f) temel hak ve özgürlüklerinize zarar vermemek kaydıyla " +
        "meşru menfaatlerimiz (hizmet güvenliği ve kalitesi) hukuki sebeplerine dayanılarak işlenir.",
    ],
  },
  {
    baslik: "5. Kişisel verileriniz kimlere ve hangi amaçla aktarılır?",
    maddeler: [
      "Talebinize atanan ustaya: hizmetin yerine getirilmesi için adınız, tekne ve marina bilgisi, randevu günü, sorun açıklaması ve fotoğraflar.",
      "Hizmet sağlayıcılarımıza (veri işleyen sıfatıyla): SMS gönderimi için SMS hizmet sağlayıcısına telefon numaranız ve mesaj içeriği; verilerin saklandığı sunucu ve barındırma hizmeti sağlayıcısına.",
      "Yetkili kamu kurum ve kuruluşlarına: kanunen yetkili olmaları ve talep etmeleri hâlinde.",
    ],
    paragraflar: [
      "Yurt dışına aktarım: \"Kategori öner\" özelliği yapay zekâ hizmetiyle çalıştırıldığında, yazdığınız sorun açıklaması " +
        "(adınız veya telefonunuz olmadan) yurt dışında bulunan yapay zekâ hizmet sağlayıcısına iletilir. Bu aktarım KVKK md. 9 " +
        "ve Kişisel Verilerin Yurt Dışına Aktarılmasına İlişkin Usul ve Esaslar Hakkında Yönetmelik'te öngörülen uygun " +
        "güvencelerden biri [ör. standart sözleşme] sağlanarak yapılır. [Yapay zekâ kullanılmıyorsa bu paragraf kaldırılır.]",
    ],
  },
  {
    baslik: "6. Saklama süresi",
    paragraflar: [
      "Kişisel verileriniz, işlenme amacının gerektirdiği süre ve ilgili mevzuatta öngörülen zamanaşımı ile saklama süreleri " +
        "boyunca saklanır; süre sona erdiğinde silinir, yok edilir veya anonim hâle getirilir. [Ayrıntılı süreler, " +
        "kişisel veri saklama ve imha politikasında belirtilir.]",
    ],
  },
  {
    baslik: "7. KVKK madde 11 kapsamındaki haklarınız",
    paragraflar: ["Miço Usta'ya başvurarak;"],
    maddeler: [
      "Kişisel verilerinizin işlenip işlenmediğini öğrenme,",
      "İşlenmişse buna ilişkin bilgi talep etme,",
      "İşlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını öğrenme,",
      "Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,",
      "Eksik veya yanlış işlenmişse düzeltilmesini isteme,",
      "KVKK md. 7'de öngörülen şartlar çerçevesinde silinmesini veya yok edilmesini isteme,",
      "Düzeltme, silme ve yok etme işlemlerinin verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme,",
      "İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme,",
      "Kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz.",
    ],
  },
  {
    baslik: "8. Başvuru",
    paragraflar: [
      "Haklarınıza ilişkin taleplerinizi, Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ'e uygun olarak " +
        "[KVKK BAŞVURU E-POSTASI] adresine kayıtlı telefon numaranızı belirterek ya da [ADRES] adresine yazılı olarak " +
        "iletebilirsiniz. Başvurunuz en geç otuz gün içinde ücretsiz olarak sonuçlandırılır.",
    ],
  },
];
