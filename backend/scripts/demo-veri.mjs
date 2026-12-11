// Sunum ve video için gerçekçi demo verisi: 3 tekne sahibi, 4 tekne, 4 usta, servis geçmişi, giderler ve
// farklı aşamalarda işler (yeni atandı, teklif bekliyor, devam ediyor, tamamlandı).
//
// Kullanım (backend çalışırken, boş ya da test veritabanında):
//   npm run demo:veri
// Gereksinim: NODE_ENV production olmamalı (OTP kodu yanıtta döner) ve sql/01-06 kurulu olmalı.
// Demo kayıtları yalnız aşağıdaki telefon numaralarına bağlıdır; ikinci kez çalıştırılırsa durur.
import "dotenv/config";
import pg from "pg";

const API = (process.env.API || "http://localhost:3000").replace(/\/$/, "");
const db = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const KISILER = [
  { tel: "+905321112233", ad: "Ahmet Yılmaz", rol: "Customer" },
  { tel: "+905423334455", ad: "Selin Kaya", rol: "Customer" },
  { tel: "+905055556677", ad: "Mehmet Demir", rol: "Customer" },
  { tel: "+905324445566", ad: "Kemal Arslan", rol: "Technician" },
  { tel: "+905427778899", ad: "Yusuf Tekin", rol: "Technician" },
  { tel: "+905052223344", ad: "Bülent Çelik", rol: "Technician" },
  { tel: "+905336667788", ad: "Orhan Şahin", rol: "Technician" },
  { tel: "+905000000003", ad: "Miço Operasyon", rol: "Admin" },
];

async function api(yontem, yol, token, govde) {
  const y = await fetch(`${API}${yol}`, {
    method: yontem,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
  const j = await y.json().catch(() => null);
  if (!j?.success) throw new Error(`${yontem} ${yol} → ${y.status} ${j?.error?.message ?? ""}`);
  return j.data;
}

async function giris(tel) {
  const i = await api("POST", "/api/auth/otp/request", null, { phone: tel });
  if (!i.devCode) throw new Error("devCode gelmedi: NODE_ENV=production olmamalı (ya da OTP_KODUNU_GOSTER=true).");
  return (await api("POST", "/api/auth/otp/verify", null, { phone: tel, code: i.devCode })).accessToken;
}

const gun = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d);
};

async function main() {
  console.log(`Miço Usta demo verisi · ${API}`);
  const var_mi = await db.query(
    `SELECT 1 FROM boats b JOIN users u ON u.id = b.user_id WHERE u.phone = '+905321112233' AND b.name = 'Mavi Rüzgar' AND b.is_active`,
  );
  if (var_mi.rows.length) {
    console.log("Demo verisi zaten kurulu (Ahmet Yılmaz · Mavi Rüzgar). Çıkılıyor.");
    return;
  }

  // 1) Kullanıcılar ve roller
  for (const k of KISILER) {
    await db.query(
      `INSERT INTO users (phone, full_name, role) VALUES ($1, $2, $3)
       ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name, role = EXCLUDED.role`,
      [k.tel, k.ad, k.rol],
    );
  }
  // Usta profilleri (sql/07 kuruluysa)
  const profiller = [
    ["+905324445566", "Motor Sistemleri", "İstanbul", "15 yıllık denizcilik deneyimi, Volvo Penta ve Yanmar sertifikalı teknisyen.", ["Volvo Penta Yetkili Teknisyen", "Yanmar Deniz Motorları", "İş Sağlığı ve Güvenliği"], ["Motor sistemleri", "Mekanik ve hidrolik", "Periyodik bakım", "Arıza tespiti"]],
    ["+905427778899", "Elektrik ve Elektronik", "İstanbul", "NMEA 2000 ve Garmin sertifikalı elektronik teknisyeni.", ["NMEA 2000 Kurulum", "Garmin Marine"], ["Elektrik", "Navigasyon", "Akü ve şarj"]],
    ["+905052223344", "Tekne Gövde ve Temizlik", "Bodrum", "Tekne gövde onarımı ve detaylı temizlik konusunda uzman.", ["Jelkot Onarımı"], ["Gövde", "Detaylı temizlik", "Tik güverte"]],
    ["+905336667788", "Su ve Sıhhi Tesisat", "İzmir", "Tekne iç tesisat ve klima sistemleri uzmanı.", ["Marin Klima Servisi"], ["Tesisat", "Klima", "Pompa"]],
  ];
  if ((await db.query(`SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'specialty'`)).rows.length) {
    for (const [tel, uzm, sehir, bio, sert, alan] of profiller) {
      await db.query(`UPDATE users SET specialty = $2, city = $3, bio = $4, certifications = $5, expertise_areas = $6 WHERE phone = $1`, [tel, uzm, sehir, bio, sert, alan]);
    }
  }
  const t = {};
  for (const k of KISILER) t[k.ad] = await giris(k.tel);
  console.log("✓ kullanıcılar");

  const marinalar = await api("GET", "/api/marinas", t["Ahmet Yılmaz"]);
  const marina = (ad) => (marinalar.items ?? marinalar).find((m) => m.name.toLocaleLowerCase("tr").includes(ad))?.id ?? (marinalar.items ?? marinalar)[0].id;
  const kategoriler = await api("GET", "/api/categories", t["Ahmet Yılmaz"]);
  const kategori = (ad) => kategoriler.find((c) => c.name.toLocaleLowerCase("tr").includes(ad))?.id ?? kategoriler[0].id;

  // 2) Tekneler
  const tekne = async (sahip, govde, saatler) => {
    const b = await api("POST", "/api/boats", t[sahip], govde);
    for (const s of saatler) await api("POST", `/api/boats/${b.id}/engine-hours`, t[sahip], { engineHours: s });
    return b.id;
  };
  const maviRuzgar = await tekne(
    "Ahmet Yılmaz",
    { name: "Mavi Rüzgar", manufacturer: "Azimut", model: "S6", productionYear: 2018, lengthInMeters: 18.5, boatType: "Motor Yacht", hullNumber: "AZI18S60001", registryPort: "İstanbul", engineManufacturer: "Volvo Penta", engineModel: "IPS 950", homeMarinaId: marina("kalamış"), berthNumber: "C-14", isPrimary: true },
    [1175, 1230, 1238, 1240],
  );
  const denizKizi = await tekne(
    "Selin Kaya",
    { name: "Deniz Kızı", manufacturer: "Beneteau", model: "Oceanis 45", productionYear: 2015, lengthInMeters: 13.9, boatType: "Sailing Yacht", hullNumber: "BEN15O45778", registryPort: "Bodrum", engineManufacturer: "Yanmar", engineModel: "4JH57", homeMarinaId: marina("milta"), berthNumber: "A-07", isPrimary: true },
    [820, 870],
  );
  const karayel = await tekne(
    "Selin Kaya",
    { name: "Karayel", manufacturer: "Cranchi", model: "E26 Classic", productionYear: 2021, lengthInMeters: 8.2, boatType: "Speedboat", registryPort: "Bodrum", engineManufacturer: "Mercury", engineModel: "Verado 300", homeMarinaId: marina("milta"), berthNumber: "F-22", isPrimary: false },
    [340],
  );
  const lodos = await tekne(
    "Mehmet Demir",
    { name: "Lodos", manufacturer: "Sunseeker", model: "Portofino 47", productionYear: 2010, lengthInMeters: 14.6, boatType: "Motor Yacht", registryPort: "İzmir", engineManufacturer: "Caterpillar", engineModel: "C12", homeMarinaId: marina("levent"), berthNumber: "B-03", isPrimary: true },
    [2850, 2890],
  );
  console.log("✓ tekneler");

  // 3) Geçmiş servis kayıtları (karne) ve giderler
  const servis = (b, sahip, s) =>
    api("POST", `/api/boats/${b}/service-records`, t[sahip], { description: null, notes: null, attachmentAssetIds: [], parts: [], ...s });
  await servis(maviRuzgar, "Ahmet Yılmaz", { title: "Döşeme yenileme ve tente tamiri (dış atölyede yaptırıldı)", serviceDate: gun(-300), cost: 15000, providerName: "Sahip kaydı", engineHours: 1175, notes: "Koltuk döşemeleri komple yenilendi, ön tente değiştirildi." });
  await servis(maviRuzgar, "Ahmet Yılmaz", { title: "Haftalık ip çevirme, motor çalıştırma ve genel görsel kontrol", serviceDate: gun(-100), cost: 0, providerName: "Kemal Arslan", engineHours: 1230 });
  await servis(maviRuzgar, "Ahmet Yılmaz", { title: "Akü kapasite testi, şarj alternatörü kontrolü, sigorta kutusu", serviceDate: gun(-93), cost: 2800, providerName: "Yusuf Tekin", engineHours: 1235, parts: ["Sigorta 30A x2"], notes: "Akü kapasitesi %78 — yakın dönemde değişim önerilir." });
  await servis(maviRuzgar, "Ahmet Yılmaz", { title: "İç mekan detaylı temizlik — salon, kabin ve banyo", serviceDate: gun(-89), cost: 1500, providerName: "Bülent Çelik", engineHours: 1238, notes: "Salon koltuk kumaşları lekelenmiş, yıkama tavsiye edildi." });
  await servis(maviRuzgar, "Ahmet Yılmaz", { title: "Motor yağı değişimi, yağ ve yakıt filtresi, soğutma sistemi kontrolü", serviceDate: gun(-86), cost: 12500, providerName: "Kemal Arslan", engineHours: 1240, parts: ["Yağ filtresi", "Yakıt filtresi", "Motor yağı 20L"], notes: "Sol motor egzoz manifoldu sızıntısı tespit edildi, takip gerekiyor." });
  await servis(denizKizi, "Selin Kaya", { title: "Sezon açılışı: karina zehirli boya ve anot değişimi", serviceDate: gun(-140), cost: 18500, providerName: "Bülent Çelik", engineHours: 820, parts: ["Zehirli boya 5L", "Şaft anodu"] });
  await servis(lodos, "Mehmet Demir", { title: "Periyodik motor bakımı", serviceDate: gun(-250), cost: 9800, providerName: "Orhan Şahin", engineHours: 2850, parts: ["Yağ filtresi", "Motor yağı 24L"] });

  const gider = (b, sahip, category, expenseDate, description, amount) =>
    api("POST", `/api/boats/${b}/expenses`, t[sahip], { category, expenseDate, description, amount });
  await gider(maviRuzgar, "Ahmet Yılmaz", "Marina", gun(-190), "Haziran marina kirası", 18500);
  await gider(maviRuzgar, "Ahmet Yılmaz", "Insurance", gun(-176), "Tekne sigortası yıllık", 24000);
  await gider(maviRuzgar, "Ahmet Yılmaz", "Marina", gun(-160), "Temmuz marina kirası", 18500);
  await gider(maviRuzgar, "Ahmet Yılmaz", "Fuel", gun(-150), "Kalamış'ta yakıt dolumu - 180L dizel", 9180);
  await gider(maviRuzgar, "Ahmet Yılmaz", "Accessory", gun(-120), "Yeni can yelekleri (6 adet)", 7200);
  await gider(denizKizi, "Selin Kaya", "Marina", gun(-60), "Milta yıllık bağlama", 96000);
  await gider(lodos, "Mehmet Demir", "Fuel", gun(-40), "Yakıt dolumu - 220L", 11200);
  console.log("✓ servis geçmişi ve giderler");

  // Abonelikler (ilk ay demo kartla ödenir; karneye "Abonelik" gideri düşer)
  const abone = (b, sahip, planSlug) =>
    api("POST", `/api/boats/${b}/subscription`, t[sahip], { planSlug, cardHolder: sahip.toLocaleUpperCase("tr"), cardNumber: "4242424242424242", expiry: "12/29", cvc: "123" });
  await abone(maviRuzgar, "Ahmet Yılmaz", "mico-standart");
  await abone(denizKizi, "Selin Kaya", "mico-vip");
  await abone(karayel, "Selin Kaya", "mico-baslangic");
  console.log("✓ abonelikler (Lodos iş başı)");

  // 4) Farklı aşamalarda işler
  const ustalar = await api("GET", "/api/admin/technicians", t["Miço Operasyon"]);
  const usta = (ad) => ustalar.find((u) => u.fullName === ad).id;
  const talep = async (sahip, boatId, kat, marinaAd, n, not, oncelik = false, paketten = false) =>
    (
      await api("POST", "/api/requests", t[sahip], {
        serviceCategoryId: kategori(kat),
        boatId,
        marinaId: marina(marinaAd),
        appointmentDate: gun(n),
        appointmentSlot: null,
        locationNote: null,
        customerNote: not,
        isPriority: oncelik,
        attachmentAssetIds: [],
        useSubscription: paketten,
      })
    ).serviceRequestId;
  const ata = (id, ad) => api("POST", `/api/admin/requests/${id}/assign`, t["Miço Operasyon"], { technicianId: usta(ad) });

  // a) Deniz Kızı: devam eden acil iş (teklif ödendi, usta notları var)
  const a = await talep("Selin Kaya", denizKizi, "makine", "milta", 1, "Motor çalıştıktan kısa süre sonra hararet alarmı veriyor. İmpeller ve termostat kontrol edilmeli.", true);
  await ata(a, "Kemal Arslan");
  await api("POST", `/api/requests/${a}/assignment/accept`, t["Kemal Arslan"]);
  await api("POST", `/api/requests/${a}/quote`, t["Kemal Arslan"], { amount: 4000, note: "İmpeller seti ve conta takımı değişimi, termostat kontrolü", assetIds: [] });
  await api("POST", `/api/requests/${a}/payment/demo`, t["Selin Kaya"], { cardHolder: "SELIN KAYA", cardNumber: "4242424242424242", expiry: "12/29", cvc: "123" });
  await api("POST", `/api/requests/${a}/status`, t["Kemal Arslan"], { status: "Started", note: null, assetIds: [] });
  await api("POST", `/api/requests/${a}/logs`, t["Kemal Arslan"], { text: "Soğutma suyu alarm kodu tespit edildi", assetIds: [], isWorkItem: true });
  await api("POST", `/api/requests/${a}/logs`, t["Kemal Arslan"], { text: "Pompa söküldü; impeller hasarlı", assetIds: [], isWorkItem: true });
  await api("POST", `/api/requests/${a}/logs`, t["Kemal Arslan"], { text: "Yeni impeller takıldı, test sürüşü bekleniyor", assetIds: [], isWorkItem: true });

  // b) Mavi Rüzgar: yeni atanmış periyodik bakım (usta kabulü bekleniyor)
  const b = await talep("Ahmet Yılmaz", maviRuzgar, "makine", "kalamış", 2, "Periyodik motor bakımı; sol egzoz manifoldu da kontrol edilsin.", false, true);
  await ata(b, "Kemal Arslan");

  // c) Karayel: elektrik, teklif müşteriden onay bekliyor
  const c = await talep("Selin Kaya", karayel, "elektrik", "milta", 3, "Elektrik panelinde ara ara sigorta atıyor.");
  await ata(c, "Yusuf Tekin");
  await api("POST", `/api/requests/${c}/assignment/accept`, t["Yusuf Tekin"]);
  await api("POST", `/api/requests/${c}/quote`, t["Yusuf Tekin"], { amount: 3500, note: "Pano kablolama yenileme ve 2 adet sigorta yuvası değişimi", assetIds: [] });

  // d) Lodos: tamamlanmış iş (rapor karneye düşer)
  const d = await talep("Mehmet Demir", lodos, "temizlik", "levent", 1, "Sezon sonu dış yıkama ve güverte bakımı");
  await ata(d, "Bülent Çelik");
  await api("POST", `/api/requests/${d}/assignment/accept`, t["Bülent Çelik"]);
  await api("POST", `/api/requests/${d}/quote`, t["Bülent Çelik"], { amount: 2500, note: "Dış yıkama, güverte tik bakımı", assetIds: [] });
  await api("POST", `/api/requests/${d}/payment/demo`, t["Mehmet Demir"], { cardHolder: "MEHMET DEMIR", cardNumber: "5555555555554444", expiry: "10/28", cvc: "321" });
  await api("POST", `/api/requests/${d}/status`, t["Bülent Çelik"], { status: "Started", note: null, assetIds: [] });
  for (const madde of ["Gövde tatlı suyla yıkandı, tuz kalıntısı alındı", "Tik güverte zımparalandı ve yağlandı", "Paslanmaz aksamlar parlatıldı"]) {
    await api("POST", `/api/requests/${d}/logs`, t["Bülent Çelik"], { text: madde, assetIds: [], isWorkItem: true });
  }
  await api("POST", `/api/requests/${d}/status`, t["Bülent Çelik"], {
    status: "Completed",
    note: null,
    assetIds: [],
    report: { workSummary: "Gövde ve güverte yıkandı, tik güverte yağlandı", parts: ["Tik yağı 2L", "Güverte şampuanı"], recommendations: "İlkbaharda zımpara önerilir", engineHours: 2890 },
  });
  await api("POST", `/api/requests/${d}/rating`, t["Mehmet Demir"], { rating: 5, comment: "Zamanında geldi, güverte pırıl pırıl oldu." });
  console.log("✓ işler (devam eden, yeni atanan, teklif bekleyen, tamamlanan + değerlendirme)");

  console.log("\nDemo giriş numaraları (geliştirmede kod ekranda görünür):");
  for (const k of KISILER) console.log(`  ${k.tel.replace("+90", "0")}  ${k.ad} (${k.rol})`);
}

main()
  .catch((e) => {
    console.error("Demo verisi kurulamadı:", e.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
