import { Router } from "express";
import { pool } from "../db.js";
import { sar } from "../lib/islem.js";
import { kdvDahil } from "../lib/talep.js";
import { basari, kimlikDogrula, rolGerekli, type AuthRequest } from "../lib/kimlik.js";

// Ana sayfa özetleri. Usta: Genel Bakış göstergeleri (açık iş, bugünkü iş, bu ay biten, toplam, puan).
const router = Router();
router.use(kimlikDogrula);

router.get(
  "/technician",
  rolGerekli("Technician"),
  sar("USTA GENEL BAKIŞ", async (req, res) => {
    const ustaId = (req as AuthRequest).userId!;
    const r = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status IN ('Requested','Quoted','Approved','Started'))::int AS acik,
         COUNT(*) FILTER (WHERE status IN ('Requested','Quoted','Approved','Started')
                            AND (appointment_date AT TIME ZONE 'Europe/Istanbul')::date = (NOW() AT TIME ZONE 'Europe/Istanbul')::date)::int AS bugun,
         COUNT(*) FILTER (WHERE status = 'Requested' AND assignment_accepted_at IS NULL)::int AS kabul_bekleyen,
         COUNT(*) FILTER (WHERE status = 'Completed'
                            AND date_trunc('month', completed_at AT TIME ZONE 'Europe/Istanbul') = date_trunc('month', NOW() AT TIME ZONE 'Europe/Istanbul'))::int AS bu_ay,
         COUNT(*) FILTER (WHERE status = 'Completed')::int AS toplam
       FROM service_requests WHERE technician_id = $1`,
      [ustaId],
    );
    const s = r.rows[0];
    // Puan: müşteri değerlendirmeleri (tablo varsa). Yoksa null döner.
    let puan: number | null = null;
    let puanSayisi = 0;
    const tablo = await pool.query(`SELECT to_regclass('public.service_ratings') AS t`);
    if (tablo.rows[0].t) {
      const p = await pool.query(
        `SELECT AVG(rating)::numeric(3,2) AS ort, COUNT(*)::int AS adet FROM service_ratings WHERE technician_id = $1`,
        [ustaId],
      );
      puan = p.rows[0].ort === null ? null : Number(p.rows[0].ort);
      puanSayisi = p.rows[0].adet;
    }
    return basari(res, {
      openCount: s.acik,
      todayCount: s.bugun,
      awaitingAcceptanceCount: s.kabul_bekleyen,
      completedThisMonth: s.bu_ay,
      completedTotal: s.toplam,
      rating: puan,
      ratingCount: puanSayisi,
    });
  }),
);

// Ustanın iş yaptığı / atandığı tekneler: tekne bilgisi, sahibi, marina, servis kaydı sayısı ve son iş.
router.get(
  "/technician/boats",
  rolGerekli("Technician"),
  sar("USTA TEKNELERİ", async (req, res) => {
    const r = await pool.query(
      `SELECT b.id, b.name, b.brand, b.model, b.year, b.boat_type, b.home_marina_name, b.engine_manufacturer,
              u.full_name AS sahip,
              (SELECT COUNT(*)::int FROM service_records sr WHERE sr.boat_id = b.id) AS kayit,
              (SELECT hours FROM engine_hours e WHERE e.boat_id = b.id ORDER BY recorded_at DESC LIMIT 1) AS motor,
              MAX(q.created_at) AS son_is,
              BOOL_OR(q.status IN ('Requested','Quoted','Approved','Started')) AS acik
       FROM service_requests q
       JOIN boats b ON b.id = q.boat_id
       JOIN users u ON u.id = b.user_id
       WHERE q.technician_id = $1
       GROUP BY b.id, u.full_name
       ORDER BY acik DESC, son_is DESC`,
      [(req as AuthRequest).userId],
    );
    return basari(
      res,
      r.rows.map((b) => ({
        id: b.id,
        name: b.name,
        model: [b.brand, b.model].filter(Boolean).join(" ") || null,
        year: b.year,
        boatType: b.boat_type,
        marinaName: b.home_marina_name,
        engineManufacturer: b.engine_manufacturer,
        engineHours: b.motor === null ? null : Number(b.motor),
        ownerName: b.sahip,
        serviceRecordCount: b.kayit,
        hasOpenJob: Boolean(b.acik),
      })),
    );
  }),
);

// Yönetici Gösterge Paneli: filo, müşteri, usta, gelir sayıları; servis durumu ve abonelik dağılımı; son hareketler.
router.get(
  "/admin",
  rolGerekli("Admin"),
  sar("YÖNETİCİ GÖSTERGE PANELİ", async (_req, res) => {
    const sayilar = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM boats WHERE is_active)::int AS tekne,
         (SELECT COUNT(*) FROM boats WHERE is_active AND created_at >= date_trunc('month', NOW()))::int AS tekne_bu_ay,
         (SELECT COUNT(DISTINCT boat_id) FROM service_requests WHERE status IN ('Approved','Started'))::int AS serviste,
         (SELECT COUNT(*) FROM service_requests WHERE status = 'Requested' AND (technician_id IS NULL OR assignment_accepted_at IS NULL))::int AS bekleyen,
         (SELECT COUNT(*) FROM service_requests WHERE status = 'Requested' AND technician_id IS NULL)::int AS atanmamis,
         (SELECT COUNT(*) FROM appointment_change_requests WHERE status = 'Pending')::int AS randevu,
         (SELECT COUNT(*) FROM users WHERE role = 'Customer' AND is_active)::int AS musteri,
         (SELECT COUNT(*) FROM users WHERE role = 'Technician' AND is_active)::int AS usta,
         (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'Succeeded'
            AND date_trunc('month', completed_at AT TIME ZONE 'Europe/Istanbul') = date_trunc('month', NOW() AT TIME ZONE 'Europe/Istanbul')) AS gelir_bu_ay,
         (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'Succeeded'
            AND date_trunc('month', completed_at AT TIME ZONE 'Europe/Istanbul') = date_trunc('month', (NOW() - INTERVAL '1 month') AT TIME ZONE 'Europe/Istanbul')) AS gelir_gecen_ay,
         (SELECT COUNT(*) FROM service_requests WHERE status = 'Completed' AND date_trunc('year', completed_at) = date_trunc('year', NOW()))::int AS servis_bu_yil`,
    );
    const durumlar = await pool.query(`SELECT status, COUNT(*)::int AS adet FROM service_requests GROUP BY status`);
    let abonelik: { plan: string; count: number }[] = [];
    if ((await pool.query(`SELECT to_regclass('public.boat_subscriptions') AS t`)).rows[0].t) {
      const a = await pool.query(
        `SELECT COALESCE(p.name, 'İş başı') AS plan, COUNT(b.id)::int AS adet
         FROM boats b
         LEFT JOIN boat_subscriptions bs ON bs.boat_id = b.id AND bs.status = 'Active'
         LEFT JOIN subscription_plans p ON p.id = bs.plan_id
         WHERE b.is_active
         GROUP BY 1 ORDER BY 2 DESC`,
      );
      abonelik = a.rows.map((r) => ({ plan: r.plan, count: r.adet }));
    }
    // Her talep için yalnız son hareket.
    const son = await pool.query(
      `SELECT * FROM (
       SELECT DISTINCT ON (h.request_id) h.request_id, h.to_status, h.created_at, COALESCE(s.name, c.name, 'Hizmet') AS hizmet, b.name AS tekne,
              t.full_name AS usta, q.amount
       FROM service_request_status_history h
       JOIN service_requests sr ON sr.id = h.request_id
       LEFT JOIN services s ON s.id = sr.service_id
       LEFT JOIN categories c ON c.id = sr.category_id
       LEFT JOIN boats b ON b.id = sr.boat_id
       LEFT JOIN users t ON t.id = sr.technician_id
       LEFT JOIN LATERAL (SELECT amount FROM quotes WHERE request_id = sr.id AND status <> 'Rejected' ORDER BY created_at DESC LIMIT 1) q ON TRUE
       ORDER BY h.request_id, h.created_at DESC
       ) x ORDER BY created_at DESC LIMIT 8`,
    );
    const x = sayilar.rows[0];
    const gelir = Number(x.gelir_bu_ay);
    const gecen = Number(x.gelir_gecen_ay);
    return basari(res, {
      boatCount: x.tekne,
      boatsAddedThisMonth: x.tekne_bu_ay,
      boatsInService: x.serviste,
      pendingCount: x.bekleyen,
      unassignedCount: x.atanmamis,
      appointmentChangeCount: x.randevu,
      customerCount: x.musteri,
      technicianCount: x.usta,
      revenueThisMonth: gelir,
      revenueChangePercent: gecen > 0 ? Math.round(((gelir - gecen) / gecen) * 100) : null,
      completedThisYear: x.servis_bu_yil,
      statusDistribution: durumlar.rows.map((r) => ({ status: r.status, count: r.adet })),
      subscriptionDistribution: abonelik,
      recentActivity: son.rows.map((r) => ({
        serviceRequestId: r.request_id,
        status: r.to_status,
        at: r.created_at,
        serviceName: r.hizmet,
        boatName: r.tekne,
        technicianName: r.usta,
        amount: r.amount === null ? null : kdvDahil(Number(r.amount)),
      })),
    });
  }),
);

export default router;
