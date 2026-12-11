import { pool } from "../db.js";
import { smsGonder } from "./sms.js";

// GİDEN KUTUSU (outbox): Bildirimler veritabanına, talep işlemiyle aynı transaction içinde yazılır.
// Bu işçi birkaç saniyede bir henüz işlenmemiş bildirimleri alır ve
//   1) kullanıcının cihazlarına push bildirimi (Expo Push Service) gönderir,
//   2) önemli olaylarda, kullanıcı SMS tercihini açık bıraktıysa SMS gönderir.
// İşlem geri alınırsa bildirim satırı hiç oluşmadığı için push/SMS de gitmez. Sunucu kapanıp açılırsa
// bekleyen bildirimler kaldığı yerden gönderilir (yalnız son 10 dakikadakiler, eski bildirim yağmuru olmasın).

const EXPO_PUSH_URL = process.env.EXPO_PUSH_URL || "https://exp.host/--/api/v2/push/send";
const ARALIK_MS = Number(process.env.GIDEN_KUTUSU_ARALIK_MS || 3000);

// SMS yalnız bunlarda gider (her gelişmede SMS göndermek hem rahatsız eder hem ücretlidir).
const SMS_TURLERI = new Set([
  "TechnicianAssigned",
  "AssignmentAccepted",
  "QuoteReceived",
  "JobCompleted",
  "AppointmentChangeApproved",
  "AppointmentChangeRejected",
]);

export const pushAcik = () => (process.env.PUSH_GONDERIMI || "acik").toLowerCase() !== "kapali";
const smsOlaylariAcik = () => (process.env.SMS_OLAY_BILDIRIMLERI || "acik").toLowerCase() !== "kapali";

export const expoJetonuMu = (t: unknown): t is string =>
  typeof t === "string" && /^Expo(nent)?PushToken\[[A-Za-z0-9_\-]+\]$/.test(t) && t.length <= 200;

type Bekleyen = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string | null;
  service_request_id: string | null;
  phone: string | null;
  push_notifications_enabled: boolean;
  sms_notifications_enabled: boolean;
  okunmamis: number;
};

async function pushGonder(b: Bekleyen, jetonlar: { id: string; token: string }[]): Promise<string> {
  if (!pushAcik()) return "kapali (PUSH_GONDERIMI)";
  if (!b.push_notifications_enabled) return "kullanici kapatti";
  if (jetonlar.length === 0) return "cihaz yok";

  const mesajlar = jetonlar.map((j) => ({
    to: j.token,
    title: b.title,
    body: b.message ?? "",
    sound: "default",
    priority: "high",
    channelId: "varsayilan",
    badge: b.okunmamis,
    data: { notificationId: b.id, serviceRequestId: b.service_request_id, type: b.type },
  }));

  const basliklar: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (process.env.EXPO_ACCESS_TOKEN) basliklar.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;

  const yanit = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers: basliklar,
    body: JSON.stringify(mesajlar),
    signal: AbortSignal.timeout(10_000),
  });
  const govde: any = await yanit.json().catch(() => null);
  if (!yanit.ok || !Array.isArray(govde?.data)) {
    throw new Error(`Expo Push HTTP ${yanit.status} ${JSON.stringify(govde?.errors ?? govde)?.slice(0, 150)}`);
  }

  // Her jeton için bir "bilet" döner. Uygulaması silinmiş cihazların jetonu kapatılır.
  let basarili = 0;
  const hatalar: string[] = [];
  for (let i = 0; i < govde.data.length; i++) {
    const bilet = govde.data[i];
    if (bilet?.status === "ok") basarili++;
    else {
      const neden = bilet?.details?.error || bilet?.message || "bilinmeyen";
      hatalar.push(neden);
      if (neden === "DeviceNotRegistered" && jetonlar[i]) {
        await pool.query(`UPDATE push_tokens SET disabled_at = NOW() WHERE id = $1`, [jetonlar[i]!.id]);
      }
    }
  }
  return `${basarili}/${jetonlar.length} gonderildi${hatalar.length ? ` (${[...new Set(hatalar)].join(", ")})` : ""}`;
}

async function smsGonderGerekirse(b: Bekleyen): Promise<string> {
  if (!SMS_TURLERI.has(b.type)) return "tur icin sms yok";
  if (!smsOlaylariAcik()) return "kapali (SMS_OLAY_BILDIRIMLERI)";
  if (!b.sms_notifications_enabled) return "kullanici kapatti";
  if (!b.phone) return "telefon yok";
  const metin = `Miço Usta: ${b.title}. ${b.message ?? ""}`.slice(0, 300);
  const sonuc = await smsGonder(b.phone, metin);
  return sonuc.gonderildi ? `gonderildi (${sonuc.saglayici})` : `konsola yazildi`;
}

let calisiyor = false;

export async function gidenKutusunuIsle() {
  if (calisiyor) return;
  calisiyor = true;
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    // SKIP LOCKED: sunucunun birden çok kopyası çalışsa bile aynı bildirim iki kez gönderilmez.
    const bekleyenler = await db.query<Bekleyen>(
      `SELECT n.id, n.user_id, n.type, n.title, n.message, n.service_request_id,
              u.phone, u.push_notifications_enabled, u.sms_notifications_enabled,
              (SELECT COUNT(*)::int FROM notifications x WHERE x.user_id = n.user_id AND x.is_read IS NOT TRUE) AS okunmamis
       FROM notifications n
       JOIN users u ON u.id = n.user_id
       WHERE n.gonderim_islendi_at IS NULL
         AND n.created_at > NOW() - INTERVAL '10 minutes'
       ORDER BY n.created_at
       LIMIT 50
       FOR UPDATE OF n SKIP LOCKED`,
    );

    for (const b of bekleyenler.rows) {
      const jetonlar = await db.query(
        `SELECT id, token FROM push_tokens WHERE user_id = $1 AND disabled_at IS NULL ORDER BY last_seen_at DESC LIMIT 10`,
        [b.user_id],
      );
      let pushSonucu: string;
      let smsSonucu: string;
      try {
        pushSonucu = await pushGonder(b, jetonlar.rows);
      } catch (e) {
        pushSonucu = `hata: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200);
        console.error("PUSH GÖNDERİLEMEDİ:", pushSonucu);
      }
      try {
        smsSonucu = await smsGonderGerekirse(b);
      } catch (e) {
        smsSonucu = `hata: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200);
        console.error("OLAY SMS'İ GÖNDERİLEMEDİ:", smsSonucu);
      }
      await db.query(
        `UPDATE notifications SET gonderim_islendi_at = NOW(), push_sonucu = $2, sms_sonucu = $3 WHERE id = $1`,
        [b.id, pushSonucu.slice(0, 200), smsSonucu.slice(0, 200)],
      );
    }
    // Penceresi geçmiş (10 dk'dan eski) işlenmemişleri kapat ki kuyruk büyümesin.
    await db.query(
      `UPDATE notifications SET gonderim_islendi_at = NOW(), push_sonucu = 'zaman asimi'
       WHERE gonderim_islendi_at IS NULL AND created_at <= NOW() - INTERVAL '10 minutes'`,
    );
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK").catch(() => undefined);
    console.error("GİDEN KUTUSU HATASI:", e);
  } finally {
    db.release();
    calisiyor = false;
  }
}

export function gidenKutusunuBaslat() {
  const zamanlayici = setInterval(() => void gidenKutusunuIsle(), ARALIK_MS);
  zamanlayici.unref();
  console.log(`Giden kutusu çalışıyor (push: ${pushAcik() ? "açık" : "kapalı"}, ${ARALIK_MS / 1000} sn).`);
}
