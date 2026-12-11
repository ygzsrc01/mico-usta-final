import { Router } from "express";
import { pool } from "../db.js";
import { metinYaDaNull, sar } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli, type AuthRequest } from "../lib/kimlik.js";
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

export default router;
