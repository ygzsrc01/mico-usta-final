import type { PoolClient } from "pg";
import { bildirimOlustur } from "./bildirim.js";
import { IstekHatasi } from "./kimlik.js";
import { ATAMA_KABUL_SURESI_SAAT, gunYazi, talepKodu } from "./talep.js";

type Sorgulayici = Pick<PoolClient, "query">;

// Talebi bir ustaya atar; usta kabul edene kadar atama "bekliyor" durumundadır.
export async function ustaAta(db: Sorgulayici, talepId: string, ustaId: string) {
  const usta = await db.query(
    `SELECT id, full_name FROM users WHERE id = $1 AND role = 'Technician' AND is_active = TRUE`,
    [ustaId],
  );
  if (usta.rows.length === 0) throw new IstekHatasi(400, "Usta bulunamadı veya aktif değil.");

  const talep = await db.query(
    `SELECT sr.id, sr.status, COALESCE(c.name, 'Hizmet') AS hizmet, to_char(sr.appointment_date, 'YYYY-MM-DD') AS gun
     FROM service_requests sr LEFT JOIN categories c ON c.id = sr.category_id
     WHERE sr.id = $1 FOR UPDATE OF sr`,
    [talepId],
  );
  if (talep.rows.length === 0) throw new IstekHatasi(404, "Talep bulunamadı.");
  if (talep.rows[0].status !== "Requested") {
    throw new IstekHatasi(409, "Yalnız teklif verilmemiş taleplere usta atanabilir.");
  }

  await db.query(
    `UPDATE service_requests
     SET technician_id = $2,
         assignment_pending_until = NOW() + make_interval(hours => $3),
         assignment_accepted_at = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [talepId, ustaId, ATAMA_KABUL_SURESI_SAAT],
  );

  const t = talep.rows[0];
  await bildirimOlustur(
    db,
    ustaId,
    "TechnicianAssigned",
    "Size yeni bir iş atandı",
    `${t.hizmet} · ${gunYazi(t.gun)} (${talepKodu(talepId)}). Kabul ya da red için işi açın.`,
    talepId,
  );
  return usta.rows[0] as { id: string; full_name: string | null };
}

// Otomatik atama: aktif ustalardan elinde en az açık iş olanı seçer. Usta yoksa null döner.
export async function enUygunUstayiBul(db: Sorgulayici, haricUstaId: string | null = null) {
  const sonuc = await db.query(
    `SELECT u.id
     FROM users u
     LEFT JOIN service_requests sr
       ON sr.technician_id = u.id
      AND sr.status IN ('Requested', 'Quoted', 'Approved', 'Started')
     WHERE u.role = 'Technician' AND u.is_active = TRUE
       AND ($1::uuid IS NULL OR u.id <> $1::uuid)
     GROUP BY u.id
     ORDER BY COUNT(sr.id) ASC, random()
     LIMIT 1`,
    [haricUstaId],
  );
  return (sonuc.rows[0]?.id as string | undefined) ?? null;
}

export const otomatikAtamaAcik = () => String(process.env.OTOMATIK_USTA_ATAMA).toLowerCase() === "true";
