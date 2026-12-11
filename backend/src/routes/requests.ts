import { Router } from "express";
import { kullanilabilirHak } from "../lib/abonelik.js";
import { bildirimOlustur, yoneticilereBildir } from "../lib/bildirim.js";
import { enUygunUstayiBul, otomatikAtamaAcik, ustaAta } from "../lib/atama.js";
import { bugunIstanbul, gunMu, metinYaDaNull, sar, transaction } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli, type AuthRequest } from "../lib/kimlik.js";
import {
  AKTIF_DURUMLAR,
  durumDegistir,
  ekleriBagla,
  erisimKosulu,
  GECMIS_DURUMLAR,
  gecmiseYaz,
  KDV_ORANI,
  ozeteDonustur,
  tabanAdres,
  TALEP_SECIMI,
  takvimeDonustur,
  talepDetayiGetir,
  talepKodu,
  gunYazi,
  talepSatiriGetir,
  type Kullanici,
  type TalepDurumu,
} from "../lib/talep.js";
import { pool } from "../db.js";
import { odemeModu, teklifiOnayla } from "../lib/onay.js";

const router = Router();
router.use(kimlikDogrula);

const kullanici = (req: AuthRequest): Kullanici => ({ id: req.userId!, rol: req.userRole! });
const hizmetAdi = (row: any) => row.service_name || row.category_name || "Hizmet";

// İşlem sonrası güncel talep detayını döndürür (mobil her işlemden sonra TalepDetayi bekler).
const detayDon = async (req: AuthRequest, talepId: string) =>
  talepDetayiGetir(talepId, kullanici(req), tabanAdres(req));

function durumBekle(row: any, ...durumlar: TalepDurumu[]) {
  if (!durumlar.includes(row.status)) {
    throw new IstekHatasi(409, "Talebin şu anki durumunda bu işlem yapılamaz.");
  }
}

// ==================================================================
// LİSTELEME, TAKVİM, DETAY (tüm roller; rol görünürlüğü daraltır)
// ==================================================================

// GET /api/requests?scope=Active|Past&page=&pageSize=
router.get(
  "/",
  sar("TALEP LİSTELEME", async (req, res) => {
    const scope = String(req.query.scope || "Active");
    if (scope !== "Active" && scope !== "Past") throw new IstekHatasi(400, "Geçersiz talep kapsamı.");

    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 50));
    const durumlar = scope === "Past" ? GECMIS_DURUMLAR : AKTIF_DURUMLAR;
    const k = kullanici(req);
    const kosul = erisimKosulu(k, 1);

    const sayim = await pool.query(
      `SELECT COUNT(*)::int AS total FROM service_requests sr WHERE ${kosul.sql} AND sr.status = ANY($2::varchar[])`,
      [kosul.deger, durumlar],
    );
    const sonuc = await pool.query(
      `${TALEP_SECIMI}
       WHERE ${kosul.sql} AND sr.status = ANY($2::varchar[])
       ORDER BY ${scope === "Active" ? "sr.appointment_date ASC NULLS LAST," : ""} sr.created_at DESC
       LIMIT $3 OFFSET $4`,
      [kosul.deger, durumlar, pageSize, (page - 1) * pageSize],
    );

    const totalCount = sayim.rows[0].total;
    return basari(res, {
      items: sonuc.rows.map((r) => ozeteDonustur(r, k)),
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
    });
  }),
);

// GET /api/requests/calendar?year=2026&month=12  (sabit adres, /:id'den ÖNCE tanımlanmalı)
router.get(
  "/calendar",
  sar("TAKVİM", async (req, res) => {
    const yil = Number(req.query.year);
    const ay = Number(req.query.month);
    if (!Number.isInteger(yil) || yil < 2000 || yil > 2100 || !Number.isInteger(ay) || ay < 1 || ay > 12) {
      throw new IstekHatasi(400, "Geçerli bir yıl ve ay girin.");
    }
    const baslangic = `${yil}-${String(ay).padStart(2, "0")}-01`;
    const k = kullanici(req);
    const kosul = erisimKosulu(k, 1);

    const sonuc = await pool.query(
      `${TALEP_SECIMI}
       WHERE ${kosul.sql}
         AND sr.status <> 'Cancelled'
         AND sr.appointment_date >= $2::date
         AND sr.appointment_date < ($2::date + INTERVAL '1 month')
       ORDER BY sr.appointment_date ASC, sr.is_priority DESC, sr.created_at ASC`,
      [kosul.deger, baslangic],
    );
    return basari(res, sonuc.rows.map(takvimeDonustur));
  }),
);

// GET /api/requests/:id
router.get(
  "/:id",
  sar("TALEP DETAYI", async (req, res) => {
    return basari(res, await detayDon(req, String(req.params.id)));
  }),
);

// ==================================================================
// MÜŞTERİ
// ==================================================================

// POST /api/requests  — yeni hizmet talebi
router.post(
  "/",
  rolGerekli("Customer"),
  sar("TALEP OLUŞTURMA", async (req, res) => {
    const { serviceCategoryId, boatId, marinaId, appointmentDate, locationNote, customerNote, isPriority, attachmentAssetIds, useSubscription } =
      req.body || {};

    if (!serviceCategoryId || !boatId || !marinaId || !appointmentDate) {
      throw new IstekHatasi(400, "Kategori, tekne, marina ve randevu günü zorunludur.");
    }
    if (!gunMu(appointmentDate)) throw new IstekHatasi(400, "Geçersiz randevu tarihi.");
    const gun = String(appointmentDate).slice(0, 10);
    if (gun < bugunIstanbul()) throw new IstekHatasi(400, "Randevu günü geçmiş bir tarih olamaz.");

    const sonuc = await transaction(async (db) => {
      const kategori = await db.query(`SELECT id, name FROM categories WHERE id = $1 AND is_active = TRUE`, [serviceCategoryId]);
      if (kategori.rows.length === 0) throw new IstekHatasi(400, "Seçilen kategori bulunamadı veya aktif değil.");

      const tekne = await db.query(`SELECT id FROM boats WHERE id = $1 AND user_id = $2 AND is_active = TRUE`, [boatId, req.userId]);
      if (tekne.rows.length === 0) throw new IstekHatasi(400, "Seçilen tekne bulunamadı.");

      const marina = await db.query(`SELECT id, name, address FROM marinas WHERE id = $1`, [marinaId]);
      if (marina.rows.length === 0) throw new IstekHatasi(400, "Seçilen marina bulunamadı.");

      // "Paket hakkımdan kullan": teknenin aktif aboneliğinde bu kategoride kalan hak olmalı.
      const hak = useSubscription === true ? await kullanilabilirHak(db, boatId, serviceCategoryId) : null;
      if (useSubscription === true && !hak) throw new IstekHatasi(409, "Bu hizmet için kullanılabilir paket hakkınız yok.");

      const aciklama = [
        customerNote ? `Müşteri açıklaması: ${String(customerNote).trim()}` : "",
        locationNote ? `Konum notu: ${String(locationNote).trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const eklenen = await db.query(
        `INSERT INTO service_requests (
           customer_id, boat_id, service_id, category_id, marina_id, description,
           status, requested_date, appointment_date, address, is_priority, created_at, updated_at
         )
         VALUES ($1, $2, NULL, $3, $4, $5, 'Requested', NOW(), $6::date, $7, $8, NOW(), NOW())
         RETURNING id, boat_id`,
        [req.userId, boatId, serviceCategoryId, marinaId, aciklama || null, gun, marina.rows[0].address || null, isPriority === true],
      );
      const talepId: string = eklenen.rows[0].id;
      if (hak) {
        await db.query(
          `UPDATE service_requests SET boat_subscription_id = $2, subscription_allowance_id = $3, subscription_extra_id = $4 WHERE id = $1`,
          [talepId, hak.abonelikId, hak.hakId, hak.ekId],
        );
      }

      await gecmiseYaz(db, talepId, null, "Requested", req.userId!, "Hizmet talebi oluşturuldu.");
      await ekleriBagla(db, talepId, req.userId!, attachmentAssetIds, "Attachment");

      const kod = talepKodu(talepId);
      await bildirimOlustur(
        db,
        req.userId!,
        "RequestCreated",
        "Talebiniz alındı",
        `${kategori.rows[0].name} talebiniz (${kod}) alındı. Usta ataması yapıldığında bildirim alacaksınız.`,
        talepId,
      );
      await yoneticilereBildir(
        db,
        "RequestCreated",
        "Yeni hizmet talebi",
        `${kategori.rows[0].name} · ${marina.rows[0].name} · ${gunYazi(gun)} (${kod})`,
        talepId,
      );

      if (otomatikAtamaAcik()) {
        const ustaId = await enUygunUstayiBul(db, null, talepId);
        if (ustaId) await ustaAta(db, talepId, ustaId);
      }

      return eklenen.rows[0];
    });

    console.log("YENİ HİZMET TALEBİ OLUŞTURULDU:", sonuc.id);
    return basari(res, { serviceRequestId: sonuc.id, paymentId: null, htmlContent: null, boatId: sonuc.boat_id }, 201);
  }),
);

// POST /api/requests/:id/withdraw  — teklif gelmeden talepten vazgeçme
router.post(
  "/:id/withdraw",
  rolGerekli("Customer"),
  sar("TALEP GERİ ÇEKME", async (req, res) => {
    const id = String(req.params.id);
    const neden = metinYaDaNull(req.body?.reason, 500);

    await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, kullanici(req), true);
      durumBekle(row, "Requested");

      await db.query(`UPDATE service_requests SET cancellation_reason = $2 WHERE id = $1`, [id, neden ?? "Müşteri talebi geri çekti."]);
      await db.query(`UPDATE appointment_change_requests SET status = 'Withdrawn', resolved_at = NOW() WHERE request_id = $1 AND status = 'Pending'`, [id]);
      await durumDegistir(db, id, row.status, "Cancelled", req.userId!, neden ? `Talep geri çekildi: ${neden}` : "Talep geri çekildi.");

      if (row.technician_id) {
        await bildirimOlustur(db, row.technician_id, "RequestWithdrawn", "Talep geri çekildi", `${hizmetAdi(row)} (${talepKodu(id)}) müşteri tarafından geri çekildi.`, id);
      }
      await yoneticilereBildir(db, "RequestWithdrawn", "Talep geri çekildi", `${talepKodu(id)}${neden ? ` · ${neden}` : ""}`, id);
    });
    return basari(res, await detayDon(req, id));
  }),
);

// POST /api/requests/:id/quote/approve  — ödemesiz teklif onayı (yalnız ODEME_MODU=kapali iken).
// ODEME_MODU=demo iken onay, demo kart ödemesiyle yapılır: POST /api/requests/:id/payment/demo (routes/payments.ts)
router.post(
  "/:id/quote/approve",
  rolGerekli("Customer"),
  sar("TEKLİF ONAYLAMA", async (req, res) => {
    const id = String(req.params.id);
    await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, kullanici(req), true);
      durumBekle(row, "Quoted");
      // Paket kapsamındaki (0 ₺) teklif ödemesiz onaylanır; diğerleri kartla (iyzico ya da demo) ödenir.
      const paketKapsami = (row.subscription_allowance_id || row.subscription_extra_id) && Number(row.quote_amount) === 0;
      if (odemeModu() !== "kapali" && !paketKapsami) throw new IstekHatasi(402, "Bu teklifi onaylamak için ödeme yapmanız gerekiyor.");
      await teklifiOnayla(db, row, req.userId!, paketKapsami ? "Paket hakkından karşılandı." : null);
    });
    return basari(res, await detayDon(req, id));
  }),
);

// POST /api/requests/:id/quote/reject  — teklifi reddetme (talep iptal olur)
router.post(
  "/:id/quote/reject",
  rolGerekli("Customer"),
  sar("TEKLİF REDDETME", async (req, res) => {
    const id = String(req.params.id);
    const neden = metinYaDaNull(req.body?.reason, 500);

    await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, kullanici(req), true);
      durumBekle(row, "Quoted");

      await db.query(`UPDATE quotes SET status = 'Rejected', reject_reason = $2, decided_at = NOW() WHERE id = $1`, [row.quote_id, neden]);
      await db.query(`UPDATE service_requests SET cancellation_reason = $2 WHERE id = $1`, [id, neden ? `Teklif reddedildi: ${neden}` : "Teklif reddedildi."]);
      await db.query(`UPDATE appointment_change_requests SET status = 'Withdrawn', resolved_at = NOW() WHERE request_id = $1 AND status = 'Pending'`, [id]);
      // Yarım kalmış (ödeme sayfası açılmış ama tamamlanmamış) ödemeler kapatılır.
      await db.query(`UPDATE payments SET status = 'Failed', failure_reason = 'Teklif reddedildi', completed_at = NOW() WHERE request_id = $1 AND status = 'RequiresAction'`, [id]);
      await durumDegistir(db, id, row.status, "Cancelled", req.userId!, neden ? `Teklif reddedildi: ${neden}` : "Teklif reddedildi.");

      if (row.technician_id) {
        await bildirimOlustur(db, row.technician_id, "QuoteRejected", "Teklifiniz reddedildi", `${hizmetAdi(row)} (${talepKodu(id)})${neden ? `: ${neden}` : ""}`, id);
      }
      await yoneticilereBildir(db, "QuoteRejected", "Teklif reddedildi", `${talepKodu(id)}${neden ? ` · ${neden}` : ""}`, id);
    });
    return basari(res, await detayDon(req, id));
  }),
);

// POST /api/requests/:id/appointment-change  — yeni gün isteği (yönetici onaylayınca randevu değişir)
router.post(
  "/:id/appointment-change",
  rolGerekli("Customer"),
  sar("RANDEVU DEĞİŞİKLİĞİ", async (req, res) => {
    const id = String(req.params.id);
    const { appointmentDate, appointmentSlot } = req.body || {};
    const neden = metinYaDaNull(req.body?.reason, 500);

    if (!gunMu(appointmentDate)) throw new IstekHatasi(400, "Geçerli bir gün seçin.");
    const gun = String(appointmentDate).slice(0, 10);
    if (gun < bugunIstanbul()) throw new IstekHatasi(400, "Geçmiş bir gün seçilemez.");

    await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, kullanici(req), true);
      durumBekle(row, "Requested", "Quoted", "Approved");
      if (row.appointment_day === gun) throw new IstekHatasi(400, "Seçtiğiniz gün mevcut randevu ile aynı.");

      const bekleyen = await db.query(`SELECT id FROM appointment_change_requests WHERE request_id = $1 AND status = 'Pending'`, [id]);
      if (bekleyen.rows.length > 0) throw new IstekHatasi(409, "Bu iş için zaten bekleyen bir randevu değişikliği isteğiniz var.");

      await db.query(
        `INSERT INTO appointment_change_requests (id, request_id, requested_by, requested_date, requested_slot, reason, status, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3::date, $4, $5, 'Pending', NOW())`,
        [id, req.userId, gun, typeof appointmentSlot === "string" ? appointmentSlot.slice(0, 20) : null, neden],
      );

      const metin = `${talepKodu(id)}: ${gunYazi(row.appointment_day)} → ${gunYazi(gun)}${neden ? ` · ${neden}` : ""}`;
      await yoneticilereBildir(db, "AppointmentChangeRequested", "Randevu değişikliği isteği", metin, id);
      if (row.technician_id && row.assignment_accepted_at) {
        await bildirimOlustur(db, row.technician_id, "AppointmentChangeRequested", "Müşteri randevu değişikliği istedi", metin, id);
      }
    });
    return basari(res, await detayDon(req, id));
  }),
);

// DELETE /api/requests/:id/appointment-change  — bekleyen isteği geri çekme
router.delete(
  "/:id/appointment-change",
  rolGerekli("Customer"),
  sar("RANDEVU İSTEĞİ GERİ ÇEKME", async (req, res) => {
    const id = String(req.params.id);
    await transaction(async (db) => {
      await talepSatiriGetir(db, id, kullanici(req), true);
      const sonuc = await db.query(
        `UPDATE appointment_change_requests SET status = 'Withdrawn', resolved_at = NOW()
         WHERE request_id = $1 AND status = 'Pending' RETURNING id`,
        [id],
      );
      if (sonuc.rows.length === 0) throw new IstekHatasi(404, "Bekleyen randevu değişikliği isteği yok.");
      await yoneticilereBildir(db, "General", "Randevu isteği geri çekildi", `${talepKodu(id)} için randevu değişikliği isteği geri çekildi.`, id);
    });
    return basari(res, await detayDon(req, id));
  }),
);

// ==================================================================
// USTA
// ==================================================================

// Usta işlemlerinde ortak kontrol: talep bu ustaya atanmış ve (gerekirse) kabul edilmiş olmalı.
async function ustaninIsi(db: any, req: AuthRequest, kabulGerekli = true) {
  const row = await talepSatiriGetir(db, String(req.params.id), kullanici(req), true);
  if (kabulGerekli && !row.assignment_accepted_at) throw new IstekHatasi(409, "Önce atamayı kabul etmelisiniz.");
  return row;
}

// POST /api/requests/:id/assignment/accept
router.post(
  "/:id/assignment/accept",
  rolGerekli("Technician"),
  sar("ATAMA KABUL", async (req, res) => {
    const id = String(req.params.id);
    await transaction(async (db) => {
      const row = await ustaninIsi(db, req, false);
      if (row.assignment_accepted_at) throw new IstekHatasi(409, "Bu atamayı zaten kabul ettiniz.");
      durumBekle(row, "Requested");

      await db.query(
        `UPDATE service_requests SET assignment_accepted_at = NOW(), assignment_pending_until = NULL, updated_at = NOW() WHERE id = $1`,
        [id],
      );
      const usta = row.technician_name || "Ustanız";
      await bildirimOlustur(db, row.customer_id, "AssignmentAccepted", "Ustanız atandı", `${usta}, ${hizmetAdi(row)} talebiniz (${talepKodu(id)}) için ${gunYazi(row.appointment_day)} günü keşfe gelecek.`, id);
      await yoneticilereBildir(db, "AssignmentAccepted", "Usta atamayı kabul etti", `${usta} · ${talepKodu(id)}`, id);
    });
    return basari(res, await detayDon(req, id));
  }),
);

// POST /api/requests/:id/assignment/decline  { reason }
router.post(
  "/:id/assignment/decline",
  rolGerekli("Technician"),
  sar("ATAMA RED", async (req, res) => {
    const id = String(req.params.id);
    const neden = metinYaDaNull(req.body?.reason, 500);
    if (!neden) throw new IstekHatasi(400, "Red nedenini yazın.");

    await transaction(async (db) => {
      const row = await ustaninIsi(db, req, false);
      if (row.assignment_accepted_at) throw new IstekHatasi(409, "Kabul ettiğiniz bir işi buradan reddedemezsiniz, operasyon ekibine yazın.");

      await db.query(
        `UPDATE service_requests SET technician_id = NULL, assignment_pending_until = NULL, updated_at = NOW() WHERE id = $1`,
        [id],
      );
      await db.query(
        `INSERT INTO service_request_logs (id, request_id, user_id, description, is_internal, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, TRUE, NOW())`,
        [id, req.userId, `Usta atamayı reddetti: ${neden}`],
      );
      await yoneticilereBildir(db, "AssignmentDeclined", "Usta atamayı reddetti", `${row.technician_name ?? "Usta"} · ${talepKodu(id)}: ${neden}`, id);

      // Otomatik atama açıksa başka bir ustaya aktar.
      if (otomatikAtamaAcik()) {
        const yeni = await enUygunUstayiBul(db, req.userId!, id);
        if (yeni) await ustaAta(db, id, yeni);
      }
    });
    // Usta artık bu işi göremez; mobil ekranı tazelemeye çalışınca 404 almasın diye özet döner.
    return basari(res, { id, code: talepKodu(id), status: "Requested", declined: true });
  }),
);

// POST /api/requests/:id/quote  { amount, note, assetIds }  — keşif sonrası fiyat teklifi
router.post(
  "/:id/quote",
  rolGerekli("Technician"),
  sar("TEKLİF VERME", async (req, res) => {
    const id = String(req.params.id);
    const tutar = Number(req.body?.amount);
    const not = metinYaDaNull(req.body?.note);
    if (!Number.isFinite(tutar) || tutar < 0 || tutar > 10_000_000) throw new IstekHatasi(400, "Geçerli bir teklif tutarı girin.");

    await transaction(async (db) => {
      const row = await ustaninIsi(db, req);
      durumBekle(row, "Requested");
      if (tutar === 0 && !row.subscription_allowance_id && !row.subscription_extra_id) throw new IstekHatasi(400, "Geçerli bir teklif tutarı girin.");

      await db.query(
        `INSERT INTO quotes (id, request_id, technician_id, amount, description, status, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Pending', NOW())`,
        [id, req.userId, tutar, not],
      );
      await durumDegistir(db, id, row.status, "Quoted", req.userId!, `Teklif: ${Math.round(tutar * (1 + KDV_ORANI / 100)).toLocaleString("tr-TR")} ₺ (KDV dahil).${not ? ` ${not}` : ""}`);

      // Tespit fotoğrafları, müşterinin süreçte görmesi için bir günlük kaydına bağlanır.
      if (Array.isArray(req.body?.assetIds) && req.body.assetIds.length > 0) {
        const gunluk = await db.query(
          `INSERT INTO service_request_logs (id, request_id, user_id, description, is_internal, created_at)
           VALUES (gen_random_uuid(), $1, $2, 'Keşif tespit fotoğrafları', FALSE, clock_timestamp()) RETURNING id`,
          [id, req.userId],
        );
        await ekleriBagla(db, id, req.userId!, req.body.assetIds, "QuotePhoto", gunluk.rows[0].id);
      }

      const toplam = Math.round(tutar * (1 + KDV_ORANI / 100));
      await bildirimOlustur(db, row.customer_id, "QuoteReceived", "Teklifiniz hazır", `${hizmetAdi(row)} (${talepKodu(id)}) için teklif: ${toplam.toLocaleString("tr-TR")} ₺ (KDV dahil). Onaylamak için işi açın.`, id);
    });
    return basari(res, await detayDon(req, id));
  }),
);

// POST /api/requests/:id/status  { status: "Started" | "Completed", note, assetIds, engineHours, report }
router.post(
  "/:id/status",
  rolGerekli("Technician"),
  sar("DURUM GÜNCELLEME", async (req, res) => {
    const id = String(req.params.id);
    const { status, engineHours, report, assetIds } = req.body || {};
    const not = metinYaDaNull(req.body?.note);

    await transaction(async (db) => {
      const row = await ustaninIsi(db, req);

      if (status === "Started") {
        durumBekle(row, "Approved");
        await durumDegistir(db, id, row.status, "Started", req.userId!, not ?? "Usta işe başladı.");
        await ekleriBagla(db, id, req.userId!, assetIds, "LogPhoto");
        await bildirimOlustur(db, row.customer_id, "JobStarted", "İşiniz başladı", `${row.technician_name ?? "Ustanız"}, ${hizmetAdi(row)} (${talepKodu(id)}) işine başladı.`, id);
        return;
      }

      if (status !== "Completed") throw new IstekHatasi(400, "Geçersiz durum. Yalnız Started veya Completed gönderilebilir.");
      durumBekle(row, "Started");

      const ozet = metinYaDaNull(report?.workSummary);
      if (!ozet) throw new IstekHatasi(400, "İşi tamamlamak için yapılan iş özetini yazın.");
      const parcalar = Array.isArray(report?.parts) ? report.parts.filter((p: unknown) => typeof p === "string" && p.trim()).slice(0, 50) : [];
      const oneriler = metinYaDaNull(report?.recommendations, 1000);

      let saat: number | null = null;
      if (engineHours !== null && engineHours !== undefined && engineHours !== "") {
        saat = Number(engineHours);
        if (!Number.isFinite(saat) || saat < 0) throw new IstekHatasi(400, "Motor saati geçerli değil.");
      }

      // 1) Tamamlama günlüğü ve fotoğrafları
      const gunlukMetni = [`İş tamamlandı. ${ozet}`, parcalar.length ? `Parçalar: ${parcalar.join(", ")}` : "", oneriler ? `Öneriler: ${oneriler}` : ""]
        .filter(Boolean)
        .join("\n");
      const gunluk = await db.query(
        `INSERT INTO service_request_logs (id, request_id, user_id, description, is_internal, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, FALSE, clock_timestamp()) RETURNING id`,
        [id, req.userId, gunlukMetni],
      );
      await ekleriBagla(db, id, req.userId!, assetIds, "CompletionPhoto", gunluk.rows[0].id);

      const yapilanlar = await db.query(
        `SELECT description FROM service_request_logs WHERE request_id = $1 AND is_work_item ORDER BY created_at`,
        [id],
      );
      const isMaddeleri = yapilanlar.rows.map((r) => r.description as string);

      // 2) Tekne karnesine Miço Usta servis kaydı ve gider
      const tutar = row.quote_amount === null ? null : Math.round(Number(row.quote_amount) * (1 + KDV_ORANI / 100) * 100) / 100;
      if (row.boat_id) {
        await db.query(
          `INSERT INTO service_records
             (id, boat_id, title, description, service_date, cost, source, notes, provider_name, engine_hours, parts, currency, service_request_id, work_items, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, CURRENT_DATE, $4, 'MicoUsta', $5, $6, $7, $8::jsonb, 'TRY', $9, $10::jsonb, NOW())`,
          [row.boat_id, hizmetAdi(row), ozet, tutar, oneriler, `Miço Usta · ${row.technician_name ?? "Usta"}`, saat, JSON.stringify(parcalar), id, JSON.stringify(isMaddeleri)],
        );
        if (tutar !== null && tutar > 0) {
          await db.query(
            `INSERT INTO boat_expenses (id, boat_id, title, amount, expense_date, description, category, currency, source, created_at)
             VALUES (gen_random_uuid(), $1, $2, $3, CURRENT_DATE, $4, 'Maintenance', 'TRY', 'MicoUsta', NOW())`,
            [row.boat_id, `${hizmetAdi(row)} (${talepKodu(id)})`, tutar, `${hizmetAdi(row)} (${talepKodu(id)})`],
          );
        }
        // 3) Motor saati (önceki kayıttan düşükse yazılmaz, iş yine tamamlanır)
        if (saat !== null) {
          const onceki = await db.query(`SELECT hours FROM engine_hours WHERE boat_id = $1 ORDER BY recorded_at DESC, id DESC LIMIT 1`, [row.boat_id]);
          if (onceki.rows.length === 0 || saat >= Number(onceki.rows[0].hours)) {
            await db.query(
              `INSERT INTO engine_hours (id, boat_id, hours, recorded_at, recorded_by_owner, recorded_by, service_request_id)
               VALUES (gen_random_uuid(), $1, $2, NOW(), FALSE, $3, $4)`,
              [row.boat_id, saat, req.userId, id],
            );
          }
        }
      }

      await durumDegistir(db, id, row.status, "Completed", req.userId!, "İş tamamlandı.");
      await bildirimOlustur(db, row.customer_id, "JobCompleted", "İşiniz tamamlandı", `${hizmetAdi(row)} (${talepKodu(id)}) tamamlandı. Servis raporu tekne karnenize eklendi.`, id);
      await yoneticilereBildir(db, "JobCompleted", "İş tamamlandı", `${row.technician_name ?? "Usta"} · ${talepKodu(id)}`, id);
    });
    return basari(res, await detayDon(req, id));
  }),
);

// POST /api/requests/:id/logs  { text, assetIds, isInternal }  — iş sırasında ilerleme notu
router.post(
  "/:id/logs",
  rolGerekli("Technician", "Admin"),
  sar("GÜNLÜK EKLEME", async (req, res) => {
    const id = String(req.params.id);
    const metin = metinYaDaNull(req.body?.text);
    const yapilanIs = req.body?.isWorkItem === true;
    const dahili = !yapilanIs && req.body?.isInternal === true;
    if (!metin) throw new IstekHatasi(400, "Bir not yazın.");

    const gunlukId = await transaction(async (db) => {
      const row = req.userRole === "Technician" ? await ustaninIsi(db, req) : await talepSatiriGetir(db, id, kullanici(req), true);
      durumBekle(row, "Approved", "Started");

      if (yapilanIs) durumBekle(row, "Started");
      const gunluk = await db.query(
        `INSERT INTO service_request_logs (id, request_id, user_id, description, is_internal, is_work_item, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, clock_timestamp()) RETURNING id`,
        [id, req.userId, metin.slice(0, 300), dahili, yapilanIs],
      );
      await ekleriBagla(db, id, req.userId!, req.body?.assetIds, "LogPhoto", gunluk.rows[0].id);

      if (!dahili && !yapilanIs) {
        await bildirimOlustur(db, row.customer_id, "JobLogAdded", "İşinizde yeni gelişme", `${hizmetAdi(row)} (${talepKodu(id)}): ${metin.slice(0, 120)}`, id);
      }
      return gunluk.rows[0].id as string;
    });
    return basari(res, { id: gunlukId }, 201);
  }),
);

// POST /api/requests/:id/rating  { rating: 1-5, comment }  — tamamlanan işe müşteri puanı (bir kez)
router.post(
  "/:id/rating",
  rolGerekli("Customer"),
  sar("DEĞERLENDİRME", async (req, res) => {
    const id = String(req.params.id);
    const puan = Number(req.body?.rating);
    if (!Number.isInteger(puan) || puan < 1 || puan > 5) throw new IstekHatasi(400, "1 ile 5 arasında bir puan verin.");
    const yorum = metinYaDaNull(req.body?.comment, 1000);
    await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, kullanici(req), true);
      durumBekle(row, "Completed");
      if (!row.technician_id) throw new IstekHatasi(409, "Bu işte usta yok.");
      const var_mi = await db.query(`SELECT 1 FROM service_ratings WHERE request_id = $1`, [id]);
      if (var_mi.rows[0]) throw new IstekHatasi(409, "Bu işi zaten değerlendirdiniz.");
      await db.query(
        `INSERT INTO service_ratings (request_id, technician_id, customer_id, rating, comment) VALUES ($1, $2, $3, $4, $5)`,
        [id, row.technician_id, req.userId, puan, yorum],
      );
      await bildirimOlustur(db, row.technician_id, "General", "Yeni değerlendirme", `${hizmetAdi(row)} (${talepKodu(id)}): ${"★".repeat(puan)}${yorum ? ` — ${yorum.slice(0, 80)}` : ""}`, id);
    });
    return basari(res, await detayDon(req, id));
  }),
);

export default router;
