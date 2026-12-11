// Uçtan uca akış testi: çalışan backend'e gerçek istekler atar ve devir raporunun 16-17. maddelerini doğrular.
//
// Kullanım (backend ayrı terminalde çalışırken):
//   npm run test:akis
//   API=http://192.168.1.102:3000 npm run test:akis      (Windows PowerShell: $env:API="..."; npm run test:akis)
//
// Gereksinimler: sql/03_ornek_veri.sql'deki test kullanıcıları ve en az bir marina, NODE_ENV production olmamalı
// (OTP kodu yanıtta devCode olarak döner). Test kendi oluşturduğu kayıtlara "TEST" adını verir.

const API = (process.env.API || "http://localhost:3000").replace(/\/$/, "");
const MUSTERI = process.env.TEST_MUSTERI || "+905000000001";
const USTA = process.env.TEST_USTA || "+905000000002";
const YONETICI = process.env.TEST_YONETICI || "+905000000003";

// İsteğe bağlı sahte Expo Push sunucusu: PUSH_SAHTE=4555 verilirse bu porttan gelen push isteklerini toplar.
import http from "node:http";
let PUSH_SAHTE = null;
if (process.env.PUSH_SAHTE) {
  const gelenler = [];
  const sunucu = http.createServer((istek, yanit) => {
    let govde = "";
    istek.on("data", (p) => (govde += p));
    istek.on("end", () => {
      const mesajlar = JSON.parse(govde || "[]");
      gelenler.push(...mesajlar);
      yanit.writeHead(200, { "Content-Type": "application/json" });
      yanit.end(JSON.stringify({ data: mesajlar.map(() => ({ status: "ok", id: "test-bilet" })) }));
    });
  });
  sunucu.listen(Number(process.env.PUSH_SAHTE));
  sunucu.unref();
  PUSH_SAHTE = {
    gelenler,
    async bekle(kosul, ms = 8000) {
      const son = Date.now() + ms;
      while (Date.now() < son) {
        const b = gelenler.find(kosul);
        if (b) return b;
        await new Promise((r) => setTimeout(r, 250));
      }
      return null;
    },
  };
}

let gecen = 0;
let kalan = 0;
const kontrol = (kosul, ad, ayrinti = "") => {
  if (kosul) {
    gecen++;
    console.log(`  ✓ ${ad}`);
  } else {
    kalan++;
    console.log(`  ✗ ${ad} ${ayrinti}`);
  }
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
  const istek = await api("POST", "/api/auth/otp/request", null, { phone: telefon });
  if (!istek.success) {
    // 60 sn içinde tekrar istenmişse bekle
    if (istek.durum === 429) {
      await new Promise((r) => setTimeout(r, 61_000));
      return girisYap(telefon);
    }
    throw new Error(`OTP istenemedi (${telefon}): ${istek.error?.message}`);
  }
  if (!istek.data.devCode) throw new Error("devCode gelmedi: NODE_ENV=production olmamalı.");
  const dogrula = await api("POST", "/api/auth/otp/verify", null, { phone: telefon, code: istek.data.devCode });
  if (!dogrula.success) throw new Error(`Giriş yapılamadı: ${dogrula.error?.message}`);
  return dogrula.data;
}

// 1x1 piksel JPEG
const KUCUK_JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

async function fotoYukle(token, amac) {
  const adres = await api("POST", "/api/assets/upload-url", token, { purpose: amac, contentType: "image/jpeg", fileName: "test.jpg" });
  if (!adres.success) throw new Error(`Yükleme adresi alınamadı: ${adres.error?.message}`);
  const hedef = adres.data;
  const yukle = await fetch(`${API}${hedef.uploadUrl}`, { method: hedef.httpMethod, headers: hedef.requiredHeaders, body: KUCUK_JPEG });
  if (!yukle.ok) throw new Error(`PUT başarısız: ${yukle.status}`);
  const onay = await api("POST", `/api/assets/${hedef.assetId}/confirm`, token, { width: 1, height: 1 });
  if (!onay.success) throw new Error(`Onay başarısız: ${onay.error?.message}`);
  return { assetId: hedef.assetId, url: onay.data.url };
}

const gunEkle = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d);
};

async function talepAc(m, tekneId, marinaId, kategoriId, gun, ek = []) {
  const s = await api("POST", "/api/requests", m, {
    serviceCategoryId: kategoriId,
    boatId: tekneId,
    marinaId,
    appointmentDate: gun,
    appointmentSlot: null,
    locationNote: "TEST iskele B",
    customerNote: "TEST motor titriyor",
    isPriority: false,
    attachmentAssetIds: ek,
  });
  if (!s.success) throw new Error(`Talep açılamadı: ${s.error?.message}`);
  return s.data.serviceRequestId;
}

async function main() {
  console.log(`Miço Usta uçtan uca test · ${API}`);

  bolum("Giriş (OTP)");
  const [mo, uo, yo] = [await girisYap(MUSTERI), await girisYap(USTA), await girisYap(YONETICI)];
  kontrol(mo.user.role === "Customer", "müşteri girişi");
  kontrol(uo.user.role === "Technician", "usta girişi", `(rol: ${uo.user.role}; npm run kullanici-rolu ile Technician yapın)`);
  kontrol(yo.user.role === "Admin", "yönetici girişi", `(rol: ${yo.user.role})`);
  const [m, u, y] = [mo.accessToken, uo.accessToken, yo.accessToken];

  bolum("Katalog, marina, abonelik, fiyat");
  const kategoriler = (await api("GET", "/api/categories")).data ?? [];
  const marinalar = (await api("GET", "/api/marinas")).data ?? [];
  kontrol(kategoriler.length > 0, `kategoriler (${kategoriler.length})`);
  kontrol(marinalar.length > 0, `marinalar (${marinalar.length})`);
  const paketler = await api("GET", "/api/subscription-plans");
  kontrol(paketler.success && Array.isArray(paketler.data), `abonelik planları 404 vermiyor (${paketler.data?.length ?? 0} plan)`);
  if (paketler.data?.[0]) {
    const detay = await api("GET", `/api/subscription-plans/${paketler.data[0].slug}`);
    kontrol(detay.success && Array.isArray(detay.data.allowances), "abonelik planı detayı");
  }
  kontrol((await api("GET", "/api/pricing")).success, "keşif bedeli (/api/pricing)");

  bolum("16.2 Kategori Öner");
  const oneri = await api("POST", "/api/assistant/category-suggestions", m, { description: "Motorum rölantide titriyor ve siyah duman atıyor", segment: "Marine" });
  kontrol(oneri.success && oneri.data.suggestions.length > 0, `öneri geldi: ${(oneri.data?.suggestions ?? []).map((s) => `${s.name} %${Math.round(s.confidence * 100)}`).join(", ")}`);
  const oneri2 = await api("POST", "/api/assistant/category-suggestions", m, { description: "aküm bitti marş basmıyor", segment: "Marine" });
  kontrol(oneri2.success && oneri2.data.suggestions.length > 0, `ikinci öneri: ${(oneri2.data?.suggestions ?? []).map((s) => s.name).join(", ")}`);
  kontrol((await api("POST", "/api/assistant/category-suggestions", u, { description: "motor arızası" })).durum === 403, "usta öneri ucunu kullanamaz (403)");

  bolum("17.4 Fotoğraf yükleme + tekne fotoğrafı");
  const tekneFoto = await fotoYukle(m, "BoatPhoto");
  kontrol(Boolean(tekneFoto.assetId), "fotoğraf yüklendi ve onaylandı");
  const fotoYaniti = await fetch(tekneFoto.url);
  kontrol(fotoYaniti.ok && fotoYaniti.headers.get("content-type")?.includes("image"), "fotoğraf adresi açılıyor");
  const tekne = await api("POST", "/api/boats", m, { name: "TEST Teknesi", manufacturer: "Beneteau", model: "Antares 9", productionYear: 2020, lengthInMeters: 9.2, isPrimary: false, photoAssetId: tekneFoto.assetId });
  kontrol(tekne.success && tekne.data.photoAssetId === tekneFoto.assetId && Boolean(tekne.data.photoUrl), "tekne fotoğraflı oluşturuldu");
  const sahteImza = await fetch(`${API}/api/assets/${tekneFoto.assetId}/upload?exp=9999999999999&sig=00`, { method: "PUT", body: KUCUK_JPEG });
  kontrol(sahteImza.status === 403, "geçersiz imzayla yükleme reddedilir (403)");

  const tekneId = tekne.data.id;
  const marinaId = marinalar[0].id;
  const kategori = kategoriler.find((k) => /makine|motor/i.test(k.name)) ?? kategoriler[0];

  bolum("Talep oluşturma + 16.1 bildirim");
  const okunmamisOnce = (await api("GET", "/api/notifications/unread-count", m)).data.count;
  const ek = await fotoYukle(m, "RequestAttachment");
  const yarin = gunEkle(1);
  const talepId = await talepAc(m, tekneId, marinaId, kategori.id, yarin, [ek.assetId]);
  kontrol(Boolean(talepId), "talep oluşturuldu");
  const okunmamisSonra = (await api("GET", "/api/notifications/unread-count", m)).data.count;
  kontrol(okunmamisSonra === okunmamisOnce + 1, `okunmamış sayacı arttı (${okunmamisOnce} → ${okunmamisSonra})`);
  const bildirimler = (await api("GET", "/api/notifications?pageSize=50", m)).data.items;
  const ilkBildirim = bildirimler.find((b) => b.serviceRequestId === talepId);
  kontrol(ilkBildirim?.type === "RequestCreated", "\"Talebiniz alındı\" bildirimi talebe bağlı");
  kontrol((await api("GET", "/api/notifications?pageSize=50", y)).data.items.some((b) => b.serviceRequestId === talepId), "operasyon ekibine yeni talep bildirimi");
  const tekOkundu = await api("POST", `/api/notifications/${ilkBildirim.id}/read`, m);
  kontrol(tekOkundu.success && tekOkundu.data.readAt && tekOkundu.data.serviceRequestId === talepId, "tek bildirim okundu yapıldı");
  kontrol((await api("GET", "/api/notifications/unread-count", m)).data.count === okunmamisSonra - 1, "okundu sonrası sayaç azaldı");

  let d = (await api("GET", `/api/requests/${talepId}`, m)).data;
  kontrol(d.appointmentDate === yarin, `randevu günü "YYYY-MM-DD" (${d.appointmentDate})`);
  kontrol(d.attachments.length === 1, "talep fotoğrafı detayda görünüyor");
  kontrol(d.customerNote === "TEST motor titriyor" && d.locationNote === "TEST iskele B", "müşteri ve konum notu");

  bolum("16.5 Takvim");
  const [yy, aa] = yarin.split("-").map(Number);
  const takvim = await api("GET", `/api/requests/calendar?year=${yy}&month=${aa}`, m);
  kontrol(takvim.success && takvim.data.some((t) => t.id === talepId && t.appointmentDate === yarin), "talep müşteri takviminde doğru günde");
  const baskaAy = await api("GET", `/api/requests/calendar?year=${yy + 1}&month=${aa}`, m);
  kontrol(baskaAy.success && !baskaAy.data.some((t) => t.id === talepId), "başka ayda görünmüyor");
  kontrol((await api("GET", "/api/requests/calendar?year=abc&month=13", m)).durum === 400, "geçersiz ay 400");

  bolum("16.4 Randevu değişikliği ve iptali");
  const yeniGun = gunEkle(3);
  let r = await api("POST", `/api/requests/${talepId}/appointment-change`, m, { appointmentDate: yeniGun, appointmentSlot: null, reason: "TEST o gün yokum" });
  kontrol(r.success && r.data.pendingAppointmentChange?.requestedAppointmentDate === yeniGun, "değişiklik isteği oluşturuldu");
  kontrol(r.data?.appointmentDate === yarin, "randevu yönetici onayına kadar değişmedi");
  r = await api("POST", `/api/requests/${talepId}/appointment-change`, m, { appointmentDate: gunEkle(4), reason: null });
  kontrol(r.durum === 409, "ikinci bekleyen istek engellendi (409)");
  r = await api("DELETE", `/api/requests/${talepId}/appointment-change`, m);
  kontrol(r.success && r.data.pendingAppointmentChange === null, "istek geri çekildi (iptal)");
  r = await api("POST", `/api/requests/${talepId}/appointment-change`, m, { appointmentDate: yarin });
  kontrol(r.durum === 400, "mevcut günle aynı gün reddedilir (400)");
  r = await api("POST", `/api/requests/${talepId}/appointment-change`, m, { appointmentDate: "2020-01-01" });
  kontrol(r.durum === 400, "geçmiş gün reddedilir (400)");
  await api("POST", `/api/requests/${talepId}/appointment-change`, m, { appointmentDate: yeniGun, reason: "TEST" });
  const bekleyenler = (await api("GET", "/api/admin/appointment-changes", y)).data ?? [];
  const bekleyen = bekleyenler.find((b) => b.serviceRequestId === talepId);
  kontrol(Boolean(bekleyen), "yönetici bekleyen isteği görüyor");
  r = await api("POST", `/api/admin/appointment-changes/${bekleyen.id}/approve`, y, { note: null });
  kontrol(r.success, "yönetici onayladı");
  d = (await api("GET", `/api/requests/${talepId}`, m)).data;
  kontrol(d.appointmentDate === yeniGun && d.pendingAppointmentChange === null, `randevu güncellendi (${d.appointmentDate})`);
  kontrol((await api("GET", "/api/notifications?pageSize=50", m)).data.items.some((b) => b.type === "AppointmentChangeApproved" && b.serviceRequestId === talepId), "müşteriye \"randevunuz değiştirildi\" bildirimi");
  kontrol((await api("GET", "/api/admin/appointment-changes", m)).durum === 403, "müşteri yönetici ucuna giremez (403)");

  bolum("17.1 Usta ataması");
  const ustalar = (await api("GET", "/api/admin/technicians", y)).data ?? [];
  const usta = ustalar.find((x) => x.phoneNumber === USTA) ?? ustalar[0];
  kontrol(Boolean(usta), `aktif ustalar listelendi (${ustalar.length})`);
  kontrol((await api("GET", `/api/requests/${talepId}`, u)).durum === 404, "atanmamış usta işi göremez (404)");
  r = await api("POST", `/api/admin/requests/${talepId}/assign`, y, { technicianId: usta.id });
  kontrol(r.success, "yönetici ustayı atadı");
  let ud = (await api("GET", `/api/requests/${talepId}`, u)).data;
  kontrol(Boolean(ud?.assignmentPendingUntil), "usta işi görüyor, kabul/red bekliyor");
  kontrol((await api("GET", "/api/requests?scope=Active", u)).data.items.some((t) => t.id === talepId), "iş ustanın aktif listesinde");
  kontrol((await api("GET", `/api/requests/calendar?year=${yy}&month=${aa}`, u)).data.some((t) => t.id === talepId) || yeniGun.slice(0, 7) !== yarin.slice(0, 7), "iş ustanın takviminde");
  kontrol((await api("GET", "/api/notifications?pageSize=50", u)).data.items.some((b) => b.type === "TechnicianAssigned" && b.serviceRequestId === talepId), "ustaya atama bildirimi");
  kontrol((await api("GET", `/api/requests/${talepId}`, m)).data.assignedTechnicianName === null, "müşteri, kabul öncesi usta adını görmüyor");
  kontrol((await api("POST", `/api/requests/${talepId}/quote`, u, { amount: 1000 })).durum === 409, "kabul etmeden teklif verilemez (409)");

  r = await api("POST", `/api/requests/${talepId}/assignment/accept`, u);
  kontrol(r.success && r.data.assignmentPendingUntil === null, "usta atamayı kabul etti");
  d = (await api("GET", `/api/requests/${talepId}`, m)).data;
  kontrol(Boolean(d.assignedTechnicianName), `müşteri usta adını görüyor (${d.assignedTechnicianName})`);
  kontrol((await api("GET", "/api/notifications?pageSize=50", m)).data.items.some((b) => b.type === "AssignmentAccepted"), "müşteriye \"ustanız atandı\" bildirimi");

  bolum("17.1 Teklif → onay → başlat → günlük → tamamla");
  kontrol((await api("POST", `/api/requests/${talepId}/quote`, m, { amount: 1000 })).durum === 403, "müşteri teklif veremez (403)");
  const tespit = await fotoYukle(u, "JobLogPhoto");
  r = await api("POST", `/api/requests/${talepId}/quote`, u, { amount: 10000, note: "TEST keçe değişimi", assetIds: [tespit.assetId] });
  kontrol(r.success && r.data.status === "Quoted", "usta teklif verdi");
  d = (await api("GET", `/api/requests/${talepId}`, m)).data;
  kontrol(d.quotedAmount === 10000 && d.quotedTotalAmount === 12000, `müşteri teklifi görüyor (KDV hariç ${d.quotedAmount}, dahil ${d.quotedTotalAmount})`);
  kontrol(d.timeline.some((a) => a.logs.some((g) => g.assets.length === 1)), "tespit fotoğrafı süreçte görünüyor");
  kontrol((await api("GET", "/api/notifications?pageSize=50", m)).data.items.some((b) => b.type === "QuoteReceived"), "müşteriye teklif bildirimi");
  kontrol((await api("POST", `/api/requests/${talepId}/status`, u, { status: "Started" })).durum === 409, "onaysız iş başlatılamaz (409)");

  bolum("Demo kart ödemesi");
  const fiyat = await api("GET", "/api/pricing");
  const demoOdeme = fiyat.data?.paymentMode === "demo";
  if (demoOdeme) {
    kontrol((await api("POST", `/api/requests/${talepId}/quote/approve`, m)).durum === 402, "demo modunda ödemesiz onay engellenir (402)");
    const kart = (no, ekstra = {}) => ({ cardHolder: "TEST Kullanici", cardNumber: no, expiry: "12/30", cvc: "123", ...ekstra });
    r = await api("POST", `/api/requests/${talepId}/payment/demo`, m, kart("4111 1111 1111 1111"));
    kontrol(r.durum === 400 && /test kart/.test(r.error?.message ?? ""), "gerçek kart numarası reddedilir, kaydedilmez");
    r = await api("POST", `/api/requests/${talepId}/payment/demo`, m, kart("4242 4242 4242 4241"));
    kontrol(r.durum === 400, "geçersiz kart numarası (Luhn) reddedilir");
    r = await api("POST", `/api/requests/${talepId}/payment/demo`, m, kart("4242424242424242", { expiry: "01/20" }));
    kontrol(r.durum === 400, "geçmiş son kullanma tarihi reddedilir");
    r = await api("POST", `/api/requests/${talepId}/payment/demo`, m, kart("4000 0000 0000 0002"));
    kontrol(r.success && r.data.payment.status === "Failed" && r.data.request === null, "reddedilen kart: ödeme başarısız, teklif onaylanmadı");
    kontrol((await api("GET", `/api/requests/${talepId}`, m)).data.status === "Quoted", "red sonrası talep hâlâ \"Teklif verildi\"");
    r = await api("POST", `/api/requests/${talepId}/payment/demo`, m, kart("4000 0000 0000 3220"));
    kontrol(r.success && r.data.payment.status === "RequiresAction" && /123456/.test(r.data.requiresAction?.hint ?? ""), "3D Secure kartı doğrulama ister");
    const odemeId = r.data.payment.id;
    r = await api("POST", `/api/requests/${talepId}/payment/demo/${odemeId}/confirm`, m, { code: "000000" });
    kontrol(r.durum === 400 && /Kalan deneme: 2/.test(r.error?.message ?? ""), "hatalı 3D Secure kodu reddedilir, deneme hakkı azalır");
    kontrol((await api("POST", `/api/requests/${talepId}/payment/demo/${odemeId}/confirm`, u, { code: "123456" })).durum === 403, "usta ödeme yapamaz (403)");
    r = await api("POST", `/api/requests/${talepId}/payment/demo/${odemeId}/confirm`, m, { code: "123456" });
    kontrol(r.success && r.data.payment.status === "Succeeded" && r.data.request?.status === "Approved", "doğru kodla ödeme alındı ve teklif onaylandı");
    d = r.data.request;
    kontrol(d.payment?.cardLast4 === "3220" && d.payment?.amount === 12000 && d.payment?.isDemo === true, `detayda ödeme: ${d.payment?.amount} ₺ · ${d.payment?.cardBrand} •••• ${d.payment?.cardLast4} (demo)`);
    kontrol((await api("POST", `/api/requests/${talepId}/payment/demo`, m, kart("4242424242424242"))).durum === 409, "aynı teklif ikinci kez ödenemez (409)");
  } else {
    r = await api("POST", `/api/requests/${talepId}/quote/approve`, m);
    kontrol(r.success && r.data.status === "Approved", "müşteri teklifi onayladı (ödemesiz mod)");
  }
  kontrol((await api("GET", "/api/notifications?pageSize=50", u)).data.items.some((b) => b.type === "QuoteApproved"), "ustaya onay bildirimi");
  r = await api("POST", `/api/requests/${talepId}/appointment-change`, m, { appointmentDate: gunEkle(5) });
  kontrol(r.success, "onaylı işte de randevu değişikliği istenebilir");
  await api("DELETE", `/api/requests/${talepId}/appointment-change`, m);

  r = await api("POST", `/api/requests/${talepId}/status`, u, { status: "Started", note: null, assetIds: [] });
  kontrol(r.success && r.data.status === "Started", "usta işi başlattı");
  r = await api("POST", `/api/requests/${talepId}/appointment-change`, m, { appointmentDate: gunEkle(6) });
  kontrol(r.durum === 409, "başlamış işte randevu değiştirilemez (409)");

  const gunlukFoto = await fotoYukle(u, "JobLogPhoto");
  r = await api("POST", `/api/requests/${talepId}/logs`, u, { text: "TEST karina raspası bitti", assetIds: [gunlukFoto.assetId], isInternal: false });
  kontrol(r.success, "fotoğraflı ilerleme notu eklendi");
  r = await api("POST", `/api/requests/${talepId}/logs`, u, { text: "TEST dahili not", assetIds: [], isInternal: true });
  kontrol(r.success, "dahili not eklendi");
  d = (await api("GET", `/api/requests/${talepId}`, m)).data;
  const tumGunlukler = d.timeline.flatMap((a) => a.logs);
  kontrol(tumGunlukler.some((g) => g.description === "TEST karina raspası bitti" && g.assets.length === 1), "müşteri ilerleme notunu fotoğrafıyla görüyor");
  kontrol(!tumGunlukler.some((g) => g.description === "TEST dahili not"), "müşteri dahili notu görmüyor");
  kontrol((await api("GET", `/api/requests/${talepId}`, u)).data.timeline.flatMap((a) => a.logs).some((g) => g.description === "TEST dahili not"), "usta dahili notu görüyor");

  kontrol((await api("POST", `/api/requests/${talepId}/status`, u, { status: "Completed", report: { workSummary: "" } })).durum === 400, "rapor özeti olmadan tamamlanamaz (400)");
  r = await api("POST", `/api/requests/${talepId}/status`, u, {
    status: "Completed",
    note: null,
    assetIds: [],
    engineHours: 1250,
    report: { workSummary: "TEST şaft keçesi değiştirildi", parts: ["Şaft keçesi", "Rulman 6205"], recommendations: "100 saat sonra kontrol" },
  });
  kontrol(r.success && r.data.status === "Completed", "usta işi tamamladı");
  kontrol((await api("GET", "/api/requests?scope=Past", m)).data.items.some((t) => t.id === talepId), "iş müşterinin geçmiş işlerinde");
  const servis = (await api("GET", `/api/boats/${tekneId}/service-records`, m)).data.items;
  kontrol(servis.some((s) => s.source === "MicoUsta" && s.parts.length === 2 && s.engineHours === 1250), "tekne karnesine servis kaydı eklendi");
  kontrol((await api("GET", `/api/boats/${tekneId}/expenses`, m)).data.items.some((g) => g.source === "MicoUsta" && g.amount === 12000), "tekne karnesine gider eklendi");
  kontrol((await api("GET", `/api/boats/${tekneId}`, m)).data.engineHours?.hours === 1250, "motor saati güncellendi");
  d = (await api("GET", `/api/requests/${talepId}`, m)).data;
  kontrol(
    JSON.stringify(d.timeline.map((a) => a.status)) === JSON.stringify(["Requested", "Requested", "Quoted", "Approved", "Started", "Completed"]),
    `zaman çizelgesi: ${d.timeline.map((a) => a.status).join(" → ")}`,
  );
  kontrol((await api("GET", "/api/notifications?pageSize=50", m)).data.items.some((b) => b.type === "JobCompleted"), "müşteriye \"işiniz tamamlandı\" bildirimi");

  bolum("Geri çekme, red, atama reddi");
  const t2 = await talepAc(m, tekneId, marinaId, kategori.id, gunEkle(2));
  r = await api("POST", `/api/requests/${t2}/withdraw`, m, { reason: "TEST arıza düzeldi" });
  kontrol(r.success && r.data.status === "Cancelled" && /arıza düzeldi/.test(r.data.cancellationReason ?? ""), "talep geri çekildi");
  kontrol(!(await api("GET", `/api/requests/calendar?year=${yy}&month=${aa}`, m)).data.some((t) => t.id === t2), "iptal edilen talep takvimde görünmüyor");

  const t3 = await talepAc(m, tekneId, marinaId, kategori.id, gunEkle(2));
  await api("POST", `/api/admin/requests/${t3}/assign`, y, { technicianId: usta.id });
  kontrol((await api("POST", `/api/requests/${t3}/assignment/decline`, u, { reason: "" })).durum === 400, "nedensiz red engellendi (400)");
  r = await api("POST", `/api/requests/${t3}/assignment/decline`, u, { reason: "TEST o gün başka marinadayım" });
  kontrol(r.success, "usta atamayı reddetti");
  kontrol((await api("GET", `/api/requests/${t3}`, u)).durum === 404, "reddeden usta işi artık görmüyor");
  kontrol((await api("GET", "/api/notifications?pageSize=50", y)).data.items.some((b) => b.type === "AssignmentDeclined" && b.serviceRequestId === t3), "yöneticiye red bildirimi");

  await api("POST", `/api/admin/requests/${t3}/assign`, y, { technicianId: usta.id });
  await api("POST", `/api/requests/${t3}/assignment/accept`, u);
  await api("POST", `/api/requests/${t3}/quote`, u, { amount: 5000, note: null, assetIds: [] });
  r = await api("POST", `/api/requests/${t3}/quote/reject`, m, { reason: "TEST bütçemin üzerinde" });
  kontrol(r.success && r.data.status === "Cancelled" && r.data.quotedTotalAmount === null, "müşteri teklifi reddetti, talep iptal");
  kontrol((await api("GET", "/api/notifications?pageSize=50", u)).data.items.some((b) => b.type === "QuoteRejected"), "ustaya red bildirimi");

  bolum("Push bildirim: cihaz kaydı");
  kontrol((await api("POST", "/api/devices/push-token", m, { token: "rastgele-yazi", platform: "android" })).durum === 400, "geçersiz jeton reddedilir");
  const jeton = `ExponentPushToken[TEST${Date.now()}]`;
  r = await api("POST", "/api/devices/push-token", m, { token: jeton, platform: "android", deviceName: "TEST Pixel" });
  kontrol(r.success && r.data.registered, "müşteri cihazı kaydedildi");
  if (PUSH_SAHTE) {
    PUSH_SAHTE.gelenler.length = 0;
    const t4 = await talepAc(m, tekneId, marinaId, kategori.id, gunEkle(3));
    const push = await PUSH_SAHTE.bekle((x) => x.to === jeton && x.data?.serviceRequestId === t4);
    kontrol(Boolean(push), `talep oluşunca telefona push gitti: "${push?.title}"`);
    kontrol(push?.channelId === "varsayilan" && typeof push?.badge === "number", "push: Android kanalı ve rozet sayısı var");
    const profil = (await api("GET", "/api/users/me", m)).data;
    await api("PUT", "/api/users/me", m, { ...profil, pushNotificationsEnabled: false });
    PUSH_SAHTE.gelenler.length = 0;
    const t5 = await talepAc(m, tekneId, marinaId, kategori.id, gunEkle(3)); // müşteriye "Talebiniz alındı" bildirimi üretir
    const bildirimVar = (await api("GET", "/api/notifications?pageSize=50", m)).data.items.some((b) => b.serviceRequestId === t5);
    await new Promise((r) => setTimeout(r, 4500));
    kontrol(bildirimVar && !PUSH_SAHTE.gelenler.some((x) => x.to === jeton), "push tercihi kapalıyken uygulama içi bildirim oluşur ama telefona push gitmez");
    await api("PUT", "/api/users/me", m, { ...profil, pushNotificationsEnabled: true });
    await api("POST", `/api/requests/${t4}/withdraw`, m, { reason: "TEST" });
    await api("POST", `/api/requests/${t5}/withdraw`, m, { reason: "TEST" });
  } else {
    console.log("  (push gönderimi atlandı: backend'i EXPO_PUSH_URL=http://localhost:4555/push ile başlatıp PUSH_SAHTE=4555 verin)");
  }
  r = await api("DELETE", "/api/devices/push-token", m, { token: jeton });
  kontrol(r.success && r.data.registered === false, "çıkışta cihaz kaydı silindi");

  bolum("Erişim kontrolü");
  kontrol((await api("GET", "/api/requests/00000000-0000-0000-0000-000000000000", m)).durum === 404, "olmayan talep 404");
  kontrol((await api("GET", `/api/requests/${talepId}`, null)).durum === 401, "oturumsuz istek 401");
  kontrol((await api("POST", `/api/requests/${talepId}/withdraw`, m)).durum === 409, "tamamlanmış iş geri çekilemez (409)");

  bolum("Değerlendirme (usta puanı)");
  kontrol((await api("POST", `/api/requests/${talepId}/rating`, m, { rating: 6 })).durum === 400, "1-5 dışı puan reddedilir (400)");
  r = await api("POST", `/api/requests/${talepId}/rating`, m, { rating: 5, comment: "TEST çok iyi" });
  kontrol(r.success && r.data.rating?.rating === 5, "tamamlanan iş 5 yıldızla değerlendirildi");
  kontrol((await api("POST", `/api/requests/${talepId}/rating`, m, { rating: 4 })).durum === 409, "ikinci değerlendirme reddedilir (409)");
  r = await api("GET", "/api/overview/technician", u);
  kontrol(r.success && r.data.rating !== null && r.data.completedTotal >= 1, `usta genel bakış: puan ${r.data?.rating}, biten ${r.data?.completedTotal}`);
  kontrol((await api("GET", "/api/overview/technician", m)).durum === 403, "müşteri usta özetini göremez (403)");

  bolum("Tekne kimlik alanları");
  r = await api("PUT", `/api/boats/${tekneId}`, m, { name: "TEST Teknesi", manufacturer: "Beneteau", model: "Antares 9", productionYear: 2020, lengthInMeters: 9.2, isPrimary: true, boatType: "Motor Yacht", hullNumber: "TEST123", registryPort: "İstanbul", engineManufacturer: "Volvo Penta", engineModel: "D4", homeMarinaId: marinaId, berthNumber: "T-1" });
  kontrol(r.success && r.data.boatType === "Motor Yacht" && r.data.hullNumber === "TEST123" && Boolean(r.data.homeMarinaName) && r.data.engineManufacturer === "Volvo Penta", "tip, gövde no, motor ve marina kaydedildi");

  bolum("Abonelik (demo ödeme, paket hakkı)");
  const kartA = (no) => ({ planSlug: "mico-standart", cardHolder: "TEST KULLANICI", cardNumber: no, expiry: "12/30", cvc: "123" });
  kontrol((await api("GET", `/api/boats/${tekneId}/subscription`, m)).data === null, "başlangıçta abonelik yok");
  kontrol((await api("POST", `/api/boats/${tekneId}/subscription`, m, kartA("4111111111111111"))).durum === 400, "gerçek kart reddedilir (400)");
  kontrol((await api("POST", `/api/boats/${tekneId}/subscription`, m, kartA("4000000000000002"))).durum === 402, "banka reddi (402)");
  r = await api("POST", `/api/boats/${tekneId}/subscription`, m, kartA("4242424242424242"));
  kontrol(r.durum === 201 && r.data.plan.slug === "mico-standart" && r.data.allowances.length > 0, "pakete geçildi (Miço Standart)");
  kontrol((await api("POST", `/api/boats/${tekneId}/subscription`, m, kartA("4242424242424242"))).durum === 409, "aynı pakete ikinci kez geçilemez (409)");
  const hakKat = r.data.allowances.find((h) => h.serviceCategoryId && !h.isUnlimited);
  const hakYok = kategoriler.find((k) => !r.data.allowances.some((h) => h.serviceCategoryId === k.id));
  if (hakYok) {
    kontrol((await api("POST", "/api/requests", m, { serviceCategoryId: hakYok.id, boatId: tekneId, marinaId, appointmentDate: gunEkle(3), useSubscription: true, attachmentAssetIds: [] })).durum === 409, "hakkı olmayan kategoride paketten talep reddedilir (409)");
  }
  r = await api("POST", "/api/requests", m, { serviceCategoryId: hakKat.serviceCategoryId, boatId: tekneId, marinaId, appointmentDate: gunEkle(3), useSubscription: true, attachmentAssetIds: [] });
  kontrol(r.durum === 201, "paket hakkından talep açıldı");
  const paketTalep = r.data.serviceRequestId;
  r = await api("GET", `/api/boats/${tekneId}/subscription`, m);
  kontrol(r.data.allowances.find((h) => h.id === hakKat.id).used === 1, "hak kullanımı 1 oldu");
  await api("POST", `/api/admin/requests/${paketTalep}/assign`, y, { technicianId: uo.user.id });
  await api("POST", `/api/requests/${paketTalep}/assignment/accept`, u);
  r = await api("POST", `/api/requests/${paketTalep}/quote`, u, { amount: 0, note: "TEST paket kapsamında" });
  kontrol(r.success, "paket işine 0 ₺ teklif verilebilir");
  kontrol((await api("POST", `/api/requests/${talepId}/quote`, u, { amount: 0 })).durum !== 200, "paketsiz işe 0 ₺ teklif verilemez");
  r = await api("POST", `/api/requests/${paketTalep}/quote/approve`, m);
  kontrol(r.success && r.data.status === "Approved" && r.data.subscriptionAllowanceName === hakKat.name, "paket kapsamı ödemesiz onaylandı");
  const ab = (await api("GET", `/api/boats/${tekneId}/expenses`, m)).data.items.filter((g) => g.category === "Subscription");
  kontrol(ab.length === 1, "abonelik bedeli karneye gider olarak düştü");

  bolum("Yapılan işler");
  await api("POST", `/api/requests/${paketTalep}/status`, u, { status: "Started", note: null, assetIds: [] });
  r = await api("POST", `/api/requests/${paketTalep}/logs`, u, { text: "TEST yağ boşaltıldı", assetIds: [], isWorkItem: true });
  kontrol(r.success, "usta yapılan iş maddesi ekledi");
  await api("POST", `/api/requests/${paketTalep}/logs`, u, { text: "TEST filtre değişti", assetIds: [], isWorkItem: true });
  r = await api("GET", `/api/requests/${paketTalep}`, m);
  kontrol(r.data.workItems?.length === 2 && !r.data.timeline.some((a) => a.logs.some((l) => l.description === "TEST yağ boşaltıldı")), "müşteri 2 maddeyi görüyor; süreçte tekrar yok");
  kontrol((await api("POST", `/api/requests/${paketTalep}/logs`, m, { text: "x", isWorkItem: true })).durum === 403, "müşteri madde ekleyemez (403)");
  await api("POST", `/api/requests/${paketTalep}/status`, u, { status: "Completed", note: null, assetIds: [], report: { workSummary: "TEST paket bakımı", parts: [] } });
  const kayit = (await api("GET", `/api/boats/${tekneId}/service-records`, m)).data.items.find((k) => k.title && k.workItems?.length === 2);
  kontrol(Boolean(kayit), "maddeler servis kaydına (karne) kopyalandı");
  const hizmetler = (await api("GET", "/api/services?pageSize=100", m)).data.items;
  const ekHizmet = hizmetler.find((h) => !r.data?.allowances?.some?.((x) => x.serviceCategoryId === h.serviceCategoryId)) ?? hizmetler[0];
  const ekDetay = (await api("GET", `/api/services/${ekHizmet.slug}`, m)).data;
  kontrol(typeof ekDetay.subscriptionAddOnMonthlyPrice === "number" && typeof ekDetay.requiresInspection === "boolean", `hizmet detayı: keşif bayrağı ve ek ücret (+${ekDetay.subscriptionAddOnMonthlyPrice} ₺/ay)`);
  const onceki = (await api("GET", `/api/boats/${tekneId}/subscription`, m)).data.monthlyPrice;
  r = await api("POST", `/api/boats/${tekneId}/subscription/extras`, m, { serviceId: ekHizmet.id });
  kontrol(r.durum === 201 && r.data.monthlyPrice === onceki + ekDetay.subscriptionAddOnMonthlyPrice && r.data.allowances.some((h) => h.isExtra && h.quantity === 2), "hizmet aboneliğe eklendi, aylık ücret arttı");
  kontrol((await api("POST", `/api/boats/${tekneId}/subscription/extras`, m, { serviceId: ekHizmet.id })).durum === 409, "aynı hizmet ikinci kez eklenemez (409)");
  r = await api("POST", "/api/requests", m, { serviceCategoryId: ekHizmet.serviceCategoryId, boatId: tekneId, marinaId, appointmentDate: gunEkle(4), useSubscription: true, attachmentAssetIds: [] });
  kontrol(r.durum === 201, "eklenen hizmetin hakkından talep açıldı");
  kontrol((await api("GET", `/api/requests/${r.data.serviceRequestId}`, m)).data.subscriptionAllowanceName !== null, "talepte paket hakkı adı görünüyor");
  await api("POST", `/api/requests/${r.data.serviceRequestId}/withdraw`, m, { reason: "TEST" });
  kontrol((await api("DELETE", `/api/boats/${tekneId}/subscription`, m)).success, "abonelik iptal edildi");

  bolum("Yönetici: gösterge paneli, sistem yönetimi, raporlar");
  r = await api("GET", "/api/overview/admin", y);
  kontrol(r.success && r.data.boatCount >= 1 && Array.isArray(r.data.recentActivity), "gösterge paneli");
  kontrol((await api("GET", "/api/overview/admin", m)).durum === 403, "müşteri gösterge panelini göremez (403)");
  r = await api("POST", "/api/admin/services", y, { name: "TEST Pervane balansı", categoryId: kategori.id, basePrice: 4200, durationLabel: "3 saat", tags: ["pervane"] });
  kontrol(r.durum === 201 && r.data.basePrice === 4200, "hizmet eklendi");
  const hizmetId = r.data.id;
  r = await api("PUT", `/api/admin/services/${hizmetId}`, y, { name: "TEST Pervane balans ayarı", categoryId: kategori.id, basePrice: 4500, tags: [] });
  kontrol(r.success && r.data.basePrice === 4500, "hizmet düzenlendi");
  kontrol((await api("POST", `/api/admin/services/${hizmetId}/active`, y, { isActive: false })).success, "hizmet pasif yapıldı");
  kontrol((await api("POST", "/api/admin/services", m, { name: "x" })).durum === 403, "müşteri hizmet ekleyemez (403)");
  r = await api("POST", "/api/admin/requests", y, { customerId: mo.user.id, boatId: tekneId, serviceCategoryId: kategori.id, marinaId, appointmentDate: gunEkle(5), note: "TEST telefonla geldi", isPriority: true, technicianId: uo.user.id });
  kontrol(r.durum === 201, `yönetici müşteri adına servis emri açtı (${r.data?.code})`);
  const emir = (await api("GET", `/api/requests/${r.data.serviceRequestId}`, m)).data;
  kontrol(emir && emir.isPriority === true && emir.status === "Requested", "müşteri emri görüyor, acil işaretli");
  kontrol((await api("GET", `/api/requests/${r.data.serviceRequestId}`, u)).success, "seçilen ustaya atandı");
  kontrol((await api("POST", "/api/admin/requests", y, { customerId: uo.user.id, boatId: tekneId, serviceCategoryId: kategori.id, marinaId, appointmentDate: gunEkle(5) })).durum === 400, "başkasının teknesiyle emir açılamaz (400)");
  await api("POST", `/api/requests/${r.data.serviceRequestId}/withdraw`, m, { reason: "TEST" });
  const planlar = (await api("GET", "/api/admin/plans", y)).data;
  const plan = planlar.find((p) => p.slug === "mico-baslangic");
  r = await api("PUT", `/api/admin/plans/${plan.id}`, y, { name: plan.name, summary: plan.summary, monthlyPrice: 5600, priceNote: plan.priceNote, allowances: [{ id: plan.allowances[0].id, quantity: 3, unitLabel: "kez/yıl", isUnlimited: false }] });
  kontrol(r.success && r.data.monthlyPrice === 5600 && r.data.allowances[0].quantity === 3, "paket fiyatı ve hakkı güncellendi");
  await api("PUT", `/api/admin/plans/${plan.id}`, y, { name: plan.name, summary: plan.summary, monthlyPrice: plan.monthlyPrice, priceNote: plan.priceNote, allowances: [{ id: plan.allowances[0].id, quantity: plan.allowances[0].quantity, unitLabel: plan.allowances[0].unitLabel, isUnlimited: false }] });
  const yeniTel = `+90555${String(Date.now()).slice(-7)}`;
  r = await api("POST", "/api/admin/technicians", y, { fullName: "TEST Yeni Usta", phoneNumber: yeniTel, specialty: "Yelken", city: "Çeşme" });
  kontrol(r.durum === 201 && r.data.specialty === "Yelken", "usta eklendi");
  kontrol((await api("POST", "/api/admin/technicians", y, { fullName: "TEST Tekrar", phoneNumber: yeniTel })).durum === 409, "aynı numarayla ikinci kayıt reddedilir (409)");
  const yeniUsta = await girisYap(yeniTel);
  kontrol(yeniUsta.user.role === "Technician", "eklenen usta telefonla giriş yaptı");
  kontrol((await api("POST", `/api/admin/technicians/${r.data.id}/active`, y, { isActive: false })).success, "usta pasif yapıldı");
  r = await api("GET", "/api/admin/customers", y);
  kontrol(r.success && r.data.some((c) => c.boats.some((b) => b.id === tekneId)), "müşteriler ve tekneleri listelendi");
  for (const tur of ["aylik", "bakim", "segment", "gelir"]) {
    r = await api("GET", `/api/admin/reports/${tur}`, y);
    kontrol(r.success && r.data.title && Array.isArray(r.data.rows), `rapor: ${tur}`);
  }
  kontrol((await api("GET", "/api/admin/reports/yok", y)).durum === 404, "olmayan rapor 404");

  bolum("Usta profili");
  r = await api("PUT", "/api/users/me/technician-profile", u, { specialty: "Motor", city: "İstanbul", bio: "TEST", expertiseAreas: ["Motor"], certifications: ["TEST sertifika"], isAvailable: false });
  kontrol(r.success && r.data.isAvailable === false && r.data.certifications[0] === "TEST sertifika", "usta profilini güncelledi");
  await api("PUT", "/api/users/me/technician-profile", u, { isAvailable: true, expertiseAreas: [], certifications: [] });
  kontrol((await api("GET", "/api/users/me/technician-profile", m)).durum === 403, "müşteri usta profili ucunu kullanamaz (403)");

  bolum("Tümünü okundu yap");
  r = await api("POST", "/api/notifications/read-all", m);
  kontrol(r.success && (await api("GET", "/api/notifications/unread-count", m)).data.count === 0, "okunmamış sayacı 0");

  console.log(`\nSonuç: ${gecen} geçti, ${kalan} kaldı.`);
  console.log("Not: Test kayıtlarının adı \"TEST\" ile başlar. Temizlemek için tekneyi uygulamadan silebilirsiniz.");
  process.exitCode = kalan > 0 ? 1 : 0;
}

main().catch((e) => {
  console.error("\nTest durdu:", e.message);
  process.exitCode = 1;
});
