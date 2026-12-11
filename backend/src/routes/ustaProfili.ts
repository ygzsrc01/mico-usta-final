import { Router } from "express";
import { pool } from "../db.js";
import { bildirimOlustur, yoneticilereBildir } from "../lib/bildirim.js";
import { metinYaDaNull, sar, transaction } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli, type AuthRequest } from "../lib/kimlik.js";
import { dosyaAdresi, tabanAdres } from "../lib/talep.js";
import { ustaDonustur } from "./yonetim.js";

// Ustanın kendi profili: uzmanlık, bölge, hakkımda, uzmanlık alanları, sertifikalar, "yeni işlere açık" ve istatistikler.
// GET|PUT /api/users/me/technician-profile
const router = Router();
const usta = [kimlikDogrula, rolGerekli("Technician")];

const SECIM = `
  SELECT u.id, u.full_name, u.phone, u.email, u.specialty, u.city, u.bio, u.certifications, u.expertise_areas, u.is_available,
         u.is_active, u.created_at,
         COUNT(sr.id) FILTER (WHERE sr.status IN ('Requested','Quoted','Approved','Started'))::int AS acik,
         COUNT(sr.id) FILTER (WHERE sr.status = 'Completed')::int AS biten,
         (SELECT AVG(rating)::numeric(3,2) FROM service_ratings r WHERE r.technician_id = u.id) AS puan,
         (SELECT COUNT(*)::int FROM service_ratings r WHERE r.technician_id = u.id) AS puan_sayisi
  FROM users u LEFT JOIN service_requests sr ON sr.technician_id = u.id
  WHERE u.id = $1 GROUP BY u.id`;

router.get(
  "/me/technician-profile",
  ...usta,
  sar("USTA PROFİLİ", async (req, res) => {
    const r = await pool.query(SECIM, [(req as AuthRequest).userId]);
    if (!r.rows[0]) throw new IstekHatasi(404, "Kullanıcı bulunamadı.");
    const son = await pool.query(
      `SELECT r.rating, r.comment, r.created_at, u.full_name AS musteri
       FROM service_ratings r JOIN users u ON u.id = r.customer_id
       WHERE r.technician_id = $1 ORDER BY r.created_at DESC LIMIT 3`,
      [(req as AuthRequest).userId],
    );
    return basari(res, {
      ...ustaDonustur(r.rows[0]),
      recentRatings: son.rows.map((x) => ({ rating: x.rating, comment: x.comment, customerName: x.musteri, at: x.created_at })),
    });
  }),
);

router.put(
  "/me/technician-profile",
  ...usta,
  sar("USTA PROFİLİ GÜNCELLE", async (req, res) => {
    const b = req.body ?? {};
    const liste = (v: unknown) =>
      Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x: string) => x.trim().slice(0, 100)).slice(0, 20) : [];
    const eposta = metinYaDaNull(b.email, 150);
    if (eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) throw new IstekHatasi(400, "E-posta geçersiz.");
    await pool.query(
      `UPDATE users SET email = $2, specialty = $3, city = $4, bio = $5, expertise_areas = $6, certifications = $7,
         is_available = COALESCE($8, is_available), updated_at = NOW()
       WHERE id = $1`,
      [
        (req as AuthRequest).userId,
        eposta,
        metinYaDaNull(b.specialty, 100),
        metinYaDaNull(b.city, 80),
        metinYaDaNull(b.bio, 1000),
        liste(b.expertiseAreas),
        liste(b.certifications),
        typeof b.isAvailable === "boolean" ? b.isAvailable : null,
      ],
    );
    const r = await pool.query(SECIM, [(req as AuthRequest).userId]);
    return basari(res, ustaDonustur(r.rows[0]));
  }),
);

// ---------- Usta başvurusu ----------
// Yeni usta adayı (approval_status Pending/Rejected) bilgilerini girer; yönetici onaylayınca iş almaya başlar.
const BASVURU_SECIMI = `
  SELECT u.full_name, u.phone, u.city, u.bio, u.experience_years, u.approval_status, u.approval_note, u.applied_at, u.cv_asset_id,
         a.storage_key AS cv_anahtar, a.file_name AS cv_adi,
         COALESCE((SELECT array_agg(tc.category_id::text) FROM technician_categories tc WHERE tc.technician_id = u.id), '{}') AS kategoriler
  FROM users u LEFT JOIN media_assets a ON a.id = u.cv_asset_id
  WHERE u.id = $1`;

const basvuruDonustur = (r: any, taban: string) => ({
  approvalStatus: r.approval_status as "Pending" | "Approved" | "Rejected",
  approvalNote: r.approval_note,
  submitted: Boolean(r.applied_at),
  appliedAt: r.applied_at,
  fullName: r.full_name ?? "",
  phoneNumber: r.phone,
  city: r.city,
  about: r.bio,
  experienceYears: r.experience_years,
  categoryIds: r.kategoriler as string[],
  cvAssetId: r.cv_asset_id,
  cvUrl: r.cv_anahtar ? dosyaAdresi(taban, r.cv_anahtar) : null,
  cvFileName: r.cv_adi,
});

router.get(
  "/me/technician-application",
  ...usta,
  sar("USTA BAŞVURUSU", async (req, res) => {
    const r = await pool.query(BASVURU_SECIMI, [(req as AuthRequest).userId]);
    if (!r.rows[0]) throw new IstekHatasi(404, "Kullanıcı bulunamadı.");
    return basari(res, basvuruDonustur(r.rows[0], tabanAdres(req)));
  }),
);

router.post(
  "/me/technician-application",
  ...usta,
  sar("USTA BAŞVURUSU GÖNDER", async (req, res) => {
    const kullaniciId = (req as AuthRequest).userId!;
    const b = req.body ?? {};
    const mevcut = await pool.query(`SELECT approval_status FROM users WHERE id = $1`, [kullaniciId]);
    if (mevcut.rows[0]?.approval_status === "Approved") throw new IstekHatasi(409, "Başvurunuz zaten onaylandı.");

    const ad = metinYaDaNull(b.fullName, 150);
    if (!ad || ad.length < 3 || !ad.includes(" ")) throw new IstekHatasi(400, "Ad ve soyadınızı yazın.");
    const yil = Number(b.experienceYears);
    if (!Number.isInteger(yil) || yil < 0 || yil > 60) throw new IstekHatasi(400, "Deneyim yılını 0 ile 60 arasında bir sayı olarak girin.");
    const sehir = metinYaDaNull(b.city, 80);
    if (!sehir) throw new IstekHatasi(400, "Çalıştığınız şehri yazın.");
    const hakkinda = metinYaDaNull(b.about, 1000);
    const idler: string[] = Array.isArray(b.categoryIds) ? [...new Set<string>(b.categoryIds.filter((x: unknown) => typeof x === "string"))] : [];
    if (idler.length === 0) throw new IstekHatasi(400, "En az bir uzmanlık alanı seçin.");
    if (idler.length > 12) throw new IstekHatasi(400, "En fazla 12 alan seçebilirsiniz.");
    if (!idler.every((x) => /^[0-9a-f-]{36}$/i.test(x))) throw new IstekHatasi(400, "Uzmanlık alanı geçersiz.");
    const kategoriler = await pool.query(`SELECT id, name FROM categories WHERE id = ANY($1::uuid[]) AND is_active = TRUE`, [idler]);
    if (kategoriler.rows.length !== idler.length) throw new IstekHatasi(400, "Seçilen uzmanlık alanlarından biri geçerli değil.");

    let cvId: string | null = null;
    if (typeof b.cvAssetId === "string" && b.cvAssetId) {
      const cv = await pool.query(
        `SELECT id FROM media_assets WHERE id = $1 AND owner_id = $2 AND purpose = 'TechnicianCv' AND status = 'Ready'`,
        [b.cvAssetId, kullaniciId],
      );
      if (!cv.rows[0]) throw new IstekHatasi(400, "Özgeçmiş dosyası bulunamadı. Yeniden yükleyin.");
      cvId = cv.rows[0].id;
    }

    await transaction(async (db) => {
      await db.query(
        `UPDATE users SET full_name = $2, city = $3, bio = $4, experience_years = $5, expertise_areas = $6,
           cv_asset_id = COALESCE($7, cv_asset_id), approval_status = 'Pending', approval_note = NULL, applied_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [kullaniciId, ad, sehir, hakkinda, yil, kategoriler.rows.map((x) => x.name), cvId],
      );
      await db.query(`DELETE FROM technician_categories WHERE technician_id = $1`, [kullaniciId]);
      for (const k of kategoriler.rows) {
        await db.query(`INSERT INTO technician_categories (technician_id, category_id) VALUES ($1, $2)`, [kullaniciId, k.id]);
      }
      await yoneticilereBildir(
        db,
        "General",
        "Yeni usta başvurusu",
        `${ad} · ${yil} yıl deneyim · ${kategoriler.rows.map((x) => x.name).join(", ")}. Yönetim → Ustalar'dan inceleyin.`,
      );
    });
    const r = await pool.query(BASVURU_SECIMI, [kullaniciId]);
    return basari(res, basvuruDonustur(r.rows[0], tabanAdres(req)), 201);
  }),
);

export default router;
