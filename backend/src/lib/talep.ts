import type { PoolClient } from "pg";
import { pool } from "../db.js";
import { IstekHatasi, type Rol } from "./kimlik.js";

type Sorgulayici = Pick<PoolClient, "query">;

export type TalepDurumu =
  | "PendingPayment"
  | "Requested"
  | "Quoted"
  | "Approved"
  | "Started"
  | "Completed"
  | "Cancelled";

export const AKTIF_DURUMLAR: TalepDurumu[] = ["PendingPayment", "Requested", "Quoted", "Approved", "Started"];
export const GECMIS_DURUMLAR: TalepDurumu[] = ["Completed", "Cancelled"];

// Usta ataması kabul edilmezse bu süre sonunda yönetici yeniden atama yapar (yalnız bilgi amaçlı gösterilir).
export const ATAMA_KABUL_SURESI_SAAT = Number(process.env.ATAMA_KABUL_SURESI_SAAT || 24);
// Ustanın girdiği teklif KDV hariçtir; müşteriye KDV dahil toplam gösterilir.
export const KDV_ORANI = Number(process.env.KDV_ORANI ?? 20);

// "2026-12-11" → "11 Aralık 2026" (bildirim metinleri için)
export const gunYazi = (gun: string | null | undefined) => {
  if (!gun) return "";
  const [y, a, g] = gun.split("-").map(Number);
  return new Date(Date.UTC(y!, a! - 1, g!)).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};

export const talepKodu = (id: string) => `TALEP-${String(id).slice(0, 8).toUpperCase()}`;

export type Kullanici = { id: string; rol: Rol };

// Listeleme, detay ve takvimin ortak sorgusu. appointment_day her zaman "YYYY-MM-DD" döner
// (mobil randevuyu yerel takvim günü olarak bekliyor; db.ts oturum saat dilimini İstanbul yapar).
export const TALEP_SECIMI = `
  SELECT
    sr.id,
    sr.status,
    sr.created_at,
    sr.updated_at,
    to_char(COALESCE(sr.appointment_date, sr.created_at), 'YYYY-MM-DD') AS appointment_day,
    sr.appointment_slot,
    sr.is_priority,
    sr.customer_id,
    sr.technician_id,
    sr.boat_id,
    sr.assignment_pending_until,
    sr.assignment_accepted_at,
    sr.cancellation_reason,
    sr.description,
    sr.completed_at,
    sr.subscription_allowance_id,
    (SELECT json_build_object('rating', r.rating, 'comment', r.comment) FROM service_ratings r WHERE r.request_id = sr.id) AS rating_json,
    sr.subscription_extra_id,
    COALESCE(
      (SELECT COALESCE(a.name, 'Paket hakkı') FROM subscription_plan_allowances a WHERE a.id = sr.subscription_allowance_id),
      (SELECT e.name FROM boat_subscription_extras e WHERE e.id = sr.subscription_extra_id)
    ) AS allowance_name,
    (SELECT h.created_at FROM service_request_status_history h
      WHERE h.request_id = sr.id AND h.to_status = 'Started' ORDER BY h.created_at DESC LIMIT 1) AS started_at,
    (SELECT eh.hours FROM engine_hours eh WHERE eh.boat_id = sr.boat_id ORDER BY eh.recorded_at DESC LIMIT 1) AS boat_engine_hours,
    s.name  AS service_name,
    s.currency,
    c.name  AS category_name,
    m.name  AS marina_name,
    b.name  AS boat_name,
    q.id          AS quote_id,
    q.amount      AS quote_amount,
    q.description AS quote_note,
    q.status      AS quote_status,
    t.full_name   AS technician_name,
    qt.full_name  AS quote_technician_name,
    cu.full_name  AS customer_name
  FROM service_requests sr
  LEFT JOIN services s   ON s.id = sr.service_id
  LEFT JOIN categories c ON c.id = sr.category_id
  LEFT JOIN marinas m    ON m.id = sr.marina_id
  LEFT JOIN boats b      ON b.id = sr.boat_id
  LEFT JOIN LATERAL (
    SELECT id, amount, description, status, technician_id
    FROM quotes
    WHERE request_id = sr.id
    ORDER BY created_at DESC
    LIMIT 1
  ) q ON TRUE
  LEFT JOIN users t  ON t.id = sr.technician_id
  LEFT JOIN users qt ON qt.id = q.technician_id
  LEFT JOIN users cu ON cu.id = sr.customer_id
`;

// Rolüne göre kullanıcının görebileceği talepleri süzen WHERE parçası.
// Müşteri kendi taleplerini, usta kendisine atanan işleri, yönetici hepsini görür.
export function erisimKosulu(kullanici: Kullanici, parametreSirasi: number) {
  if (kullanici.rol === "Customer") return { sql: `sr.customer_id = $${parametreSirasi}`, deger: kullanici.id };
  if (kullanici.rol === "Technician") return { sql: `sr.technician_id = $${parametreSirasi}`, deger: kullanici.id };
  return { sql: `($${parametreSirasi}::uuid IS NOT NULL)`, deger: kullanici.id };
}

function notlariAyir(aciklama: string | null) {
  let customerNote: string | null = null;
  let locationNote: string | null = null;
  if (!aciklama) return { customerNote, locationNote };

  for (const satir of aciklama.split("\n")) {
    if (satir.startsWith("Müşteri açıklaması:")) {
      customerNote = satir.replace("Müşteri açıklaması:", "").trim() || null;
    } else if (satir.startsWith("Konum notu:")) {
      locationNote = satir.replace("Konum notu:", "").trim() || null;
    }
  }
  return { customerNote, locationNote };
}

const sayiYaDaNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));
export const kdvDahil = (tutar: number) => Math.round(tutar * (1 + KDV_ORANI / 100) * 100) / 100;

// Satırı mobilin TalepOzeti tipine çevirir.
export function ozeteDonustur(row: any, kullanici: Kullanici) {
  const atamaBekliyor = row.technician_id && !row.assignment_accepted_at;

  // Müşteri, usta atamayı kabul edene kadar usta adını görmez.
  const ustaAdi =
    kullanici.rol === "Customer"
      ? atamaBekliyor
        ? row.quote_technician_name || null
        : row.technician_name || row.quote_technician_name || null
      : row.technician_name || row.quote_technician_name || null;

  const teklifGecerli = row.quote_amount !== null && row.quote_status !== "Rejected";
  const teklifTutari = teklifGecerli ? Number(row.quote_amount) : null;

  return {
    id: row.id,
    code: talepKodu(row.id),
    status: row.status as TalepDurumu,
    serviceNameSnapshot: row.service_name || row.category_name || "Hizmet",
    categoryName: row.category_name ?? null,
    boatId: row.boat_id || null,
    boatNameSnapshot: row.boat_name || null,
    marinaNameSnapshot: row.marina_name || null,
    appointmentDate: row.appointment_day,
    isPriority: Boolean(row.is_priority),
    // Paket hakkından açıldıysa hakkın adı (ör. "Motor Yağ Bakımı"); teklif 0 ₺ olabilir, ödeme istenmez.
    subscriptionAllowanceName: row.allowance_name ?? null,
    startedAt: row.started_at ?? null,
    completedAt: row.completed_at ?? null,
    boatEngineHours: row.boat_engine_hours === null || row.boat_engine_hours === undefined ? null : Number(row.boat_engine_hours),
    // Müşteri adı yalnız usta ve operasyon ekibine gösterilir.
    customerName: kullanici.rol === "Customer" ? null : row.customer_name || null,
    inspectionFeeTotal: 0,
    quotedTotalAmount: teklifTutari === null ? null : kdvDahil(teklifTutari),
    currency: row.currency || "TRY",
    assignedTechnicianName: ustaAdi,
    createdAt: row.created_at,
    serviceChargeDue: false,
    // Yalnız atanan usta, kabul/red bekleyen işinde bu alanı dolu görür (mobil buna göre kabul/red gösterir).
    assignmentPendingUntil:
      kullanici.rol === "Technician" && atamaBekliyor && row.status === "Requested"
        ? new Date(row.assignment_pending_until ?? Date.now() + ATAMA_KABUL_SURESI_SAAT * 3600_000).toISOString()
        : null,
  };
}

export function takvimeDonustur(row: any) {
  return {
    id: row.id,
    code: talepKodu(row.id),
    status: row.status as TalepDurumu,
    serviceNameSnapshot: row.service_name || row.category_name || "Hizmet",
    boatNameSnapshot: row.boat_name || null,
    marinaNameSnapshot: row.marina_name || null,
    appointmentDate: row.appointment_day,
    appointmentSlot: row.appointment_slot || null,
    isPriority: Boolean(row.is_priority),
  };
}

// Yüklenen dosyanın herkese açık adresi (uploads klasörü app.ts'de sunulur).
export function dosyaAdresi(tabanAdres: string, depoAnahtari: string) {
  return `${tabanAdres}/uploads/${encodeURIComponent(depoAnahtari)}`;
}

function ekeDonustur(row: any, tabanAdres: string) {
  const url = dosyaAdresi(tabanAdres, row.storage_key);
  return {
    mediaAssetId: row.asset_id,
    url,
    thumbnailUrl: url,
    caption: null,
    kind: row.kind,
  };
}

// Talebi kullanıcının erişimiyle birlikte getirir; yoksa veya erişim yoksa 404 fırlatır.
export async function talepSatiriGetir(db: Sorgulayici, talepId: string, kullanici: Kullanici, kilitle = false) {
  if (!/^[0-9a-f-]{36}$/i.test(talepId)) throw new IstekHatasi(404, "Talep bulunamadı.");
  const kosul = erisimKosulu(kullanici, 2);
  if (kilitle) {
    // Durum değiştiren işlemlerde aynı talebe eşzamanlı yazmayı önler.
    await db.query(`SELECT id FROM service_requests WHERE id = $1 FOR UPDATE`, [talepId]);
  }
  const sonuc = await db.query(`${TALEP_SECIMI} WHERE sr.id = $1 AND ${kosul.sql} LIMIT 1`, [talepId, kosul.deger]);
  if (sonuc.rows.length === 0) throw new IstekHatasi(404, "Talep bulunamadı.");
  return sonuc.rows[0];
}

// Mobilin TalepDetayi tipini kurar: özet + notlar + ekler + bekleyen randevu değişikliği + zaman çizelgesi.
export async function talepDetayiGetir(
  talepId: string,
  kullanici: Kullanici,
  tabanAdres: string,
  db: Sorgulayici = pool,
) {
  const row = await talepSatiriGetir(db, talepId, kullanici);
  const notlar = notlariAyir(row.description);
  const musteriMi = kullanici.rol === "Customer";

  const [gecmis, gunlukler, ekler, randevu, odeme] = await Promise.all([
    db.query(
      `SELECT h.from_status, h.to_status, h.note, h.created_at, h.changed_by, u.full_name AS changed_by_name
       FROM service_request_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.request_id = $1
       ORDER BY h.created_at ASC`,
      [talepId],
    ),
    db.query(
      `SELECT l.id, l.description, l.created_at, l.user_id, l.is_internal, l.is_work_item, u.full_name AS author_name
       FROM service_request_logs l
       LEFT JOIN users u ON u.id = l.user_id
       WHERE l.request_id = $1 ${musteriMi ? "AND l.is_internal = FALSE" : ""}
       ORDER BY l.created_at ASC`,
      [talepId],
    ),
    db.query(
      `SELECT ra.asset_id, ra.log_id, ra.kind, ma.storage_key
       FROM service_request_assets ra
       JOIN media_assets ma ON ma.id = ra.asset_id
       WHERE ra.request_id = $1 AND ma.status <> 'Pending'
       ORDER BY ra.created_at ASC`,
      [talepId],
    ),
    db.query(
      `SELECT to_char(requested_date, 'YYYY-MM-DD') AS requested_day, reason, created_at
       FROM appointment_change_requests
       WHERE request_id = $1 AND status = 'Pending'
       LIMIT 1`,
      [talepId],
    ),
    db.query(
      `SELECT status, amount, currency, card_brand, card_last4, is_demo, completed_at
       FROM payments
       WHERE request_id = $1 AND status = 'Succeeded'
       ORDER BY completed_at DESC
       LIMIT 1`,
      [talepId],
    ),
  ]);

  const gunlukEkleri = new Map<string, ReturnType<typeof ekeDonustur>[]>();
  const talepEkleri: ReturnType<typeof ekeDonustur>[] = [];
  for (const e of ekler.rows) {
    const ek = ekeDonustur(e, tabanAdres);
    if (e.log_id) gunlukEkleri.set(e.log_id, [...(gunlukEkleri.get(e.log_id) ?? []), ek]);
    else if (e.kind === "Attachment") talepEkleri.push(ek);
  }

  // "Yapılan işler" maddeleri süreçte ayrıca gösterilmez, kendi listesinde gelir.
  const yapilanlar = gunlukler.rows
    .filter((g) => g.is_work_item)
    .map((g) => ({ id: g.id, text: g.description || "", loggedAt: g.created_at, authorName: g.author_name || null }));
  const gunlukListesi = gunlukler.rows.filter((g) => !g.is_work_item).map((g) => ({
    id: g.id,
    description: g.description || "",
    loggedAt: g.created_at,
    authorName: g.author_name || null,
    isSystemGenerated: g.user_id === null,
    isInternal: Boolean(g.is_internal),
    assets: gunlukEkleri.get(g.id) ?? [],
    zaman: new Date(g.created_at).getTime(),
  }));

  // Geçmiş kaydı yoksa (eski talepler) tek bir "oluşturuldu" adımı göster.
  const adimlar =
    gecmis.rows.length > 0
      ? gecmis.rows
      : [{ from_status: null, to_status: row.status, note: "Hizmet talebi oluşturuldu.", created_at: row.created_at, changed_by: null, changed_by_name: null }];

  // Her günlük, eklendiği andaki durum adımının altına yerleşir.
  const timeline = adimlar.map((a: any, i: number) => {
    const baslangic = new Date(a.created_at).getTime();
    const bitis = i + 1 < adimlar.length ? new Date(adimlar[i + 1].created_at).getTime() : Infinity;
    return {
      status: a.to_status as TalepDurumu,
      fromStatus: (a.from_status as TalepDurumu) ?? null,
      changedAt: a.created_at,
      changedByName: a.changed_by_name || null,
      isSystemGenerated: a.changed_by === null,
      note: a.note || null,
      logs: gunlukListesi
        .filter((g) => g.zaman >= baslangic && g.zaman < bitis)
        .map(({ zaman: _z, ...g }) => g),
    };
  });
  // İlk adımdan önce eklenmiş günlük varsa (saat farkı vb.) ilk adıma koy.
  const ilk = adimlar.length ? new Date(adimlar[0].created_at).getTime() : 0;
  const onceki = gunlukListesi.filter((g) => g.zaman < ilk).map(({ zaman: _z, ...g }) => g);
  if (onceki.length && timeline[0]) timeline[0].logs.unshift(...onceki);

  const ozet = ozeteDonustur(row, kullanici);
  const bekleyen = randevu.rows[0];

  return {
    ...ozet,
    customerNote: notlar.customerNote,
    locationNote: notlar.locationNote,
    quoteNote: row.quote_status === "Rejected" ? null : row.quote_note || null,
    quotedAmount: ozet.quotedTotalAmount === null ? null : Number(row.quote_amount),
    cancellationReason: row.cancellation_reason || null,
    attachments: talepEkleri,
    rating: row.rating_json ?? null,
    workItems: yapilanlar,
    // Başarılı ödeme (demo). Kart numarasının yalnız son 4 hanesi tutulur.
    payment: odeme.rows[0]
      ? {
          status: "Succeeded" as const,
          amount: Number(odeme.rows[0].amount),
          currency: odeme.rows[0].currency,
          cardBrand: odeme.rows[0].card_brand,
          cardLast4: odeme.rows[0].card_last4,
          isDemo: odeme.rows[0].is_demo,
          paidAt: odeme.rows[0].completed_at,
        }
      : null,
    pendingAppointmentChange: bekleyen
      ? { requestedAppointmentDate: bekleyen.requested_day, reason: bekleyen.reason || null, requestedAt: bekleyen.created_at }
      : null,
    timeline,
    // Yalnız usta ve yönetici için ek bilgi (mobil kullanmıyor, sorun çözmede faydalı).
    ...(musteriMi ? {} : { customerName: row.customer_name || null }),
  };
}

// Durum değişikliğini uygular ve geçmişe yazar.
export async function durumDegistir(
  db: Sorgulayici,
  talepId: string,
  eskiDurum: TalepDurumu,
  yeniDurum: TalepDurumu,
  degistirenId: string | null,
  not: string | null,
) {
  await db.query(
    `UPDATE service_requests
     SET status = $2::varchar,
         completed_at = CASE WHEN $2::varchar = 'Completed' THEN NOW() ELSE completed_at END,
         updated_at = NOW()
     WHERE id = $1`,
    [talepId, yeniDurum],
  );
  await gecmiseYaz(db, talepId, eskiDurum, yeniDurum, degistirenId, not);
}

export async function gecmiseYaz(
  db: Sorgulayici,
  talepId: string,
  eskiDurum: TalepDurumu | null,
  yeniDurum: TalepDurumu,
  degistirenId: string | null,
  not: string | null,
) {
  await db.query(
    `INSERT INTO service_request_status_history (id, request_id, from_status, to_status, changed_by, note, created_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, clock_timestamp())`,
    [talepId, eskiDurum, yeniDurum, degistirenId, not],
  );
}

// Yüklenmiş ve bu kullanıcıya ait fotoğrafları talebe bağlar.
export async function ekleriBagla(
  db: Sorgulayici,
  talepId: string,
  sahipId: string,
  assetIds: unknown,
  tur: "Attachment" | "QuotePhoto" | "LogPhoto" | "CompletionPhoto",
  gunlukId: string | null = null,
) {
  if (!Array.isArray(assetIds) || assetIds.length === 0) return;
  const kimlikler = assetIds.filter((a) => typeof a === "string" && /^[0-9a-f-]{36}$/i.test(a)).slice(0, 10);
  if (kimlikler.length === 0) return;

  const gecerli = await db.query(
    `SELECT id FROM media_assets WHERE id = ANY($1::uuid[]) AND owner_id = $2 AND status <> 'Pending'`,
    [kimlikler, sahipId],
  );
  if (gecerli.rows.length !== kimlikler.length) {
    throw new IstekHatasi(400, "Fotoğraflardan biri yüklenmemiş ya da size ait değil.");
  }
  for (const r of gecerli.rows) {
    await db.query(
      `INSERT INTO service_request_assets (id, request_id, asset_id, log_id, kind, created_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())`,
      [talepId, r.id, gunlukId, tur],
    );
  }
}

// İsteğin geldiği adresten dosya adreslerinin tabanını üretir (telefon 192.168.x.x:3000 ile bağlanır).
export function tabanAdres(req: { protocol: string; get(ad: string): string | undefined }) {
  return process.env.PUBLIC_BASE_URL?.replace(/\/$/, "") || `${req.protocol}://${req.get("host")}`;
}
