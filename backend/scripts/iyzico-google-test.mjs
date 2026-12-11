// iyzico (gerçek kart akışı, sandbox), Google ile giriş ve telefon kuralı için uçtan uca test.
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

  bolum("Google ile giriş");
  let r = await api("POST", "/api/auth/google", null, {});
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
