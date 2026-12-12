
import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {
  createHash,
  randomInt,
  randomBytes,
} from "crypto";
import { pool } from "../db.js";
import { otpMesaji, smsGonder } from "../lib/sms.js";
import { googleDogrula, googleYapilandirildiMi } from "../lib/google.js";
import { cepTelefonuDuzenle, kullaniciyiTelefonlaBul, TELEFON_HATASI } from "../lib/telefon.js";

const router = express.Router();

const OTP_SURESI = 5 * 60 * 1000;
const OTP_TEKRAR_SURESI = 60 * 1000;
const OTP_MAX_DENEME = 5;
const ACCESS_SURESI = 15 * 60 * 1000;
const REFRESH_SURESI = 30 * 24 * 60 * 60 * 1000;

// Kod yanıtta (devCode) döner mi? Geliştirmede evet. Sunucuda yalnız OTP_KODUNU_GOSTER=true ise
// (gerçek SMS yokken demo için). Gerçek kullanıcılara açılan sunucuda bu ayar KAPALI olmalı.
function otpKoduGosterilsin() {
  const ayar = process.env.OTP_KODUNU_GOSTER?.toLowerCase();
  if (ayar === "true") return true;
  if (ayar === "false") return false;
  return process.env.NODE_ENV !== "production";
}

// Giriş yalnız Türkiye cep numarasıyla yapılır; numara her zaman "+905321234567" biçiminde saklanır (bkz. lib/telefon.ts).
const telefonDuzenle = cepTelefonuDuzenle;

function refreshHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function accessTokenOlustur(user: any) {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET .env dosyasında tanımlı değil.");
  }

  const accessToken = jwt.sign(
    { sub: user.id, role: user.role },
    secret,
    { expiresIn: "15m" }
  );

  return {
    accessToken,
    accessTokenExpiresAt: new Date(
      Date.now() + ACCESS_SURESI
    ).toISOString(),
  };
}

export async function oturumOlustur(user: any) {
  const access = accessTokenOlustur(user);

  const refreshToken = randomBytes(48).toString("hex");

  const refreshTokenExpiresAt = new Date(
    Date.now() + REFRESH_SURESI
  );

  await pool.query(
    `INSERT INTO refresh_tokens
    (id, user_id, token_hash, expires_at, created_at)
    VALUES (gen_random_uuid(), $1, $2, $3, NOW())`,
    [
      user.id,
      refreshHash(refreshToken),
      refreshTokenExpiresAt,
    ]
  );

  return {
    ...access,
    refreshToken,
    refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
    user: {
      id: user.id,
      fullName: user.full_name ?? "",
      phoneNumber: user.phone,
      email: user.email ?? null,
      role: user.role,
      isProfileComplete: Boolean(user.full_name),
      approvalStatus: user.role === "Technician" ? (user.approval_status ?? "Approved") : undefined,
    },
  };
}

// TELEFON NUMARASINA OTP GÖNDERME İSTEĞİ
router.post("/otp/request", async (req, res) => {
  try {
    const phone = telefonDuzenle(req.body.phone);

    if (!phone) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: TELEFON_HATASI },
      });
    }

    const sonKod = await pool.query(
      `SELECT created_at
       FROM otp_codes
       WHERE phone = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [phone]
    );

    if (sonKod.rows.length > 0) {
      const sonIstek = new Date(
        sonKod.rows[0].created_at
      ).getTime();

      if (Date.now() - sonIstek < OTP_TEKRAR_SURESI) {
        return res.status(429).json({
          success: false,
          data: null,
          error: {
            message: "Yeni kod istemeden önce biraz bekleyin.",
          },
        });
      }
    }

    const code = randomInt(100000, 1000000).toString();
    const codeHash = await bcrypt.hash(code, 10);

    const expiresAt = new Date(Date.now() + OTP_SURESI);

    const otpKaydi = await pool.query(
      `INSERT INTO otp_codes
      (id, phone, code_hash, expires_at, attempts, created_at)
      VALUES (gen_random_uuid(), $1, $2, $3, 0, NOW())
      RETURNING id`,
      [phone, codeHash, expiresAt]
    );

    // Kodu SMS ile gönder (SMS_SAGLAYICI=konsol ise yalnız terminale yazılır).
    try {
      await smsGonder(phone, otpMesaji(code));
    } catch (smsHatasi) {
      console.error("OTP SMS GÖNDERİLEMEDİ:", smsHatasi);
      // Gönderilemeyen kod geçersiz sayılsın ve kullanıcı 60 sn beklemeden tekrar deneyebilsin.
      await pool.query(`DELETE FROM otp_codes WHERE id = $1`, [otpKaydi.rows[0].id]);
      return res.status(502).json({
        success: false,
        data: null,
        error: { message: "Doğrulama kodu SMS ile gönderilemedi. Lütfen tekrar deneyin." },
      });
    }

    return res.json({
      success: true,
      data: {
        expiresInSeconds: 300,
        resendAfterSeconds: 60,
        ...(otpKoduGosterilsin() ? { devCode: code } : {}),
      },
      error: null,
    });
  } catch (error) {
    console.error("OTP İSTEK HATASI:", error);

    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Doğrulama kodu oluşturulamadı." },
    });
  }
});

// OTP KODUNU DOĞRULAMA (yalnız kodla giriş). Mobil artık telefon + şifre kullanır; bu uç yalnız OTP_ILE_GIRIS=true iken açıktır
// (otomatik testler ve eski istemciler için). Canlıda KAPALI kalmalı: yoksa şifre atlanarak kodla hesap açılabilir.
router.post("/otp/verify", async (req, res) => {
  if (String(process.env.OTP_ILE_GIRIS).toLowerCase() !== "true") {
    return res.status(410).json({
      success: false,
      data: null,
      error: { message: "Kodla giriş kapatıldı. Telefon numaranız ve şifrenizle giriş yapın ya da kayıt olun." },
    });
  }
  try {
    const phone = telefonDuzenle(req.body.phone);
    const code = req.body.code;
    // İsteğe bağlı: giriş ekranında seçilen rol. Verilirse numaranın o rolde bir hesabı olmalıdır; usta ve yönetici hesapları
    // yeni açılmaz (onları yönetici tanımlar), seçilen rolle uyuşmayan hesap oturum açamaz.
    const beklenenRol = ["Customer", "Technician", "Admin"].includes(req.body.expectedRole) ? (req.body.expectedRole as string) : null;

    if (!phone || typeof code !== "string" || !/^\d{6}$/.test(code)) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: "Telefon numarası veya kod geçersiz." },
      });
    }

    const otpResult = await pool.query(
      `SELECT *
       FROM otp_codes
       WHERE phone = $1
       AND verified_at IS NULL
       AND expires_at > NOW()
       AND attempts < $2
       ORDER BY created_at DESC
       LIMIT 1`,
      [phone, OTP_MAX_DENEME]
    );

    if (otpResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: "Kod geçersiz veya süresi dolmuş." },
      });
    }

    const otp = otpResult.rows[0];

    await pool.query(
      `UPDATE otp_codes
       SET attempts = attempts + 1
       WHERE id = $1`,
      [otp.id]
    );

    const dogruKod = await bcrypt.compare(code, otp.code_hash);

    if (!dogruKod) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: "Doğrulama kodu hatalı." },
      });
    }

    await pool.query(
      `UPDATE otp_codes
       SET verified_at = NOW()
       WHERE id = $1`,
      [otp.id]
    );

    // Eski biçimle ("05...") kaydolmuş kullanıcı da bulunur ve numarası standarda çevrilir.
    const mevcutKullanici = await kullaniciyiTelefonlaBul(phone);
    let userResult = { rows: mevcutKullanici ? [mevcutKullanici] : [] } as { rows: any[] };

    // Usta olmak isteyen yeni numara "Usta" ile girince onay bekleyen usta hesabı açılır (aşağıda); yalnız yönetici girişi kapalıdır.
    if (beklenenRol === "Admin" && mevcutKullanici?.role !== "Admin") {
      return res.status(403).json({
        success: false,
        data: null,
        error: {
          message: "Bu numara bir yönetici hesabı değil.",
        },
      });
    }
    if (beklenenRol && beklenenRol !== "Admin" && mevcutKullanici && mevcutKullanici.role !== beklenenRol) {
      return res.status(403).json({
        success: false,
        data: null,
        error: {
          message:
            mevcutKullanici.role === "Technician"
              ? "Bu numara bir usta hesabı. Lütfen \"Usta\" girişini seçin."
              : mevcutKullanici.role === "Admin"
                ? "Bu numara bir yönetici hesabı. Lütfen yönetici girişini seçin."
                : "Bu numara bir tekne sahibi hesabı. Lütfen \"Tekne sahibi\" girişini seçin.",
        },
      });
    }

    if (userResult.rows.length === 0) {
      userResult = await pool.query(
        `INSERT INTO users
        (id, phone, role, is_active, created_at, updated_at)
        VALUES (gen_random_uuid(), $1, $2, TRUE, NOW(), NOW())
        RETURNING *`,
        [phone, beklenenRol === "Technician" ? "Technician" : "Customer"]
      );
      if (beklenenRol === "Technician") {
        // Yeni usta adayı: yönetici onaylayana kadar iş almaz.
        userResult = await pool.query(`UPDATE users SET approval_status = 'Pending' WHERE id = $1 RETURNING *`, [userResult.rows[0].id]);
      }
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        data: null,
        error: { message: "Bu kullanıcı hesabı aktif değil." },
      });
    }

    const tokens = await oturumOlustur(user);

    return res.json({
      success: true,
      data: tokens,
      error: null,
    });
  } catch (error) {
    console.error("OTP DOĞRULAMA HATASI:", error);

    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Doğrulama işlemi başarısız." },
    });
  }
});

// GOOGLE İLE GİRİŞ: istemci Google'dan aldığı kimlik jetonunu (idToken) gönderir.
// Önce google_sub, sonra doğrulanmış e-posta ile mevcut hesap aranır; yoksa Customer hesabı açılır.
router.post("/google", async (req, res) => {
  try {
    if (!googleYapilandirildiMi()) {
      return res.status(503).json({ success: false, data: null, error: { message: "Google ile giriş şu an kullanılamıyor." } });
    }
    const idToken = req.body?.idToken;
    if (typeof idToken !== "string" || !idToken) {
      return res.status(400).json({ success: false, data: null, error: { message: "Google jetonu gerekli." } });
    }

    let kimlik;
    try {
      kimlik = await googleDogrula(idToken);
    } catch {
      return res.status(401).json({ success: false, data: null, error: { message: "Google hesabı doğrulanamadı." } });
    }
    if (!kimlik.emailDogrulandi) {
      return res.status(401).json({ success: false, data: null, error: { message: "Google e-posta adresiniz doğrulanmamış." } });
    }

    let sonuc = await pool.query(`SELECT * FROM users WHERE google_sub = $1`, [kimlik.sub]);
    if (sonuc.rows.length === 0) {
      // Aynı e-postalı mevcut hesaba bağla (profilden e-posta girilmişse).
      sonuc = await pool.query(
        `UPDATE users SET google_sub = $1, updated_at = NOW()
         WHERE id = (SELECT id FROM users WHERE LOWER(email) = $2 AND google_sub IS NULL ORDER BY created_at LIMIT 1)
         RETURNING *`,
        [kimlik.sub, kimlik.email],
      );
    }
    if (sonuc.rows.length === 0) {
      sonuc = await pool.query(
        `INSERT INTO users (id, phone, full_name, email, google_sub, role, is_active, created_at, updated_at)
         VALUES (gen_random_uuid(), NULL, $1, $2, $3, 'Customer', TRUE, NOW(), NOW()) RETURNING *`,
        [kimlik.ad, kimlik.email, kimlik.sub],
      );
    }

    const kullanici = sonuc.rows[0];
    if (!kullanici.is_active) {
      return res.status(403).json({ success: false, data: null, error: { message: "Bu kullanıcı hesabı aktif değil." } });
    }
    return res.json({ success: true, data: await oturumOlustur(kullanici), error: null });
  } catch (error) {
    console.error("GOOGLE GİRİŞ HATASI:", error);
    return res.status(500).json({ success: false, data: null, error: { message: "Google ile giriş başarısız." } });
  }
});

// TOKEN YENİLEME
router.post("/refresh", async (req, res) => {
  try {
    const refreshToken = req.body.refreshToken;

    if (typeof refreshToken !== "string" || !refreshToken) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: "Refresh token gerekli." },
      });
    }

    const result = await pool.query(
      `SELECT users.*
       FROM refresh_tokens
       JOIN users ON users.id = refresh_tokens.user_id
       WHERE refresh_tokens.token_hash = $1
       AND refresh_tokens.revoked_at IS NULL
       AND refresh_tokens.expires_at > NOW()
       LIMIT 1`,
      [refreshHash(refreshToken)]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        data: null,
        error: { message: "Oturum süresi dolmuş." },
      });
    }

    await pool.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW()
       WHERE token_hash = $1`,
      [refreshHash(refreshToken)]
    );

    const tokens = await oturumOlustur(result.rows[0]);

    return res.json({
      success: true,
      data: tokens,
      error: null,
    });
  } catch (error) {
    console.error("TOKEN YENİLEME HATASI:", error);

    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Oturum yenilenemedi." },
    });
  }
});

// OTURUMU KAPATMA
router.post("/logout", async (req, res) => {
  try {
    const refreshToken = req.body.refreshToken;

    if (typeof refreshToken !== "string" || !refreshToken) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: "Refresh token gerekli." },
      });
    }

    await pool.query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW()
       WHERE token_hash = $1
       AND revoked_at IS NULL`,
      [refreshHash(refreshToken)]
    );

    return res.json({
      success: true,
      data: null,
      error: null,
    });
  } catch (error) {
    console.error("OTURUM KAPATMA HATASI:", error);

    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Oturum kapatılamadı." },
    });
  }
});

export default router;
