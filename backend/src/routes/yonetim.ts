import { Router } from "express";
import { pool } from "../db.js";
import { IstekHatasi } from "../lib/kimlik.js";
import { metinYaDaNull, sar, transaction } from "../lib/islem.js";
import { basari, kimlikDogrula, rolGerekli } from "../lib/kimlik.js";
import { kullaniciyiTelefonlaBul, telefonuStandartYap } from "../lib/telefon.js";
import { bildirimOlustur } from "../lib/bildirim.js";
import { dosyaAdresi, tabanAdres } from "../lib/talep.js";
import { planDonustur, planHaklari } from "./plans.js";

// Sistem yönetimi (Admin): hizmetler, abonelik paketleri, ustalar. /api/admin/... altında.
const router = Router();
router.use(kimlikDogrula, rolGerekli("Admin"));

const uuidMu = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const metinListesi = (v: unknown, enFazla = 20) =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x: string) => x.trim().slice(0, 100)).slice(0, enFazla) : [];
const tutarMi = (v: unknown) => v === null || v === undefined || v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) < 10_000_000);

function slugYap(ad: string) {
  const harf: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  return ad
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, (h) => harf[h] ?? h)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

// ---------- Hizmetler ----------
const hizmetDonustur = (r: any) => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  description: r.description,
  categoryId: r.category_id,
  categoryName: r.category_name,
  basePrice: r.base_price === null ? null : Number(r.base_price),
  durationLabel: r.estimated_duration_label,
  tags: r.tags ?? [],
  requiresInspection: r.requires_inspection !== false,
  isActive: r.is_active,
});

router.get(
  "/services",
  sar("YÖNETİM HİZMETLER", async (_req, res) => {
    const r = await pool.query(
      `SELECT s.*, c.name AS category_name FROM services s LEFT JOIN categories c ON c.id = s.category_id
       ORDER BY s.is_active DESC, c.name, s.sort_order NULLS LAST, s.name`,
    );
    return basari(res, r.rows.map(hizmetDonustur));
  }),
);

async function hizmetGovdesi(b: any) {
  const ad = metinYaDaNull(b?.name, 200);
  if (!ad || ad.length < 3) throw new IstekHatasi(400, "Hizmet adı en az 3 karakter olmalı.");
  if (!uuidMu(b?.categoryId)) throw new IstekHatasi(400, "Kategori seçin.");
  const k = await pool.query(`SELECT id FROM categories WHERE id = $1`, [b.categoryId]);
  if (!k.rows[0]) throw new IstekHatasi(400, "Kategori bulunamadı.");
  if (!tutarMi(b?.basePrice)) throw new IstekHatasi(400, "Baz fiyat geçersiz.");
  return {
    ad,
    kategori: b.categoryId as string,
    aciklama: metinYaDaNull(b?.description, 2000),
    fiyat: b?.basePrice === null || b?.basePrice === undefined || b?.basePrice === "" ? null : Number(b.basePrice),
    sure: metinYaDaNull(b?.durationLabel, 100),
    etiketler: metinListesi(b?.tags, 10),
    kesif: b?.requiresInspection !== false,
  };
}

router.post(
  "/services",
  sar("HİZMET EKLE", async (req, res) => {
    const g = await hizmetGovdesi(req.body);
    let slug = slugYap(g.ad) || "hizmet";
    if ((await pool.query(`SELECT 1 FROM services WHERE slug = $1`, [slug])).rows[0]) slug = `${slug}-${Date.now().toString(36)}`;
    const r = await pool.query(
      `INSERT INTO services (category_id, name, slug, description, base_price, currency, estimated_duration_label, tags, is_active, sort_order, requires_inspection)
       VALUES ($1, $2, $3, $4, $5, 'TRY', $6, $7, TRUE, 100, $8) RETURNING id`,
      [g.kategori, g.ad, slug, g.aciklama, g.fiyat, g.sure, g.etiketler, g.kesif],
    );
    const s = await pool.query(`SELECT s.*, c.name AS category_name FROM services s LEFT JOIN categories c ON c.id = s.category_id WHERE s.id = $1`, [r.rows[0].id]);
    return basari(res, hizmetDonustur(s.rows[0]), 201);
  }),
);

router.put(
  "/services/:id",
  sar("HİZMET GÜNCELLE", async (req, res) => {
    if (!uuidMu(req.params.id)) throw new IstekHatasi(404, "Hizmet bulunamadı.");
    const g = await hizmetGovdesi(req.body);
    const r = await pool.query(
      `UPDATE services SET category_id = $2, name = $3, description = $4, base_price = $5, estimated_duration_label = $6, tags = $7,
         requires_inspection = $8
       WHERE id = $1 RETURNING id`,
      [req.params.id, g.kategori, g.ad, g.aciklama, g.fiyat, g.sure, g.etiketler, g.kesif],
    );
    if (!r.rows[0]) throw new IstekHatasi(404, "Hizmet bulunamadı.");
    const s = await pool.query(`SELECT s.*, c.name AS category_name FROM services s LEFT JOIN categories c ON c.id = s.category_id WHERE s.id = $1`, [req.params.id]);
    return basari(res, hizmetDonustur(s.rows[0]));
  }),
);

router.post(
  "/services/:id/active",
  sar("HİZMET DURUMU", async (req, res) => {
    if (!uuidMu(req.params.id)) throw new IstekHatasi(404, "Hizmet bulunamadı.");
    const r = await pool.query(`UPDATE services SET is_active = $2 WHERE id = $1 RETURNING id`, [req.params.id, req.body?.isActive === true]);
    if (!r.rows[0]) throw new IstekHatasi(404, "Hizmet bulunamadı.");
    return basari(res, { id: req.params.id, isActive: req.body?.isActive === true });
  }),
);

// ---------- Abonelik paketleri ----------
router.get(
  "/plans",
  sar("YÖNETİM PAKETLER", async (_req, res) => {
    const r = await pool.query(
      `SELECT p.*, (SELECT COUNT(*)::int FROM boat_subscriptions bs WHERE bs.plan_id = p.id AND bs.status = 'Active') AS abone
       FROM subscription_plans p WHERE p.monthly_price IS NOT NULL OR p.is_active ORDER BY p.is_active DESC, p.sort_order`,
    );
    const liste = [];
    for (const p of r.rows) liste.push({ ...planDonustur(p), isActive: p.is_active, subscriberCount: p.abone, allowances: await planHaklari(p.id) });
    return basari(res, liste);
  }),
);

// PUT { name, summary, monthlyPrice, priceNote, allowances: [{ id, quantity, unitLabel, isUnlimited }] }
router.put(
  "/plans/:id",
  sar("PAKET GÜNCELLE", async (req, res) => {
    if (!uuidMu(req.params.id)) throw new IstekHatasi(404, "Paket bulunamadı.");
    const ad = metinYaDaNull(req.body?.name, 100);
    if (!ad) throw new IstekHatasi(400, "Paket adı zorunludur.");
    if (!tutarMi(req.body?.monthlyPrice) || req.body?.monthlyPrice === null) throw new IstekHatasi(400, "Aylık fiyat geçersiz.");
    await transaction(async (db) => {
      const r = await db.query(
        `UPDATE subscription_plans SET name = $2, summary = $3, monthly_price = $4, price_note = $5 WHERE id = $1 RETURNING id`,
        [req.params.id, ad, metinYaDaNull(req.body?.summary, 300), Number(req.body.monthlyPrice), metinYaDaNull(req.body?.priceNote, 200)],
      );
      if (!r.rows[0]) throw new IstekHatasi(404, "Paket bulunamadı.");
      for (const h of Array.isArray(req.body?.allowances) ? req.body.allowances : []) {
        if (!uuidMu(h?.id)) continue;
        const adet = Number(h.quantity);
        if (!Number.isInteger(adet) || adet < 0 || adet > 999) throw new IstekHatasi(400, "Hak adedi 0-999 arasında olmalı.");
        await db.query(
          `UPDATE subscription_plan_allowances SET quantity = $3, unit_label = COALESCE($4, unit_label), is_unlimited = $5
           WHERE id = $1 AND plan_id = $2`,
          [h.id, req.params.id, adet, metinYaDaNull(h.unitLabel, 40), h.isUnlimited === true],
        );
      }
    });
    const p = await pool.query(`SELECT * FROM subscription_plans WHERE id = $1`, [req.params.id]);
    return basari(res, { ...planDonustur(p.rows[0]), isActive: p.rows[0].is_active, allowances: await planHaklari(req.params.id) });
  }),
);

router.post(
  "/plans/:id/active",
  sar("PAKET DURUMU", async (req, res) => {
    if (!uuidMu(req.params.id)) throw new IstekHatasi(404, "Paket bulunamadı.");
    const r = await pool.query(`UPDATE subscription_plans SET is_active = $2 WHERE id = $1 RETURNING id`, [req.params.id, req.body?.isActive === true]);
    if (!r.rows[0]) throw new IstekHatasi(404, "Paket bulunamadı.");
    return basari(res, { id: req.params.id, isActive: req.body?.isActive === true });
  }),
);

// ---------- Ustalar ----------
const ustaSecimi = `
  SELECT u.id, u.full_name, u.phone, u.email, u.specialty, u.city, u.bio, u.certifications, u.expertise_areas, u.is_available,
         u.is_active, u.created_at, u.approval_status, u.approval_note, u.experience_years, u.applied_at, a.storage_key AS cv_anahtar,
         COUNT(sr.id) FILTER (WHERE sr.status IN ('Requested','Quoted','Approved','Started'))::int AS acik,
         COUNT(sr.id) FILTER (WHERE sr.status = 'Completed')::int AS biten,
         (SELECT AVG(rating)::numeric(3,2) FROM service_ratings r WHERE r.technician_id = u.id) AS puan,
         (SELECT COUNT(*)::int FROM service_ratings r WHERE r.technician_id = u.id) AS puan_sayisi
  FROM users u LEFT JOIN service_requests sr ON sr.technician_id = u.id
  LEFT JOIN media_assets a ON a.id = u.cv_asset_id
  WHERE u.role = 'Technician'`;

export const ustaDonustur = (r: any) => ({
  id: r.id,
  fullName: r.full_name,
  phoneNumber: r.phone,
  email: r.email,
  specialty: r.specialty,
  city: r.city,
  bio: r.bio,
  certifications: r.certifications ?? [],
  expertiseAreas: r.expertise_areas ?? [],
  isAvailable: r.is_available,
  isActive: r.is_active,
  memberSince: r.created_at,
  openJobCount: r.acik,
  completedJobCount: r.biten,
  rating: r.puan === null ? null : Number(r.puan),
  ratingCount: r.puan_sayisi,
  approvalStatus: (r.approval_status ?? "Approved") as "Pending" | "Approved" | "Rejected",
  approvalNote: r.approval_note ?? null,
  experienceYears: r.experience_years ?? null,
  appliedAt: r.applied_at ?? null,
});

router.get(
  "/technicians/all",
  sar("YÖNETİM USTALAR", async (req, res) => {
    const r = await pool.query(`${ustaSecimi} GROUP BY u.id, a.storage_key ORDER BY (u.approval_status = 'Pending') DESC, u.is_active DESC, u.full_name`);
    return basari(res, r.rows.map((x) => ({ ...ustaDonustur(x), cvUrl: x.cv_anahtar ? dosyaAdresi(tabanAdres(req), x.cv_anahtar) : null })));
  }),
);

async function ustaGovdesi(b: any) {
  const ad = metinYaDaNull(b?.fullName, 150);
  if (!ad || ad.length < 3) throw new IstekHatasi(400, "Ad soyad zorunludur.");
  const tel = telefonuStandartYap(b?.phoneNumber);
  if (!tel) throw new IstekHatasi(400, "Geçerli bir cep telefonu girin (05xx xxx xx xx).");
  const eposta = metinYaDaNull(b?.email, 150);
  if (eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) throw new IstekHatasi(400, "E-posta geçersiz.");
  return {
    ad,
    tel,
    eposta,
    uzmanlik: metinYaDaNull(b?.specialty, 100),
    sehir: metinYaDaNull(b?.city, 80),
    bio: metinYaDaNull(b?.bio, 1000),
    sertifikalar: metinListesi(b?.certifications),
    alanlar: metinListesi(b?.expertiseAreas),
  };
}

router.post(
  "/technicians",
  sar("USTA EKLE", async (req, res) => {
    const g = await ustaGovdesi(req.body);
    const mevcut = await kullaniciyiTelefonlaBul(g.tel);
    if (mevcut) throw new IstekHatasi(409, "Bu telefon numarasıyla kayıtlı bir kullanıcı var.");
    const r = await pool.query(
      `INSERT INTO users (phone, full_name, email, role, specialty, city, bio, certifications, expertise_areas)
       VALUES ($1, $2, $3, 'Technician', $4, $5, $6, $7, $8) RETURNING id`,
      [g.tel, g.ad, g.eposta, g.uzmanlik, g.sehir, g.bio, g.sertifikalar, g.alanlar],
    );
    const u = await pool.query(`${ustaSecimi} AND u.id = $1 GROUP BY u.id, a.storage_key`, [r.rows[0].id]);
    return basari(res, ustaDonustur(u.rows[0]), 201);
  }),
);

router.put(
  "/technicians/:id",
  sar("USTA GÜNCELLE", async (req, res) => {
    if (!uuidMu(req.params.id)) throw new IstekHatasi(404, "Usta bulunamadı.");
    const g = await ustaGovdesi(req.body);
    const baska = await pool.query(`SELECT id FROM users WHERE phone = $1 AND id <> $2`, [g.tel, req.params.id]);
    if (baska.rows[0]) throw new IstekHatasi(409, "Bu telefon numarası başka bir kullanıcıda kayıtlı.");
    const r = await pool.query(
      `UPDATE users SET full_name = $2, phone = $3, email = $4, specialty = $5, city = $6, bio = $7, certifications = $8,
         expertise_areas = $9, updated_at = NOW()
       WHERE id = $1 AND role = 'Technician' RETURNING id`,
      [req.params.id, g.ad, g.tel, g.eposta, g.uzmanlik, g.sehir, g.bio, g.sertifikalar, g.alanlar],
    );
    if (!r.rows[0]) throw new IstekHatasi(404, "Usta bulunamadı.");
    const u = await pool.query(`${ustaSecimi} AND u.id = $1 GROUP BY u.id, a.storage_key`, [req.params.id]);
    return basari(res, ustaDonustur(u.rows[0]));
  }),
);

// Başvuruyu onayla/reddet: onaylanan usta iş almaya başlar; reddedilen, notu okuyup yeniden başvurabilir.
router.post(
  "/technicians/:id/approval",
  sar("USTA ONAYI", async (req, res) => {
    if (!uuidMu(req.params.id)) throw new IstekHatasi(404, "Usta bulunamadı.");
    const onay = req.body?.approve === true;
    const not = metinYaDaNull(req.body?.note, 500);
    if (!onay && !not) throw new IstekHatasi(400, "Reddetme gerekçesini yazın; usta bunu görecek.");
    const r = await transaction(async (db) => {
      const s = await db.query(
        `UPDATE users SET approval_status = $2, approval_note = $3, updated_at = NOW()
         WHERE id = $1 AND role = 'Technician' RETURNING id`,
        [req.params.id, onay ? "Approved" : "Rejected", onay ? null : not],
      );
      if (!s.rows[0]) return null;
      await bildirimOlustur(
        db,
        req.params.id as string,
        "General",
        onay ? "Başvurunuz onaylandı" : "Başvurunuz onaylanmadı",
        onay ? "Artık size iş atanabilir. Hoş geldiniz!" : `Gerekçe: ${not}. Bilgilerinizi güncelleyip yeniden başvurabilirsiniz.`,
      );
      return s.rows[0];
    });
    if (!r) throw new IstekHatasi(404, "Usta bulunamadı.");
    return basari(res, { id: req.params.id, approvalStatus: onay ? "Approved" : "Rejected" });
  }),
);

router.post(
  "/technicians/:id/active",
  sar("USTA DURUMU", async (req, res) => {
    if (!uuidMu(req.params.id)) throw new IstekHatasi(404, "Usta bulunamadı.");
    const aktif = req.body?.isActive === true;
    if (!aktif) {
      const acik = await pool.query(
        `SELECT COUNT(*)::int AS n FROM service_requests WHERE technician_id = $1 AND status IN ('Requested','Quoted','Approved','Started')`,
        [req.params.id],
      );
      if (acik.rows[0].n > 0) throw new IstekHatasi(409, `Ustanın ${acik.rows[0].n} açık işi var; önce başka ustaya aktarın.`);
    }
    const r = await pool.query(`UPDATE users SET is_active = $2, updated_at = NOW() WHERE id = $1 AND role = 'Technician' RETURNING id`, [
      req.params.id,
      aktif,
    ]);
    if (!r.rows[0]) throw new IstekHatasi(404, "Usta bulunamadı.");
    return basari(res, { id: req.params.id, isActive: aktif });
  }),
);

// ---------- Tekneler ve müşteriler ----------
router.get(
  "/customers",
  sar("YÖNETİM MÜŞTERİLER", async (_req, res) => {
    const musteriler = await pool.query(
      `SELECT u.id, u.full_name, u.phone, u.email, u.created_at, u.is_active,
              (SELECT city FROM marinas m JOIN boats b ON b.home_marina_id = m.id WHERE b.user_id = u.id AND b.is_active LIMIT 1) AS sehir
       FROM users u WHERE u.role = 'Customer' ORDER BY u.full_name NULLS LAST`,
    );
    const tekneler = await pool.query(
      `SELECT b.id, b.user_id, b.name, b.brand, b.model, b.year, b.home_marina_name,
              (SELECT hours FROM engine_hours e WHERE e.boat_id = b.id ORDER BY recorded_at DESC LIMIT 1) AS motor,
              (SELECT MAX(service_date) FROM service_records r WHERE r.boat_id = b.id) AS son_bakim,
              (SELECT p.name FROM boat_subscriptions bs JOIN subscription_plans p ON p.id = bs.plan_id WHERE bs.boat_id = b.id AND bs.status = 'Active' LIMIT 1) AS paket,
              EXISTS (SELECT 1 FROM service_requests sr WHERE sr.boat_id = b.id AND sr.status IN ('Approved','Started')) AS serviste
       FROM boats b WHERE b.is_active ORDER BY b.created_at`,
    );
    const gun = (d: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : null);
    const sonraki = (d: Date | null) => {
      if (!d) return null;
      const x = new Date(d);
      x.setMonth(x.getMonth() + 6);
      return x.toISOString().slice(0, 10);
    };
    return basari(
      res,
      musteriler.rows.map((m) => ({
        id: m.id,
        fullName: m.full_name,
        phoneNumber: m.phone,
        email: m.email,
        city: m.sehir,
        memberSince: m.created_at,
        isActive: m.is_active,
        boats: tekneler.rows
          .filter((b) => b.user_id === m.id)
          .map((b) => ({
            id: b.id,
            name: b.name,
            model: [b.brand, b.model].filter(Boolean).join(" ") || null,
            year: b.year,
            engineHours: b.motor === null ? null : Number(b.motor),
            marinaName: b.home_marina_name,
            lastServiceDate: gun(b.son_bakim),
            nextServiceDate: sonraki(b.son_bakim),
            planName: b.paket ?? "İş başı",
            status: b.serviste ? "InService" : b.paket ? "Active" : "Passive",
          })),
      })),
    );
  }),
);

// POST { fullName, phoneNumber, email } — müşteri kaydı (müşteri bu numarayla SMS koduyla giriş yapar)
router.post(
  "/customers",
  sar("MÜŞTERİ EKLE", async (req, res) => {
    const ad = metinYaDaNull(req.body?.fullName, 150);
    if (!ad || ad.length < 3) throw new IstekHatasi(400, "Ad soyad zorunludur.");
    const tel = telefonuStandartYap(req.body?.phoneNumber);
    if (!tel) throw new IstekHatasi(400, "Geçerli bir cep telefonu girin (05xx xxx xx xx).");
    if (await kullaniciyiTelefonlaBul(tel)) throw new IstekHatasi(409, "Bu telefon numarasıyla kayıtlı bir kullanıcı var.");
    const eposta = metinYaDaNull(req.body?.email, 150);
    const r = await pool.query(`INSERT INTO users (phone, full_name, email, role) VALUES ($1, $2, $3, 'Customer') RETURNING id`, [tel, ad, eposta]);
    return basari(res, { id: r.rows[0].id }, 201);
  }),
);

// ---------- Otomatik raporlar (yapay zekâ gerektirmez; gerçek verilerden hesaplanır) ----------
// Ortak biçim: { title, summary, highlights: [{label, value}], rows: [{title, subtitle, value, tone}] }
const tl = (n: number) => `${Math.round(n).toLocaleString("tr-TR")} ₺`;

router.get(
  "/reports/:tur",
  sar("RAPOR", async (req, res) => {
    const tur = String(req.params.tur);
    if (tur === "aylik") {
      const g = await pool.query(
        `SELECT COALESCE(SUM(amount) FILTER (WHERE purpose = 'Quote'), 0) AS hizmet, COALESCE(SUM(amount) FILTER (WHERE purpose = 'Subscription'), 0) AS abonelik
         FROM payments WHERE status = 'Succeeded' AND date_trunc('month', completed_at) = date_trunc('month', NOW())`,
      );
      const isler = await pool.query(
        `SELECT COUNT(*) FILTER (WHERE status = 'Completed' AND date_trunc('month', completed_at) = date_trunc('month', NOW()))::int AS biten,
                COUNT(*) FILTER (WHERE date_trunc('month', created_at) = date_trunc('month', NOW()))::int AS yeni,
                COUNT(*) FILTER (WHERE status = 'Cancelled' AND date_trunc('month', updated_at) = date_trunc('month', NOW()))::int AS iptal
         FROM service_requests`,
      );
      const ustalar = await pool.query(
        `SELECT u.full_name, COUNT(sr.id) FILTER (WHERE sr.status = 'Completed' AND date_trunc('month', sr.completed_at) = date_trunc('month', NOW()))::int AS biten,
                COUNT(sr.id) FILTER (WHERE sr.status IN ('Requested','Quoted','Approved','Started'))::int AS acik,
                (SELECT AVG(rating)::numeric(3,1) FROM service_ratings r WHERE r.technician_id = u.id) AS puan
         FROM users u LEFT JOIN service_requests sr ON sr.technician_id = u.id
         WHERE u.role = 'Technician' AND u.is_active GROUP BY u.id ORDER BY biten DESC, acik DESC`,
      );
      const x = g.rows[0], i = isler.rows[0];
      const ay = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date());
      return basari(res, {
        title: `Aylık operasyon raporu · ${ay}`,
        summary: `Bu ay ${i.yeni} yeni talep açıldı, ${i.biten} iş tamamlandı${i.iptal ? `, ${i.iptal} talep iptal edildi` : ""}. Toplam tahsilat ${tl(Number(x.hizmet) + Number(x.abonelik))} (demo ödemeler).`,
        highlights: [
          { label: "Yeni talep", value: String(i.yeni) },
          { label: "Tamamlanan", value: String(i.biten) },
          { label: "Hizmet geliri", value: tl(Number(x.hizmet)) },
          { label: "Abonelik geliri", value: tl(Number(x.abonelik)) },
        ],
        rows: ustalar.rows.map((u) => ({
          title: u.full_name,
          subtitle: `${u.acik} açık iş${u.puan ? ` · ★ ${String(u.puan).replace(".", ",")}` : ""}`,
          value: `${u.biten} iş`,
          tone: u.biten > 0 ? "good" : "neutral",
        })),
      });
    }
    if (tur === "bakim") {
      const r = await pool.query(
        `SELECT b.name, u.full_name, b.home_marina_name, MAX(sr2.service_date) AS son,
                (SELECT p.name FROM boat_subscriptions bs JOIN subscription_plans p ON p.id = bs.plan_id WHERE bs.boat_id = b.id AND bs.status = 'Active' LIMIT 1) AS paket,
                EXISTS (SELECT 1 FROM service_requests sr WHERE sr.boat_id = b.id AND sr.status IN ('Requested','Quoted','Approved','Started')) AS acik
         FROM boats b JOIN users u ON u.id = b.user_id LEFT JOIN service_records sr2 ON sr2.boat_id = b.id
         WHERE b.is_active GROUP BY b.id, u.full_name ORDER BY son NULLS FIRST`,
      );
      const simdi = Date.now();
      const satirlar = r.rows.map((b) => {
        const gun = b.son ? Math.floor((simdi - new Date(b.son).getTime()) / 86_400_000) : null;
        const gecikme = gun === null ? 999 : gun - 180;
        return {
          title: b.name,
          subtitle: `${b.full_name ?? "Müşteri"} · ${b.paket ?? "İş başı"}${b.acik ? " · açık talep var" : ""}`,
          value: gun === null ? "Kayıt yok" : gecikme > 0 ? `${gecikme} gün gecikti` : `${-gecikme} gün kaldı`,
          tone: b.acik ? "neutral" : gecikme > 0 ? "bad" : gecikme > -30 ? "warn" : "good",
          _s: b.acik ? -1 : gecikme,
        };
      });
      satirlar.sort((a, b) => b._s - a._s);
      const geciken = satirlar.filter((x) => x.tone === "bad").length;
      return basari(res, {
        title: "Bakım önceliklendirme",
        summary: `Periyodik bakım aralığı 6 ay kabul edildi. ${geciken} teknenin bakımı gecikmiş ya da hiç kaydı yok; bu teknelere öncelikle ulaşılması önerilir.`,
        highlights: [
          { label: "Gecikmiş", value: String(geciken) },
          { label: "30 gün içinde", value: String(satirlar.filter((x) => x.tone === "warn").length) },
          { label: "Zamanında", value: String(satirlar.filter((x) => x.tone === "good").length) },
        ],
        rows: satirlar.map(({ _s, ...x }) => x),
      });
    }
    if (tur === "segment") {
      const r = await pool.query(
        `SELECT u.full_name,
                COUNT(DISTINCT b.id)::int AS tekne,
                (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.user_id = u.id AND p.status = 'Succeeded') AS harcama,
                (SELECT MAX(created_at) FROM service_requests sr WHERE sr.customer_id = u.id) AS son_talep,
                (SELECT COUNT(*) FROM boat_subscriptions bs JOIN boats bb ON bb.id = bs.boat_id WHERE bb.user_id = u.id AND bs.status = 'Active')::int AS abone
         FROM users u LEFT JOIN boats b ON b.user_id = u.id AND b.is_active
         WHERE u.role = 'Customer' AND u.is_active GROUP BY u.id ORDER BY harcama DESC`,
      );
      const seg = (m: any) => {
        const aktif = m.son_talep && Date.now() - new Date(m.son_talep).getTime() < 90 * 86_400_000;
        if (m.abone > 0 && Number(m.harcama) > 20000) return { ad: "Değerli abone", tone: "good" };
        if (m.abone > 0) return { ad: "Abone", tone: "good" };
        if (aktif) return { ad: "Aktif iş başı", tone: "warn" };
        return { ad: m.tekne ? "Uykuda" : "Teknesiz", tone: "bad" };
      };
      const satirlar = r.rows.map((m) => ({ ...seg(m), m }));
      const say = (ad: string) => satirlar.filter((x) => x.ad === ad).length;
      return basari(res, {
        title: "Müşteri segmentasyonu",
        summary: `Abonelik ve son 90 gündeki talep hareketine göre. Uykudaki ve aktif iş başı müşteriler paket teklifi için ilk hedef.`,
        highlights: [
          { label: "Değerli abone", value: String(say("Değerli abone")) },
          { label: "Abone", value: String(say("Abone")) },
          { label: "Aktif iş başı", value: String(say("Aktif iş başı")) },
          { label: "Uykuda / teknesiz", value: String(say("Uykuda") + say("Teknesiz")) },
        ],
        rows: satirlar.map((x) => ({
          title: x.m.full_name ?? "Müşteri",
          subtitle: `${x.ad} · ${x.m.tekne} tekne`,
          value: tl(Number(x.m.harcama)),
          tone: x.tone,
        })),
      });
    }
    if (tur === "gelir") {
      const ab = await pool.query(`SELECT COALESCE(SUM(monthly_price), 0) AS aylik, COUNT(*)::int AS adet FROM boat_subscriptions WHERE status = 'Active'`);
      const is = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) / 3.0 AS ort FROM payments
         WHERE status = 'Succeeded' AND purpose = 'Quote' AND completed_at >= NOW() - INTERVAL '3 months'`,
      );
      const aylikAb = Number(ab.rows[0].aylik);
      const aylikIs = Number(is.rows[0].ort);
      const aylar = [1, 2, 3].map((n) => {
        const d = new Date();
        d.setMonth(d.getMonth() + n);
        return new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(d);
      });
      return basari(res, {
        title: "Gelir tahmini · önümüzdeki 3 ay",
        summary: `Aktif ${ab.rows[0].adet} aboneliğin aylık geliri ve son 3 ayın ortalama hizmet tahsilatı üzerinden basit bir projeksiyondur (demo veriler).`,
        highlights: [
          { label: "Aylık abonelik", value: tl(aylikAb) },
          { label: "Aylık hizmet (ort.)", value: tl(aylikIs) },
          { label: "3 aylık toplam", value: tl((aylikAb + aylikIs) * 3) },
        ],
        rows: aylar.map((a) => ({ title: a, subtitle: `Abonelik ${tl(aylikAb)} + hizmet ${tl(aylikIs)}`, value: tl(aylikAb + aylikIs), tone: "neutral" })),
      });
    }
    throw new IstekHatasi(404, "Rapor bulunamadı.");
  }),
);

export default router;
