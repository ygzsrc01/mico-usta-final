import bcrypt from "bcrypt";
import { randomInt } from "crypto";
import { pool } from "../db.js";
import { otpMesaji, smsGonder } from "./sms.js";

// Kayıt ve şifre sıfırlama için SMS kodu üretme/doğrulama (auth.ts'teki /otp/* uçlarıyla aynı kurallar ve aynı tablo).
export const OTP_SURESI_MS = 5 * 60 * 1000;
export const OTP_TEKRAR_SURESI_MS = 60 * 1000;
const OTP_MAX_DENEME = 5;

export function otpKoduGosterilsin() {
  const ayar = process.env.OTP_KODUNU_GOSTER?.toLowerCase();
  if (ayar === "true") return true;
  if (ayar === "false") return false;
  return process.env.NODE_ENV !== "production";
}

export type OtpYollaSonucu =
  | { tamam: true; devCode?: string }
  | { tamam: false; durum: number; mesaj: string; bekle?: number };

export async function otpYolla(telefon: string): Promise<OtpYollaSonucu> {
  const son = await pool.query(`SELECT created_at FROM otp_codes WHERE phone = $1 ORDER BY created_at DESC LIMIT 1`, [telefon]);
  if (son.rows[0]) {
    const gecen = Date.now() - new Date(son.rows[0].created_at).getTime();
    if (gecen < OTP_TEKRAR_SURESI_MS) {
      return { tamam: false, durum: 429, mesaj: "Yeni kod istemeden önce biraz bekleyin.", bekle: Math.ceil((OTP_TEKRAR_SURESI_MS - gecen) / 1000) };
    }
  }
  const kod = randomInt(100000, 1000000).toString();
  const ozet = await bcrypt.hash(kod, 10);
  const kayit = await pool.query(
    `INSERT INTO otp_codes (id, phone, code_hash, expires_at, attempts, created_at)
     VALUES (gen_random_uuid(), $1, $2, $3, 0, NOW()) RETURNING id`,
    [telefon, ozet, new Date(Date.now() + OTP_SURESI_MS)],
  );
  try {
    await smsGonder(telefon, otpMesaji(kod));
  } catch (e) {
    console.error("OTP SMS GÖNDERİLEMEDİ:", e);
    await pool.query(`DELETE FROM otp_codes WHERE id = $1`, [kayit.rows[0].id]);
    return { tamam: false, durum: 502, mesaj: "Doğrulama kodu SMS ile gönderilemedi. Lütfen tekrar deneyin." };
  }
  return { tamam: true, ...(otpKoduGosterilsin() ? { devCode: kod } : {}) };
}

// Kodu doğrular ve tüketir. Başarısızsa kullanıcıya gösterilecek mesajı döner.
export async function otpKontrolEt(telefon: string, kod: unknown): Promise<{ tamam: true } | { tamam: false; mesaj: string }> {
  if (typeof kod !== "string" || !/^\d{6}$/.test(kod)) return { tamam: false, mesaj: "Telefon numarası veya kod geçersiz." };
  const r = await pool.query(
    `SELECT * FROM otp_codes WHERE phone = $1 AND verified_at IS NULL AND expires_at > NOW() AND attempts < $2
     ORDER BY created_at DESC LIMIT 1`,
    [telefon, OTP_MAX_DENEME],
  );
  if (!r.rows[0]) return { tamam: false, mesaj: "Kod geçersiz veya süresi dolmuş." };
  await pool.query(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1`, [r.rows[0].id]);
  if (!(await bcrypt.compare(kod, r.rows[0].code_hash))) return { tamam: false, mesaj: "Doğrulama kodu hatalı." };
  await pool.query(`UPDATE otp_codes SET verified_at = NOW() WHERE id = $1`, [r.rows[0].id]);
  return { tamam: true };
}
