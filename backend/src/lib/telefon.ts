import { pool } from "../db.js";

// Telefon numaralarını tek biçimde saklar: Türkiye numaraları "+905321234567".
// Böylece kullanıcı bir gün "0532 123 45 67", başka gün "+90 532..." ya da "532..." yazsa da aynı hesaba girer.
//
//   "0532 123 45 67"   → "+905321234567"
//   "5321234567"       → "+905321234567"
//   "905321234567"     → "+905321234567"
//   "+90 (532) 123..." → "+905321234567"
//   "+44 7700 900123"  → "+447700900123"  (yurt dışı numaralar ülke koduyla korunur)
export function telefonuStandartYap(girdi: unknown): string | null {
  if (typeof girdi !== "string") return null;
  const temiz = girdi.trim();
  const rakamlar = temiz.replace(/\D/g, "");
  const artiIle = temiz.startsWith("+") || temiz.startsWith("00");
  const ulkeli = temiz.startsWith("00") ? rakamlar.slice(2) : rakamlar;

  if (artiIle) {
    if (ulkeli.startsWith("90") && ulkeli.length === 12) return `+${ulkeli}`;
    if (ulkeli.length >= 10 && ulkeli.length <= 15) return `+${ulkeli}`;
    return null;
  }
  if (rakamlar.length === 10 && rakamlar.startsWith("5")) return `+90${rakamlar}`;
  if (rakamlar.length === 11 && rakamlar.startsWith("05")) return `+9${rakamlar}`;
  if (rakamlar.length === 12 && rakamlar.startsWith("905")) return `+${rakamlar}`;
  // Sabit hat vb. diğer 10-11 haneli Türkiye numaraları
  if (rakamlar.length === 10) return `+90${rakamlar}`;
  if (rakamlar.length === 11 && rakamlar.startsWith("0")) return `+9${rakamlar}`;
  return null;
}

// Kullanıcıyı standart numarayla bulur. Bulamazsa, bu düzeltmeden önce farklı biçimde kaydedilmiş
// (ör. "05321234567") hesabı son 10 haneden arar ve numarasını standart biçime günceller.
// Böylece mevcut kullanıcılar teknelerini ve taleplerini kaybetmez.
export async function kullaniciyiTelefonlaBul(standart: string) {
  const dogrudan = await pool.query(`SELECT * FROM users WHERE phone = $1 LIMIT 1`, [standart]);
  if (dogrudan.rows.length > 0) return dogrudan.rows[0];

  if (!standart.startsWith("+90")) return null;
  const son10 = standart.slice(-10);
  const eski = await pool.query(
    `SELECT * FROM users
     WHERE right(regexp_replace(COALESCE(phone, ''), '\\D', '', 'g'), 10) = $1
     ORDER BY created_at ASC
     LIMIT 1`,
    [son10],
  );
  if (eski.rows.length === 0) return null;

  const kullanici = eski.rows[0];
  const guncel = await pool.query(
    `UPDATE users SET phone = $2, updated_at = NOW()
     WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM users WHERE phone = $2)
     RETURNING *`,
    [kullanici.id, standart],
  );
  if (guncel.rows.length > 0) {
    console.log(`TELEFON BİÇİMİ GÜNCELLENDİ: ${kullanici.phone} → ${standart}`);
    return guncel.rows[0];
  }
  return kullanici;
}

// GİRİŞTE kullanılan sıkı kural: yalnız Türkiye cep numarası (05XXXXXXXXX). Geçerliyse "+905XXXXXXXXX", değilse null.
// Kabul edilen yazımlar: 05XXXXXXXXX, 5XXXXXXXXX, 905XXXXXXXXX, +905XXXXXXXXX (boşluk, tire, parantez olabilir).
// Yurt dışı ve sabit hat numaraları giriş için kabul edilmez; böylece eksik/yanlış numaraya SMS gönderilmez.
export function cepTelefonuDuzenle(girdi: unknown): string | null {
  if (typeof girdi !== "string" || !/^\+?[\d\s()-]+$/.test(girdi.trim())) return null;
  const eslesme = girdi.replace(/\D/g, "").match(/^(?:90|0)?(5\d{9})$/);
  return eslesme ? `+90${eslesme[1]}` : null;
}

export const TELEFON_HATASI = "Cep telefonu numaranızı 05XXXXXXXXX biçiminde, 11 hane olarak girin.";
