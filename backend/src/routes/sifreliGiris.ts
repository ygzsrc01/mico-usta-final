import bcrypt from "bcrypt";
import express from "express";
import { pool } from "../db.js";
import { otpKontrolEt, otpYolla, OTP_SURESI_MS } from "../lib/otp.js";
import { cepTelefonuDuzenle, kullaniciyiTelefonlaBul, TELEFON_HATASI } from "../lib/telefon.js";
import { oturumOlustur } from "./auth.js";

// Telefon + şifre ile kayıt ve giriş:
//   POST /register          form kaydedilir, numaraya SMS kodu gider (hesap henüz açılmaz)
//   POST /register/verify   kod doğrulanınca hesap açılır, oturum verilir
//   POST /login             telefon + şifre (5 yanlış denemede hesap 2 dakika kilitlenir)
//   POST /password/reset    "Şifremi unuttum": SMS koduyla yeni şifre (şifresiz eski hesaplar da böyle şifre belirler)
const router = express.Router();

const KAYIT_GECERLILIK_MS = 15 * 60 * 1000;
const EN_COK_DENEME = 5;
const KILIT_SURESI_MS = 2 * 60 * 1000;
const SIFRE_KURALI = "Şifre en az 8 karakter olmalı ve en az bir harf ile bir rakam içermeli.";

const hata = (res: express.Response, durum: number, mesaj: string, ek: Record<string, unknown> = {}) =>
  res.status(durum).json({ success: false, data: null, error: { message: mesaj, ...ek } });

export const sifreGecerliMi = (s: unknown): s is string =>
  typeof s === "string" && s.length >= 8 && s.length <= 72 && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s) && /\d/.test(s);

const metin = (v: unknown, enFazla: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, enFazla) : null);
const epostaGecerli = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

router.post("/register", async (req, res) => {
  try {
    const b = req.body ?? {};
    const rol = b.role === "Technician" ? "Technician" : b.role === "Customer" ? "Customer" : null;
    if (!rol) return hata(res, 400, "Kayıt yalnız tekne sahibi ve usta için yapılır.");
    const ad = metin(b.fullName, 150);
    if (!ad || ad.length < 3 || !ad.includes(" ")) return hata(res, 400, "Ad ve soyadınızı yazın.");
    const telefon = cepTelefonuDuzenle(b.phone);
    if (!telefon) return hata(res, 400, TELEFON_HATASI);
    const eposta = metin(b.email, 150)?.toLowerCase() ?? null;
    if (eposta && !epostaGecerli(eposta)) return hata(res, 400, "E-posta adresi geçersiz.");
    if (!sifreGecerliMi(b.password)) return hata(res, 400, SIFRE_KURALI);

    if (await kullaniciyiTelefonlaBul(telefon)) {
      return hata(res, 409, "Bu numarayla kayıtlı bir hesap var. Giriş yapın; şifrenizi bilmiyorsanız \"Şifremi unuttum\"u kullanın.");
    }
    if (eposta) {
      const e = await pool.query(`SELECT 1 FROM users WHERE LOWER(email) = $1`, [eposta]);
      if (e.rows[0]) return hata(res, 409, "Bu e-posta adresi başka bir hesapta kayıtlı.");
    }

    const ozet = await bcrypt.hash(b.password, 10);
    const sms = await otpYolla(telefon);
    if (!sms.tamam) return hata(res, sms.durum, sms.mesaj, sms.bekle ? { retryAfterSeconds: sms.bekle } : {});
    await pool.query(
      `INSERT INTO pending_registrations (phone, role, full_name, email, password_hash, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (phone) DO UPDATE SET role = EXCLUDED.role, full_name = EXCLUDED.full_name, email = EXCLUDED.email,
         password_hash = EXCLUDED.password_hash, expires_at = EXCLUDED.expires_at, created_at = NOW()`,
      [telefon, rol, ad, eposta, ozet, new Date(Date.now() + KAYIT_GECERLILIK_MS)],
    );
    return res.json({
      success: true,
      data: { expiresInSeconds: OTP_SURESI_MS / 1000, resendAfterSeconds: 60, ...(sms.devCode ? { devCode: sms.devCode } : {}) },
      error: null,
    });
  } catch (e) {
    console.error("KAYIT HATASI:", e);
    return hata(res, 500, "Kayıt başlatılamadı.");
  }
});

router.post("/register/verify", async (req, res) => {
  try {
    const telefon = cepTelefonuDuzenle(req.body?.phone);
    if (!telefon) return hata(res, 400, TELEFON_HATASI);
    const bekleyen = await pool.query(`SELECT * FROM pending_registrations WHERE phone = $1 AND expires_at > NOW()`, [telefon]);
    if (!bekleyen.rows[0]) return hata(res, 400, "Kayıt süresi doldu. Formu yeniden doldurun.");
    const kod = await otpKontrolEt(telefon, req.body?.code);
    if (!kod.tamam) return hata(res, 400, kod.mesaj);
    if (await kullaniciyiTelefonlaBul(telefon)) return hata(res, 409, "Bu numarayla kayıtlı bir hesap var. Giriş yapın.");

    const k = bekleyen.rows[0];
    const yeni = await pool.query(
      `INSERT INTO users (id, phone, full_name, email, role, is_active, password_hash, approval_status, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, TRUE, $5, $6, NOW(), NOW()) RETURNING *`,
      [telefon, k.full_name, k.email, k.role, k.password_hash, k.role === "Technician" ? "Pending" : "Approved"],
    );
    await pool.query(`DELETE FROM pending_registrations WHERE phone = $1`, [telefon]);
    return res.status(201).json({ success: true, data: await oturumOlustur(yeni.rows[0]), error: null });
  } catch (e) {
    console.error("KAYIT DOĞRULAMA HATASI:", e);
    return hata(res, 500, "Kayıt tamamlanamadı.");
  }
});

router.post("/login", async (req, res) => {
  try {
    const telefon = cepTelefonuDuzenle(req.body?.phone);
    const sifre = req.body?.password;
    const beklenenRol = ["Customer", "Technician", "Admin"].includes(req.body?.expectedRole) ? (req.body.expectedRole as string) : null;
    if (!telefon) return hata(res, 400, TELEFON_HATASI);
    if (typeof sifre !== "string" || !sifre) return hata(res, 400, "Şifrenizi girin.");

    const bulunan = await kullaniciyiTelefonlaBul(telefon);
    const genel = "Telefon numarası veya şifre hatalı.";
    if (!bulunan) return hata(res, 401, genel);
    const k = (await pool.query(`SELECT * FROM users WHERE id = $1`, [bulunan.id])).rows[0];

    if (k.locked_until && new Date(k.locked_until).getTime() > Date.now()) {
      const kalan = Math.ceil((new Date(k.locked_until).getTime() - Date.now()) / 1000);
      return hata(res, 429, "Çok fazla hatalı deneme. Hesap kısa süre kilitlendi.", { retryAfterSeconds: kalan });
    }
    if (!k.password_hash) {
      return hata(res, 409, "Bu hesap için henüz şifre belirlenmemiş. \"Şifremi unuttum\" ile SMS koduyla şifre belirleyin.", { code: "NO_PASSWORD" });
    }

    if (!(await bcrypt.compare(sifre, k.password_hash))) {
      const sayi = (k.failed_login_count ?? 0) + 1;
      if (sayi >= EN_COK_DENEME) {
        await pool.query(`UPDATE users SET failed_login_count = 0, locked_until = $2 WHERE id = $1`, [k.id, new Date(Date.now() + KILIT_SURESI_MS)]);
        return hata(res, 429, "5 kez hatalı şifre girdiniz. Hesap 2 dakika kilitlendi.", { retryAfterSeconds: KILIT_SURESI_MS / 1000 });
      }
      await pool.query(`UPDATE users SET failed_login_count = $2 WHERE id = $1`, [k.id, sayi]);
      return hata(res, 401, `${genel} ${EN_COK_DENEME - sayi} deneme hakkınız kaldı.`, { attemptsLeft: EN_COK_DENEME - sayi });
    }

    if (!k.is_active) return hata(res, 403, "Bu kullanıcı hesabı aktif değil.");
    if (beklenenRol && k.role !== beklenenRol) {
      const adi = (r: string) => (r === "Technician" ? "usta" : r === "Admin" ? "yönetici" : "tekne sahibi");
      return hata(res, 403, `Bu numara bir ${adi(k.role)} hesabı. Lütfen "${adi(k.role) === "yönetici" ? "Yönetici girişi" : adi(k.role) === "usta" ? "Usta" : "Tekne sahibi"}" girişini seçin.`);
    }

    await pool.query(`UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = $1`, [k.id]);
    return res.json({ success: true, data: await oturumOlustur(k), error: null });
  } catch (e) {
    console.error("ŞİFREYLE GİRİŞ HATASI:", e);
    return hata(res, 500, "Giriş yapılamadı.");
  }
});

router.post("/password/reset", async (req, res) => {
  try {
    const telefon = cepTelefonuDuzenle(req.body?.phone);
    if (!telefon) return hata(res, 400, TELEFON_HATASI);
    if (!sifreGecerliMi(req.body?.newPassword)) return hata(res, 400, SIFRE_KURALI);
    const bulunan = await kullaniciyiTelefonlaBul(telefon);
    if (!bulunan) return hata(res, 404, "Bu numarayla kayıtlı bir hesap yok. Önce kayıt olun.");
    const kod = await otpKontrolEt(telefon, req.body?.code);
    if (!kod.tamam) return hata(res, 400, kod.mesaj);
    const k = (
      await pool.query(
        `UPDATE users SET password_hash = $2, failed_login_count = 0, locked_until = NULL, updated_at = NOW() WHERE id = $1 RETURNING *`,
        [bulunan.id, await bcrypt.hash(req.body.newPassword, 10)],
      )
    ).rows[0];
    if (!k.is_active) return hata(res, 403, "Bu kullanıcı hesabı aktif değil.");
    return res.json({ success: true, data: await oturumOlustur(k), error: null });
  } catch (e) {
    console.error("ŞİFRE SIFIRLAMA HATASI:", e);
    return hata(res, 500, "Şifre belirlenemedi.");
  }
});

export default router;
