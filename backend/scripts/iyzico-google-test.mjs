// Telefon + şifre kaydı/girişi, şifre kilidi, usta başvurusu, iyzico (gerçek kart akışı, sandbox), Google ile giriş ve telefon kuralı için uçtan uca test.
//
// Kullanım (backend ayrı terminalde çalışırken; .env'de iyzico anahtarları ve ODEME_MODU=iyzico olmalı):
//   API=http://localhost:3000 node scripts/iyzico-google-test.mjs
// iyzico ödeme sayfasında gerçek ödeme yapılmaz: ödemenin başlatıldığı ve ödenmemiş geri çağrının teklifi ONAYLAMADIĞI doğrulanır.
// iyzico modu kapalıysa o bölüm atlanır. Gereksinimler: uctan-uca-test.mjs ile aynı (03_ornek_veri.sql kullanıcıları).

const API = (process.env.API || "http://localhost:3000").replace(/\/$/, "");
const MUSTERI = process.env.TEST_MUSTERI || "+905000000001";
const USTA = process.env.TEST_USTA || "+905000000002";
const YONETICI = process.env.TEST_YONETICI || "+905000000003";

let gecen = 0, kalan = 0;
const kontrol = (kosul, ad, ek = "") => {
  if (kosul) { gecen++; console.log(`  ✓ ${ad}`); } else { kalan++; console.log(`  ✗ ${ad} ${ek}`); }
};
const bolum = (ad) => console.log(`\n▸ ${ad}`);

async function api(yontem, yol, token, govde) {
  const yanit = await fetch(`${API}${yol}`, {
    method: yontem,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
  const json = await yanit.json().catch(() => null);
  return { durum: yanit.status, ...(json ?? {}) };
}

async function girisYap(telefon) {
  for (;;) {
    const istek = await api("POST", "/api/auth/otp/request", null, { phone: telefon });
    if (istek.durum === 429) { await new Promise((r) => setTimeout(r, 61_000)); continue; }
    if (!istek.success) throw new Error(`OTP istenemedi (${telefon}): ${istek.error?.message}`);
    if (!istek.data.devCode) throw new Error("devCode gelmedi: NODE_ENV=production olmamalı.");
    const d = await api("POST", "/api/auth/otp/verify", null, { phone: telefon, code: istek.data.devCode });
    if (!d.success) throw new Error(`Giriş yapılamadı: ${d.error?.message}`);
    return d.data;
  }
}

const gunEkle = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d);
};

async function main() {
  console.log(`Miço Usta · iyzico, Google ve telefon testi · ${API}`);

  bolum("Telefon kuralı (yalnız 05XXXXXXXXX)");
  for (const kotu of ["05321", "0532123456", "053212345678", "0432 123 45 67", "abc", "+447700900123", ""]) {
    const r = await api("POST", "/api/auth/otp/request", null, { phone: kotu });
    kontrol(r.durum === 400 && /11 hane/.test(r.error?.message ?? ""), `geçersiz numara reddedilir: "${kotu}"`);
  }
  const bicimler = ["05000000004", "5000000004", "+90 500 000 00 04", "0 (500) 000-00-04"];
  const sonuclar = [];
  for (const b of bicimler) {
    let r = await api("POST", "/api/auth/otp/request", null, { phone: b });
    if (r.durum === 429) { await new Promise((x) => setTimeout(x, 61_000)); r = await api("POST", "/api/auth/otp/request", null, { phone: b }); }
    sonuclar.push(r.durum);
  }
  kontrol(sonuclar.every((s) => s === 200 || s === 429), `farklı yazımlar kabul edilir (${sonuclar.join(", ")})`);
  const kodGecersiz = await api("POST", "/api/auth/otp/verify", null, { phone: "05000000004", code: "12345" });
  kontrol(kodGecersiz.durum === 400, "5 haneli kod reddedilir");

  bolum("Rol seçimli giriş (expectedRole)");
  let r;
  const kodAl = async (tel) => {
    for (;;) {
      const r = await api("POST", "/api/auth/otp/request", null, { phone: tel });
      if (r.durum === 429) { await new Promise((x) => setTimeout(x, 8000)); continue; }
      return r.data.devCode;
    }
  };
  const dogrula = async (tel, rol) => api("POST", "/api/auth/otp/verify", null, { phone: tel, code: await kodAl(tel), expectedRole: rol });
  const musteriJetonu = (await dogrula(MUSTERI.replace("+90", "0"), "Customer")).data?.accessToken ?? null;
  const rastgele = () => "0599" + String(Math.floor(Math.random() * 1e7)).padStart(7, "0");
  const yeniUsta = rastgele();
  const yeniMusteri = rastgele();
  r = await dogrula(yeniUsta, "Admin");
  kontrol(r.durum === 403, "kayıtsız numara yönetici olarak giremez (403)");
  r = await dogrula(USTA.replace("+90", "0"), "Customer");
  kontrol(r.durum === 403 && /Usta/.test(r.error?.message ?? ""), "usta numarası tekne sahibi olarak giremez (403)");
  r = await dogrula(USTA.replace("+90", "0"), "Technician");
  kontrol(r.success && r.data.user.role === "Technician" && r.data.user.approvalStatus === "Approved", "kayıtlı usta numarası usta olarak girer (onaylı)");
  r = await dogrula(yeniMusteri, "Customer");
  kontrol(r.success && r.data.user.role === "Customer", "yeni numara tekne sahibi olarak hesap açar");
  r = await dogrula(yeniMusteri, "Technician");
  kontrol(r.durum === 403 && /tekne sahibi hesabı/.test(r.error?.message ?? ""), "tekne sahibi numarası usta olarak giremez (403)");

  bolum("Usta başvurusu ve yönetici onayı");
  r = await dogrula(yeniUsta, "Technician");
  kontrol(r.success && r.data.user.role === "Technician" && r.data.user.approvalStatus === "Pending", "yeni numara \"Usta\" ile onay bekleyen usta olarak açılır");
  const aday = r.data;
  let d = await api("GET", "/api/users/me", aday.accessToken);
  kontrol(d.data?.approvalStatus === "Pending", "profilde başvuru durumu Pending görünür");
  d = await api("GET", "/api/users/me/technician-application", aday.accessToken);
  kontrol(d.success && d.data.submitted === false, "başvuru henüz gönderilmemiş");
  const kategoriler = (await api("GET", "/api/categories", aday.accessToken)).data ?? [];
  kontrol(kategoriler.length >= 5, "kategori listesi alınır (" + kategoriler.length + ")");
  const gecerli = { fullName: "Deneme Usta", experienceYears: 8, city: "İstanbul", about: "Dizel motor ve elektrik.", categoryIds: [kategoriler[0].id, kategoriler[1].id] };
  d = await api("POST", "/api/users/me/technician-application", aday.accessToken, { ...gecerli, fullName: "Tek" });
  kontrol(d.durum === 400, "ad soyad eksikse başvuru reddedilir");
  d = await api("POST", "/api/users/me/technician-application", aday.accessToken, { ...gecerli, categoryIds: [] });
  kontrol(d.durum === 400, "uzmanlık alanı seçilmezse reddedilir");
  d = await api("POST", "/api/users/me/technician-application", aday.accessToken, { ...gecerli, experienceYears: -1 });
  kontrol(d.durum === 400, "geçersiz deneyim yılı reddedilir");
  d = await api("POST", "/api/users/me/technician-application", aday.accessToken, { ...gecerli, cvAssetId: "00000000-0000-0000-0000-000000000000" });
  kontrol(d.durum === 400, "olmayan CV dosyası reddedilir");
  // CV: PDF yükleme
  const yuk = await api("POST", "/api/assets/upload-url", aday.accessToken, { purpose: "TechnicianCv", contentType: "application/pdf", fileName: "cv.pdf" });
  kontrol(yuk.success, "CV için PDF yükleme adresi verilir");
  const put = await fetch(API + yuk.data.uploadUrl, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: Buffer.from("%PDF-1.4 test") });
  kontrol(put.ok, "PDF yüklenir");
  const onay = await api("POST", "/api/assets/" + yuk.data.assetId + "/confirm", aday.accessToken, {});
  kontrol(onay.success, "CV yüklemesi onaylanır");
  const pdfBaska = await api("POST", "/api/assets/upload-url", aday.accessToken, { purpose: "BoatPhoto", contentType: "application/pdf" });
  kontrol(pdfBaska.durum === 400, "PDF yalnız CV amacıyla yüklenebilir");
  d = await api("POST", "/api/users/me/technician-application", aday.accessToken, { ...gecerli, cvAssetId: yuk.data.assetId });
  kontrol(d.durum === 201 && d.data.submitted && d.data.approvalStatus === "Pending" && d.data.categoryIds.length === 2 && !!d.data.cvUrl, "başvuru kaydedilir (deneyim, alanlar, CV)");
  const yonetici = await girisYap(YONETICI);
  d = await api("GET", "/api/admin/technicians", yonetici.accessToken);
  kontrol(d.success && !d.data.some((x) => x.id === aday.user.id), "onaysız usta atama listesinde görünmez");
  d = await api("GET", "/api/admin/technicians/all", yonetici.accessToken);
  const kayit = d.data?.find((x) => x.id === aday.user.id);
  kontrol(kayit?.approvalStatus === "Pending" && kayit.experienceYears === 8 && !!kayit.cvUrl, "yönetici başvuruyu deneyim ve CV ile görür");
  d = await api("GET", "/api/notifications", yonetici.accessToken);
  kontrol(JSON.stringify(d.data ?? "").includes("Yeni usta başvurusu"), "yöneticiye \"Yeni usta başvurusu\" bildirimi gider");
  d = await api("POST", "/api/admin/technicians/" + aday.user.id + "/approval", yonetici.accessToken, { approve: false });
  kontrol(d.durum === 400, "gerekçesiz reddetme olmaz");
  d = await api("POST", "/api/admin/technicians/" + aday.user.id + "/approval", yonetici.accessToken, { approve: false, note: "Belgeler eksik" });
  kontrol(d.success && d.data.approvalStatus === "Rejected", "yönetici gerekçeyle reddeder");
  d = await api("GET", "/api/users/me/technician-application", aday.accessToken);
  kontrol(d.data?.approvalStatus === "Rejected" && d.data.approvalNote === "Belgeler eksik", "usta ret gerekçesini görür");
  d = await api("POST", "/api/users/me/technician-application", aday.accessToken, gecerli);
  kontrol(d.durum === 201 && d.data.approvalStatus === "Pending", "reddedilen usta yeniden başvurabilir");
  d = await api("POST", "/api/admin/technicians/" + aday.user.id + "/approval", yonetici.accessToken, { approve: true });
  kontrol(d.success && d.data.approvalStatus === "Approved", "yönetici onaylar");
  d = await api("GET", "/api/admin/technicians", yonetici.accessToken);
  kontrol(d.data?.some((x) => x.id === aday.user.id), "onaylanan usta atama listesine girer");
  d = await api("POST", "/api/users/me/technician-application", aday.accessToken, gecerli);
  kontrol(d.durum === 409, "onaylı usta yeniden başvuramaz");
  d = await api("GET", "/api/notifications", aday.accessToken);
  kontrol(JSON.stringify(d.data ?? "").includes("Başvurunuz onaylandı"), "usta onay bildirimini alır");
  d = await api("GET", "/api/users/me/technician-application", musteriJetonu ?? "x");
  kontrol(d.durum === 403 || d.durum === 401, "başvuru ucu yalnız usta rolüne açık");

  bolum("Şifreli kayıt ve giriş");
  const kayitNo = rastgele();
  const yeniKayit = { role: "Customer", fullName: "Deneme Kullanıcı", phone: kayitNo, email: `deneme${Date.now()}@ornek.com`, password: "Deneme123" };
  d = await api("POST", "/api/auth/register", null, { ...yeniKayit, fullName: "Tek" });
  kontrol(d.durum === 400, "ad soyad eksikse kayıt reddedilir");
  d = await api("POST", "/api/auth/register", null, { ...yeniKayit, password: "kisa1" });
  kontrol(d.durum === 400 && /8 karakter/.test(d.error?.message ?? ""), "kısa şifre reddedilir");
  d = await api("POST", "/api/auth/register", null, { ...yeniKayit, password: "sadeceharfler" });
  kontrol(d.durum === 400, "rakamsız şifre reddedilir");
  d = await api("POST", "/api/auth/register", null, { ...yeniKayit, email: "gecersiz" });
  kontrol(d.durum === 400, "geçersiz e-posta reddedilir");
  d = await api("POST", "/api/auth/register", null, { ...yeniKayit, role: "Admin" });
  kontrol(d.durum === 400, "yönetici olarak kayıt olunamaz");
  d = await api("POST", "/api/auth/register", null, { ...yeniKayit, phone: MUSTERI.replace("+90", "0") });
  kontrol(d.durum === 409, "kayıtlı numarayla yeniden kayıt olunamaz (409)");
  d = await api("POST", "/api/auth/register", null, yeniKayit);
  kontrol(d.success && !!d.data.devCode, "kayıt formu kabul edilir, SMS kodu gönderilir");
  const kayitKodu = d.data.devCode;
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: yeniKayit.password });
  kontrol(d.durum === 401, "kod doğrulanmadan hesap açılmaz (giriş 401)");
  d = await api("POST", "/api/auth/register/verify", null, { phone: kayitNo, code: kayitKodu === "000000" ? "111111" : "000000" });
  kontrol(d.durum === 400, "yanlış kodla kayıt tamamlanmaz");
  d = await api("POST", "/api/auth/register/verify", null, { phone: kayitNo, code: kayitKodu });
  kontrol(d.durum === 201 && d.data.user.role === "Customer" && d.data.user.fullName === "Deneme Kullanıcı", "doğru kodla hesap açılır ve oturum verilir");
  d = await api("GET", "/api/users/me", d.data.accessToken);
  kontrol(d.data?.fullName === "Deneme Kullanıcı" && d.data.email === yeniKayit.email && d.data.phoneNumber === "+90" + kayitNo.slice(1), "profilde ad, e-posta ve telefon görünür");
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: yeniKayit.password, expectedRole: "Customer" });
  kontrol(d.success && d.data.user.role === "Customer", "telefon + şifre ile giriş yapılır");
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: yeniKayit.password, expectedRole: "Technician" });
  kontrol(d.durum === 403, "yanlış rol seçilirse giriş reddedilir");
  d = await api("POST", "/api/auth/register", null, { ...yeniKayit, fullName: "Başka Kişi", email: yeniKayit.email, phone: rastgele() });
  kontrol(d.durum === 409 && /e-posta/i.test(d.error?.message ?? ""), "aynı e-posta ikinci hesapta kullanılamaz");

  bolum("Şifre kilidi (5 yanlış deneme → 2 dakika)");
  for (let i = 1; i <= 4; i++) {
    d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: "Yanlis123" });
    kontrol(d.durum === 401 && d.error?.attemptsLeft === 5 - i, `${i}. yanlış deneme: ${5 - i} hak kaldı`);
  }
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: "Yanlis123" });
  kontrol(d.durum === 429 && d.error?.retryAfterSeconds > 100 && d.error.retryAfterSeconds <= 120, "5. yanlış denemede hesap 2 dakika kilitlenir");
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: yeniKayit.password });
  kontrol(d.durum === 429, "kilitliyken doğru şifre de kabul edilmez");
  d = await api("POST", "/api/auth/login", null, { phone: MUSTERI.replace("+90", "0"), password: "Yanlis123" });
  kontrol(d.durum !== 429, "kilit yalnız o hesabı etkiler");

  bolum("Şifremi unuttum ve şifresiz eski hesaplar");
  const eskiNo = rastgele();
  await dogrula(eskiNo, "Customer"); // eski yöntemle (test ortamında OTP_ILE_GIRIS=true gerekir) açılmış şifresiz hesap
  d = await api("POST", "/api/auth/login", null, { phone: eskiNo, password: "Herhangi123" });
  kontrol(d.durum === 409 && d.error?.code === "NO_PASSWORD", "şifresiz eski hesap için \"şifre belirleyin\" yanıtı döner");
  const kodSifre = await kodAl(kayitNo);
  d = await api("POST", "/api/auth/password/reset", null, { phone: kayitNo, code: kodSifre, newPassword: "kisa" });
  kontrol(d.durum === 400, "zayıf yeni şifre reddedilir");
  const kodSifre2 = await kodAl(kayitNo);
  d = await api("POST", "/api/auth/password/reset", null, { phone: kayitNo, code: kodSifre2, newPassword: "YeniSifre456" });
  kontrol(d.success && d.data.user.role === "Customer", "SMS koduyla yeni şifre belirlenir (kilit de kalkar)");
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: "YeniSifre456" });
  kontrol(d.success, "yeni şifreyle giriş yapılır");
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: yeniKayit.password });
  kontrol(d.durum === 401, "eski şifre artık geçmez");
  d = await api("POST", "/api/auth/password/reset", null, { phone: rastgele(), code: "123456", newPassword: "YeniSifre456" });
  kontrol(d.durum === 404, "kayıtsız numara için şifre sıfırlanamaz");

  bolum("Profilden şifre değiştirme");
  const oturumum = (await api("POST", "/api/auth/login", null, { phone: kayitNo, password: "YeniSifre456" })).data;
  d = await api("POST", "/api/users/me/password", oturumum.accessToken, { currentPassword: "Yanlis123", newPassword: "Degisti789A" });
  kontrol(d.durum === 401 && d.error?.attemptsLeft === 4, "mevcut şifre yanlışsa değiştirilemez");
  d = await api("POST", "/api/users/me/password", oturumum.accessToken, { currentPassword: "YeniSifre456", newPassword: "zayif" });
  kontrol(d.durum === 400, "zayıf yeni şifre reddedilir");
  d = await api("POST", "/api/users/me/password", oturumum.accessToken, { currentPassword: "YeniSifre456", newPassword: "Degisti789A" });
  kontrol(d.success, "doğru mevcut şifreyle değiştirilir");
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: "Degisti789A" });
  kontrol(d.success, "yeni şifreyle giriş yapılır (değiştirme sonrası)");
  d = await api("POST", "/api/auth/login", null, { phone: kayitNo, password: "YeniSifre456" });
  kontrol(d.durum === 401, "eski şifre artık geçmez (değiştirme sonrası)");
  d = await api("POST", "/api/users/me/password", null, { currentPassword: "a", newPassword: "Degisti789A" });
  kontrol(d.durum === 401, "oturumsuz şifre değiştirilemez");

  bolum("Usta kaydı (şifreli)");
  const ustaKayit = rastgele();
  d = await api("POST", "/api/auth/register", null, { role: "Technician", fullName: "Kerem Deniz", phone: ustaKayit, email: "", password: "UstaSifre789" });
  kontrol(d.success, "usta kaydı e-postasız da kabul edilir");
  d = await api("POST", "/api/auth/register/verify", null, { phone: ustaKayit, code: d.data.devCode });
  kontrol(d.durum === 201 && d.data.user.role === "Technician" && d.data.user.approvalStatus === "Pending", "usta hesabı onay bekleyen olarak açılır");
  d = await api("POST", "/api/auth/login", null, { phone: ustaKayit, password: "UstaSifre789", expectedRole: "Technician" });
  kontrol(d.success && d.data.user.approvalStatus === "Pending", "usta şifreyle girer (başvuru formu onay bekler)");

  bolum("Google ile giriş");
  r = await api("POST", "/api/auth/google", null, {});
  kontrol([400, 503].includes(r.durum), `jeton olmadan reddedilir (${r.durum})`);
  r = await api("POST", "/api/auth/google", null, { idToken: "sahte.jeton.degeri" });
  kontrol([401, 503].includes(r.durum), `sahte jeton reddedilir (${r.durum})`);

  bolum("iyzico kart ödemesi");
  const fiyat = await api("GET", "/api/pricing");
  if (fiyat.data?.paymentMode !== "iyzico") {
    console.log(`  – atlandı: ödeme modu "${fiyat.data?.paymentMode}" (iyzico için ODEME_MODU=iyzico ve anahtarlar gerekir)`);
  } else {
    const [mo, uo, yo] = [await girisYap(MUSTERI), await girisYap(USTA), await girisYap(YONETICI)];
    const [m, u, y] = [mo.accessToken, uo.accessToken, yo.accessToken];
    const marinaId = ((await api("GET", "/api/marinas")).data ?? [])[0]?.id;
    const kategori = ((await api("GET", "/api/categories")).data ?? [])[0];
    const tekne = await api("POST", "/api/boats", m, { name: "TEST iyzico Teknesi", manufacturer: "Beneteau", model: "Antares 9", productionYear: 2020, lengthInMeters: 9.2, isPrimary: false });
    const s = await api("POST", "/api/requests", m, { serviceCategoryId: kategori.id, boatId: tekne.data.id, marinaId, appointmentDate: gunEkle(2), appointmentSlot: null, locationNote: "TEST", customerNote: "TEST iyzico", isPriority: false, attachmentAssetIds: [] });
    const talepId = s.data?.serviceRequestId;
    kontrol(Boolean(talepId), "talep açıldı");
    const ustalar = (await api("GET", "/api/admin/technicians", y)).data ?? [];
    const usta = ustalar.find((x) => x.phoneNumber === USTA) ?? ustalar[0];
    await api("POST", `/api/admin/requests/${talepId}/assign`, y, { technicianId: usta.id });
    await api("POST", `/api/requests/${talepId}/assignment/accept`, u);

    r = await api("POST", `/api/requests/${talepId}/payment/iyzico`, m, { returnUrl: "micousta://odeme" });
    kontrol(r.durum === 409, "teklif yokken ödeme başlatılamaz (409)");
    await api("POST", `/api/requests/${talepId}/quote`, u, { amount: 5000, note: "TEST" });

    kontrol((await api("POST", `/api/requests/${talepId}/quote/approve`, m)).durum === 402, "ödemesiz onay engellenir (402)");
    kontrol((await api("POST", `/api/requests/${talepId}/payment/demo`, m, { cardHolder: "TEST", cardNumber: "4242424242424242", expiry: "12/30", cvc: "123" })).durum === 400, "iyzico modunda demo kart kapalı (400)");
    kontrol((await api("POST", `/api/requests/${talepId}/payment/iyzico`, u, { returnUrl: "micousta://odeme" })).durum === 403, "usta ödeme başlatamaz (403)");

    r = await api("POST", `/api/requests/${talepId}/payment/iyzico`, m, { returnUrl: "micousta://odeme" });
    kontrol(r.durum === 201 && /^https:\/\//.test(r.data?.paymentPageUrl ?? ""), "ödeme başlatıldı, iyzico sayfa adresi döndü", JSON.stringify(r.error ?? ""));
    const pid = r.data?.paymentId;
    const sayfa = await fetch(r.data.paymentPageUrl, { redirect: "follow" }).catch(() => null);
    kontrol(Boolean(sayfa && sayfa.ok), "iyzico ödeme sayfası açılıyor");

    // Ödenmemiş geri çağrı: ödeme başarısız sayılır, teklif onaylanmaz.
    const cb = await fetch(`${API}/api/payments/iyzico/callback?pid=${pid}`);
    const html = await cb.text();
    kontrol(cb.status === 200 && /tamamlanamadı/.test(html), "ödenmemiş geri çağrı: \"ödeme tamamlanamadı\"");
    kontrol(/durum=basarisiz/.test(html), "uygulamaya dönüş bağlantısı başarısız durumunu taşır");
    const detay = (await api("GET", `/api/requests/${talepId}`, m)).data;
    kontrol(detay.status === "Quoted", `teklif onaylanmadı (durum: ${detay.status})`);
    kontrol((await fetch(`${API}/api/payments/iyzico/callback?pid=gecersiz`)).status === 400, "geçersiz ödeme kimliği 400");
    kontrol(!/micousta:\/\//.test(await (await fetch(`${API}/api/payments/iyzico/callback?pid=00000000-0000-0000-0000-000000000000`)).text()), "bilinmeyen ödeme kaydı yönlendirme içermez");
    r = await api("POST", `/api/requests/${talepId}/payment/iyzico`, m, { returnUrl: "https://kotu.example/" });
    const sayfa2 = await fetch(`${API}/api/payments/iyzico/callback?pid=${r.data?.paymentId}`).then((x) => x.text());
    kontrol(!/kotu\.example/.test(sayfa2), "uygulama dışı dönüş adresi yok sayılır (açık yönlendirme yok)");
  }

  console.log(`\nSonuç: ${gecen} geçti, ${kalan} kaldı.`);
  if (kalan > 0) process.exit(1);
}

main().catch((e) => {
  console.error("\nTest durdu:", e.message);
  process.exit(1);
});
