import type { PoolClient } from "pg";
import { pool } from "../db.js";

type Sorgulayici = Pick<PoolClient, "query">;

export type BildirimTuru =
  | "RequestCreated"
  | "TechnicianAssigned"
  | "AssignmentAccepted"
  | "AssignmentDeclined"
  | "QuoteReceived"
  | "QuoteApproved"
  | "QuoteRejected"
  | "RequestWithdrawn"
  | "JobStarted"
  | "JobLogAdded"
  | "JobCompleted"
  | "AppointmentChangeRequested"
  | "AppointmentChangeApproved"
  | "AppointmentChangeRejected"
  | "General";

// Tek kullanıcıya bildirim yazar. Talep işlemiyle aynı transaction içinde çağrılabilir;
// böylece işlem geri alınırsa bildirim de oluşmaz.
export async function bildirimOlustur(
  db: Sorgulayici,
  kullaniciId: string,
  tur: BildirimTuru,
  baslik: string,
  mesaj: string,
  talepId: string | null = null,
) {
  await db.query(
    `INSERT INTO notifications (id, user_id, type, title, message, service_request_id, is_read, created_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, FALSE, NOW())`,
    [kullaniciId, tur, baslik, mesaj, talepId],
  );
}

// Operasyon ekibine (tüm aktif yöneticilere) bildirim yazar.
export async function yoneticilereBildir(
  db: Sorgulayici,
  tur: BildirimTuru,
  baslik: string,
  mesaj: string,
  talepId: string | null = null,
) {
  const yoneticiler = await db.query(`SELECT id FROM users WHERE role = 'Admin' AND is_active = TRUE`);
  for (const y of yoneticiler.rows) {
    await bildirimOlustur(db, y.id, tur, baslik, mesaj, talepId);
  }
}

// Transaction dışında kullanmak için kısa yol.
export const bildir = (
  kullaniciId: string,
  tur: BildirimTuru,
  baslik: string,
  mesaj: string,
  talepId: string | null = null,
) => bildirimOlustur(pool, kullaniciId, tur, baslik, mesaj, talepId);
