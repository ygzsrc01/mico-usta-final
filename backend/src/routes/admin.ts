import { Router } from "express";
import { pool } from "../db.js";
import { ustaAta } from "../lib/atama.js";
import { bildirimOlustur } from "../lib/bildirim.js";
import { bugunIstanbul, gunMu, metinYaDaNull, sar, transaction } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli } from "../lib/kimlik.js";
import { gecmiseYaz, gunYazi, TALEP_SECIMI, ozeteDonustur, talepKodu } from "../lib/talep.js";

// Operasyon ekibi (Admin rolü) uçları. Mobilde yönetici ekranı yok; bu uçlar Postman/curl ile
// ya da ileride yapılacak bir yönetim paneliyle kullanılır. Örnekler README'de.
const router = Router();
router.use(kimlikDogrula, rolGerekli("Admin"));

// GET /api/admin/technicians — aktif ustalar ve ellerindeki açık iş sayısı
router.get(
  "/technicians",
  sar("USTA LİSTESİ", async (_req, res) => {
    const sonuc = await pool.query(
      `SELECT u.id, u.full_name, u.phone, u.expertise_areas, u.city, u.experience_years,
              COUNT(sr.id) FILTER (WHERE sr.status IN ('Requested','Quoted','Approved','Started'))::int AS acik_is
       FROM users u
       LEFT JOIN service_requests sr ON sr.technician_id = u.id
       WHERE u.role = 'Technician' AND u.is_active = TRUE AND u.approval_status = 'Approved'
       GROUP BY u.id
       ORDER BY u.full_name NULLS LAST`,
    );
    return basari(
      res,
      sonuc.rows.map((r) => ({
        id: r.id,
        fullName: r.full_name,
        phoneNumber: r.phone,
        openJobCount: r.acik_is,
        expertiseAreas: r.expertise_areas ?? [],
        city: r.city,
        experienceYears: r.experience_years,
      })),
    );
  }),
);

// GET /api/admin/requests?status=Requested&unassigned=true
router.get(
  "/requests",
  sar("YÖNETİCİ TALEP LİSTESİ", async (req, res) => {
    const durum = typeof req.query.status === "string" ? req.query.status : null;
    const atanmamis = req.query.unassigned === "true";
    const sonuc = await pool.query(
      `${TALEP_SECIMI}
       WHERE ($1::varchar IS NULL OR sr.status = $1)
         AND ($2 = FALSE OR sr.technician_id IS NULL)
       ORDER BY sr.created_at DESC
       LIMIT 200`,
      [durum, atanmamis],
    );
    const k = { id: req.userId!, rol: "Admin" as const };
    return basari(
      res,
      sonuc.rows.map((r) => ({
        ...ozeteDonustur(r, k),
        customerName: r.customer_name,
        technicianId: r.technician_id,
        assignmentAccepted: Boolean(r.assignment_accepted_at),
      })),
    );
  }),
);

// POST /api/admin/requests  { customerId, boatId, serviceCategoryId, marinaId, appointmentDate, note, isPriority, technicianId? }
// Operasyon ekibinin müşteri adına açtığı servis emri (telefonla gelen talepler gibi). Usta seçilirse hemen atanır.
router.post(
  "/requests",
  sar("YENİ SERVİS EMRİ", async (req, res) => {
    const b = req.body ?? {};
    const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
    if (!uuid(b.customerId) || !uuid(b.boatId) || !uuid(b.serviceCategoryId) || !uuid(b.marinaId)) {
      throw new IstekHatasi(400, "Müşteri, tekne, kategori ve marina zorunludur.");
    }
    if (!gunMu(b.appointmentDate)) throw new IstekHatasi(400, "Geçersiz randevu tarihi.");
    const gun = String(b.appointmentDate).slice(0, 10);
    if (gun < bugunIstanbul()) throw new IstekHatasi(400, "Randevu günü geçmiş bir tarih olamaz.");
    const not = metinYaDaNull(b.note, 2000);

    const talepId = await transaction(async (db) => {
      const tekne = await db.query(`SELECT id FROM boats WHERE id = $1 AND user_id = $2 AND is_active`, [b.boatId, b.customerId]);
      if (!tekne.rows[0]) throw new IstekHatasi(400, "Tekne bu müşteriye ait değil.");
      const kat = await db.query(`SELECT name FROM categories WHERE id = $1 AND is_active`, [b.serviceCategoryId]);
      if (!kat.rows[0]) throw new IstekHatasi(400, "Kategori bulunamadı.");
      const marina = await db.query(`SELECT name, address FROM marinas WHERE id = $1`, [b.marinaId]);
      if (!marina.rows[0]) throw new IstekHatasi(400, "Marina bulunamadı.");
      const r = await db.query(
        `INSERT INTO service_requests (customer_id, boat_id, category_id, marina_id, description, status, requested_date,
           appointment_date, address, is_priority, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, 'Requested', NOW(), $6::date, $7, $8, NOW(), NOW()) RETURNING id`,
        [b.customerId, b.boatId, b.serviceCategoryId, b.marinaId, not ? `Müşteri açıklaması: ${not}` : null, gun, marina.rows[0].address || null, b.isPriority === true],
      );
      const id = r.rows[0].id as string;
      await gecmiseYaz(db, id, null, "Requested", req.userId!, "Servis emri operasyon ekibi tarafından oluşturuldu.");
      await bildirimOlustur(
        db,
        b.customerId,
        "RequestCreated",
        "Servis emriniz oluşturuldu",
        `${kat.rows[0].name} · ${marina.rows[0].name} · ${gunYazi(gun)} (${talepKodu(id)})`,
        id,
      );
      if (uuid(b.technicianId)) await ustaAta(db, id, b.technicianId);
      return id;
    });
    return basari(res, { serviceRequestId: talepId, code: talepKodu(talepId) }, 201);
  }),
);

// POST /api/admin/requests/:id/assign  { technicianId }
router.post(
  "/requests/:id/assign",
  sar("USTA ATAMA", async (req, res) => {
    const id = String(req.params.id);
    const ustaId = req.body?.technicianId;
    if (typeof ustaId !== "string") throw new IstekHatasi(400, "technicianId zorunludur.");

    const usta = await transaction(async (db) => {
      const onceki = await db.query(`SELECT technician_id FROM service_requests WHERE id = $1`, [id]);
      const eskiUsta = onceki.rows[0]?.technician_id as string | undefined;
      const atanan = await ustaAta(db, id, ustaId);
      if (eskiUsta && eskiUsta !== ustaId) {
        await bildirimOlustur(db, eskiUsta, "General", "İş başka ustaya aktarıldı", `${talepKodu(id)} artık size atanmış değil.`, id);
      }
      return atanan;
    });
    return basari(res, { id, code: talepKodu(id), technicianId: usta.id, technicianName: usta.full_name });
  }),
);

// GET /api/admin/appointment-changes — bekleyen randevu değişikliği istekleri
router.get(
  "/appointment-changes",
  sar("RANDEVU İSTEKLERİ", async (_req, res) => {
    const sonuc = await pool.query(
      `SELECT a.id, a.request_id, to_char(a.requested_date, 'YYYY-MM-DD') AS requested_day, a.reason, a.created_at,
              to_char(sr.appointment_date, 'YYYY-MM-DD') AS current_day, u.full_name AS customer_name
       FROM appointment_change_requests a
       JOIN service_requests sr ON sr.id = a.request_id
       JOIN users u ON u.id = a.requested_by
       WHERE a.status = 'Pending'
       ORDER BY a.created_at ASC`,
    );
    return basari(
      res,
      sonuc.rows.map((r) => ({
        id: r.id,
        serviceRequestId: r.request_id,
        code: talepKodu(r.request_id),
        customerName: r.customer_name,
        currentAppointmentDate: r.current_day,
        requestedAppointmentDate: r.requested_day,
        reason: r.reason,
        requestedAt: r.created_at,
      })),
    );
  }),
);

// POST /api/admin/appointment-changes/:id/approve | /reject  { note }
for (const karar of ["approve", "reject"] as const) {
  router.post(
    `/appointment-changes/:id/${karar}`,
    sar("RANDEVU KARARI", async (req, res) => {
      const not = metinYaDaNull(req.body?.note, 500);
      const sonuc = await transaction(async (db) => {
        const istek = await db.query(
          `SELECT a.id, a.request_id, a.requested_slot, a.status AS istek_durumu,
                  to_char(a.requested_date, 'YYYY-MM-DD') AS requested_day, sr.status AS talep_durumu, sr.customer_id,
                  sr.technician_id, sr.assignment_accepted_at, to_char(sr.appointment_date, 'YYYY-MM-DD') AS current_day
           FROM appointment_change_requests a
           JOIN service_requests sr ON sr.id = a.request_id
           WHERE a.id = $1 FOR UPDATE OF a, sr`,
          [req.params.id],
        );
        const a = istek.rows[0];
        if (!a) throw new IstekHatasi(404, "Randevu değişikliği isteği bulunamadı.");
        if (a.istek_durumu !== "Pending") throw new IstekHatasi(409, "Bu istek zaten sonuçlandırılmış.");

        await db.query(
          `UPDATE appointment_change_requests SET status = $2, resolved_by = $3, resolution_note = $4, resolved_at = NOW() WHERE id = $1`,
          [a.id, karar === "approve" ? "Approved" : "Rejected", req.userId, not],
        );
        const kod = talepKodu(a.request_id);

        if (karar === "approve") {
          await db.query(
            `UPDATE service_requests SET appointment_date = $2::date, appointment_slot = COALESCE($3, appointment_slot), updated_at = NOW() WHERE id = $1`,
            [a.request_id, a.requested_day, a.requested_slot],
          );
          // Durum değişmez; zaman çizelgesinde görünmesi için aynı durumla bir adım yazılır.
          await gecmiseYaz(db, a.request_id, a.talep_durumu, a.talep_durumu, req.userId!, `Randevu ${gunYazi(a.current_day)} → ${gunYazi(a.requested_day)} olarak değiştirildi.`);
          await bildirimOlustur(db, a.customer_id, "AppointmentChangeApproved", "Randevunuz değiştirildi", `${kod} için yeni randevu günü: ${gunYazi(a.requested_day)}.`, a.request_id);
          if (a.technician_id && a.assignment_accepted_at) {
            await bildirimOlustur(db, a.technician_id, "AppointmentChangeApproved", "Randevu günü değişti", `${kod}: ${gunYazi(a.current_day)} → ${gunYazi(a.requested_day)}.`, a.request_id);
          }
        } else {
          await bildirimOlustur(
            db,
            a.customer_id,
            "AppointmentChangeRejected",
            "Randevu değişikliği yapılamadı",
            `${kod} için ${gunYazi(a.requested_day)} uygun değil, randevunuz ${gunYazi(a.current_day)} olarak kaldı.${not ? ` ${not}` : ""}`,
            a.request_id,
          );
        }
        return { id: a.id, serviceRequestId: a.request_id, status: karar === "approve" ? "Approved" : "Rejected" };
      });
      return basari(res, sonuc);
    }),
  );
}

export default router;
