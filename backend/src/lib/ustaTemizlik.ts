import { pool } from "../db.js";

// Usta olmak için giriş yapıp başvuru formunu hiç göndermeyen (applied_at boş) hesaplar 7 gün sonra silinir.
// Böylece boş "onay bekleyen" hesaplar birikmez. Formu gönderen başvurular yöneticinin kararına kadar kalır.
const BEKLEME_GUN = 7;
const ARALIK_MS = 6 * 60 * 60 * 1000;

export async function bosBasvurulariTemizle(): Promise<number> {
  const istemci = await pool.connect();
  try {
    await istemci.query("BEGIN");
    const hedef = await istemci.query(
      `SELECT id FROM users
       WHERE role = 'Technician' AND approval_status = 'Pending' AND applied_at IS NULL
         AND created_at < NOW() - make_interval(days => $1)
         AND NOT EXISTS (SELECT 1 FROM service_requests sr WHERE sr.technician_id = users.id)`,
      [BEKLEME_GUN],
    );
    const idler: string[] = hedef.rows.map((r) => r.id);
    if (idler.length > 0) {
      await istemci.query(`DELETE FROM media_assets WHERE owner_id = ANY($1::uuid[])`, [idler]);
      await istemci.query(`DELETE FROM notifications WHERE user_id = ANY($1::uuid[])`, [idler]);
      await istemci.query(`DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[])`, [idler]);
      await istemci.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [idler]);
    }
    await istemci.query("COMMIT");
    return idler.length;
  } catch (e) {
    await istemci.query("ROLLBACK").catch(() => undefined);
    console.error("BOŞ USTA BAŞVURUSU TEMİZLİĞİ HATASI:", e);
    return 0;
  } finally {
    istemci.release();
  }
}

export function ustaTemizliginiBaslat() {
  const calistir = async () => {
    const n = await bosBasvurulariTemizle();
    if (n > 0) console.log(`Formu göndermeyen ${n} usta adayı hesabı silindi.`);
  };
  void calistir();
  setInterval(() => void calistir(), ARALIK_MS).unref();
}
