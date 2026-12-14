// 50 demo usta (erkek, Türk, hepsi farklı isim): her biri 1-3 hizmet alanında uzman ve onaylı.
// Kullanım (veritabanı açıkken, backend'e gerek yok):  npm run demo:ustalar
// Aynı numaralar zaten varsa atlanır (güvenle tekrar çalıştırılabilir). Numaralar +90501000XXXX biçimindedir.
// Demo ustalara ve şifresi olmayan demo hesaplara (05000000001-3) test şifresi yazılır: DEMO_SIFRE (varsayılan 12345678A).
// Böylece telefon + şifre ile giriş yapılabilir. Yalnız geliştirme/sunum içindir; canlıda kullanmayın.
import "dotenv/config";
import bcrypt from "bcrypt";
import pg from "pg";

const ADLAR = ["Ahmet","Mehmet","Mustafa","Ali","Hüseyin","İbrahim","Hasan","Yusuf","Murat","Emre","Burak","Serkan","Kemal","Oğuz","Cem","Onur","Tolga","Volkan","Fatih","Recep","Selim","Barış","Kaan","Erdem","Orhan","Levent","Gökhan","Tuncay","Yılmaz","Cengiz","Ercan","Sinan","Uğur","Halil","Metin","Nihat","Rıza","Süleyman","Tarık","Ümit","Vedat","Zeki","Bülent","Coşkun","Deniz","Erkan","Ferhat","Hakan","İsmail","Koray"];
const SOYADLAR = ["Yıldız","Kaya","Demir","Çelik","Şahin","Yılmaz","Aydın","Özdemir","Arslan","Doğan","Kılıç","Aslan","Çetin","Kara","Koç","Kurt","Özkan","Şimşek","Polat","Erdoğan","Bulut","Güneş","Türkmen","Acar","Bozkurt","Karaca","Tekin","Aksoy","Duman","Ateş","Korkmaz","Çakır","Yavuz","Sönmez","Bayrak","Erdem","Taş","Uçar","Başaran","Gür","Keskin","Öztürk","Sarı","Tunç","Yaman","Özer","Ekinci","Avcı","Kaplan","Işık"];
const SEHIRLER = ["İstanbul","İzmir","Bodrum","Marmaris","Fethiye","Antalya","Çeşme","Göcek","Kuşadası","Ayvalık","Bandırma","Yalova"];

// Her usta için alan kümeleri (kategori slug'ları). 50 ustaya her alan birkaç kez, gerçekçi ikililerle dağıtılır.
const KUMELER = [
  ["mekanik", "mekanik-hidrolik"], ["mekanik"], ["mekanik-hidrolik"], ["elektrik-elektronik"], ["elektrik-elektronik", "gunes-enerji"],
  ["iklimlendirme"], ["iklimlendirme", "su-sihhi-tesisat"], ["su-sihhi-tesisat"], ["temizlik"], ["temizlik", "diger"],
  ["guvenlik"], ["guvenlik", "elektrik-elektronik"], ["kaptan-kiralama"], ["kaptan-kiralama", "guvenlik"], ["gunes-enerji"],
  ["mekanik", "elektrik-elektronik", "mekanik-hidrolik"], ["diger"], ["su-sihhi-tesisat", "mekanik-hidrolik"], ["elektrik-elektronik", "iklimlendirme"], ["mekanik", "su-sihhi-tesisat"],
];
const HAKKINDA = {
  "mekanik": "dizel ana makine ve şaft sistemleri bakımı", "mekanik-hidrolik": "hidrolik direksiyon, trim ve vinç sistemleri",
  "elektrik-elektronik": "elektrik arıza tespiti, pano ve akü sistemleri", "gunes-enerji": "güneş paneli ve rüzgar gülü kurulumu",
  "iklimlendirme": "klima, chiller ve havalandırma bakımı", "su-sihhi-tesisat": "sintine, tatlı su ve sıhhi tesisat",
  "temizlik": "gövde cilası, boya ve tekne temizliği", "guvenlik": "yangın, can salı ve güvenlik ekipmanı kontrolü",
  "kaptan-kiralama": "kaptanlı tekne ve transfer hizmeti", "diger": "genel tekne bakımı ve çeşitli onarımlar",
};

const istemci = new pg.Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
  ...(process.env.DB_SSL === "true" ? { ssl: { rejectUnauthorized: false } } : {}),
});
await istemci.connect();

const kat = new Map((await istemci.query(`SELECT id, slug, name FROM categories WHERE is_active`)).rows.map((r) => [r.slug, r]));
for (const kume of KUMELER) for (const s of kume) if (!kat.has(s)) throw new Error(`Kategori yok: ${s}`);

const sifreOzeti = await bcrypt.hash(process.env.DEMO_SIFRE || "12345678A", 10);
let eklenen = 0;
for (let i = 0; i < 50; i++) {
  const ad = `${ADLAR[i]} ${SOYADLAR[(i * 7 + 3) % 50]}`;
  const telefon = `+90501000${String(1000 + i + 1).slice(-4)}`;
  const kume = KUMELER[i % KUMELER.length];
  const alanlar = kume.map((s) => kat.get(s));
  const yil = 3 + ((i * 11) % 26);
  const sehir = SEHIRLER[(i * 5) % SEHIRLER.length];
  const varMi = await istemci.query(`SELECT 1 FROM users WHERE phone = $1`, [telefon]);
  if (varMi.rows[0]) continue;
  const bio = `${yil} yıldır ${sehir} marinalarında çalışıyorum; ${kume.map((s) => HAKKINDA[s]).join(", ")}.`;
  const r = await istemci.query(
    `INSERT INTO users (phone, full_name, role, specialty, city, bio, expertise_areas, experience_years, approval_status, is_available, applied_at, password_hash)
     VALUES ($1, $2, 'Technician', $3, $4, $5, $6, $7, 'Approved', TRUE, NOW(), $8) RETURNING id`,
    [telefon, ad, alanlar[0].name, sehir, bio, alanlar.map((a) => a.name), yil, sifreOzeti],
  );
  for (const a of alanlar) await istemci.query(`INSERT INTO technician_categories (technician_id, category_id) VALUES ($1, $2)`, [r.rows[0].id, a.id]);
  eklenen++;
}
const sifreli = await istemci.query(
  `UPDATE users SET password_hash = $1 WHERE password_hash IS NULL AND (phone LIKE '+90501000%' OR phone IN ('+905000000001','+905000000002','+905000000003'))`,
  [sifreOzeti],
);
console.log(`Test şifresi yazılan hesap: ${sifreli.rowCount}`);
const ozet = await istemci.query(
  `SELECT c.name, COUNT(*)::int AS usta FROM technician_categories tc JOIN categories c ON c.id = tc.category_id
   JOIN users u ON u.id = tc.technician_id WHERE u.phone LIKE '+90501000%' GROUP BY c.name ORDER BY c.name`,
);
console.log(`${eklenen} yeni usta eklendi (toplam demo usta: ${(await istemci.query(`SELECT COUNT(*)::int n FROM users WHERE phone LIKE '+90501000%'`)).rows[0].n}).`);
for (const o of ozet.rows) console.log(`  ${o.name}: ${o.usta} usta`);
await istemci.end();
