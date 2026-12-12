
import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import bcrypt from "bcrypt";
import { sifreGecerliMi } from "./sifreliGiris.js";

const router = Router();

interface AuthRequest extends Request {
  userId?: string;
}

function kimlikDogrula(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const header = req.headers.authorization;

    if (!header?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        data: null,
        error: { message: "Oturum gerekli." },
      });
    }

    const token = header.slice(7);
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET tanımlı değil.");
    }

    const decoded = jwt.verify(token, secret) as jwt.JwtPayload;

    if (typeof decoded.sub !== "string") {
      return res.status(401).json({
        success: false,
        data: null,
        error: { message: "Geçersiz oturum." },
      });
    }

    req.userId = decoded.sub;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      data: null,
      error: { message: "Oturum doğrulanamadı." },
    });
  }
}

router.get("/me", kimlikDogrula, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        full_name,
        email,
        phone,
        role,
        approval_status,
        profile_image_url,
        sms_notifications_enabled,
        email_notifications_enabled,
        calendar_digest_enabled,
        push_notifications_enabled,
        preferred_language
       FROM users
       WHERE id = $1 AND is_active = TRUE
       LIMIT 1`,
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        error: { message: "Kullanıcı bulunamadı." },
      });
    }

    const user = result.rows[0];

    return res.json({
      success: true,
      data: {
        id: user.id,
        fullName: user.full_name ?? "",
        phoneNumber: user.phone,
        phoneNumberVerified: true,
        email: user.email,
        emailVerified: false,
        role: user.role,
        approvalStatus: user.role === "Technician" ? user.approval_status : undefined,
        avatarAssetId: null,
        avatarUrl: user.profile_image_url,
        isProfileComplete: Boolean(user.full_name),
        smsNotificationsEnabled: user.sms_notifications_enabled,
        emailNotificationsEnabled: user.email_notifications_enabled,
        preferredLanguage: user.preferred_language,
        calendarDigestEnabled: user.calendar_digest_enabled,
        pushNotificationsEnabled: user.push_notifications_enabled,
      },
      error: null,
    });
  } catch (error) {
    console.error("PROFİL GETİRME HATASI:", error);

    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Profil bilgileri getirilemedi." },
    });
  }
});

// Şifre değiştirme: mevcut şifre doğrulanır (şifresi olmayan eski hesaplar "Şifremi unuttum" ile belirler); yanlış denemeler girişle aynı kilide sayılır.
router.post("/me/password", kimlikDogrula, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {};
    if (!sifreGecerliMi(newPassword)) {
      return res.status(400).json({ success: false, data: null, error: { message: "Yeni şifre en az 8 karakter olmalı ve en az bir harf ile bir rakam içermeli." } });
    }
    const k = (await pool.query(`SELECT password_hash, failed_login_count, locked_until FROM users WHERE id = $1 AND is_active = TRUE`, [req.userId])).rows[0];
    if (!k) return res.status(404).json({ success: false, data: null, error: { message: "Kullanıcı bulunamadı." } });
    if (!k.password_hash) {
      return res.status(409).json({ success: false, data: null, error: { message: "Hesabınızda henüz şifre yok. Çıkış yapıp \"Şifremi unuttum\" ile şifre belirleyin.", code: "NO_PASSWORD" } });
    }
    if (k.locked_until && new Date(k.locked_until).getTime() > Date.now()) {
      const kalan = Math.ceil((new Date(k.locked_until).getTime() - Date.now()) / 1000);
      return res.status(429).json({ success: false, data: null, error: { message: "Çok fazla hatalı deneme. Biraz bekleyin.", retryAfterSeconds: kalan } });
    }
    if (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, k.password_hash))) {
      const sayi = (k.failed_login_count ?? 0) + 1;
      if (sayi >= 5) {
        await pool.query(`UPDATE users SET failed_login_count = 0, locked_until = $2 WHERE id = $1`, [req.userId, new Date(Date.now() + 2 * 60 * 1000)]);
        return res.status(429).json({ success: false, data: null, error: { message: "5 kez hatalı şifre girdiniz. 2 dakika beklemeniz gerekiyor.", retryAfterSeconds: 120 } });
      }
      await pool.query(`UPDATE users SET failed_login_count = $2 WHERE id = $1`, [req.userId, sayi]);
      return res.status(401).json({ success: false, data: null, error: { message: `Mevcut şifre hatalı. ${5 - sayi} deneme hakkınız kaldı.`, attemptsLeft: 5 - sayi } });
    }
    await pool.query(`UPDATE users SET password_hash = $2, failed_login_count = 0, locked_until = NULL, updated_at = NOW() WHERE id = $1`, [req.userId, await bcrypt.hash(newPassword, 10)]);
    return res.json({ success: true, data: { changed: true }, error: null });
  } catch (error) {
    console.error("ŞİFRE DEĞİŞTİRME HATASI:", error);
    return res.status(500).json({ success: false, data: null, error: { message: "Şifre değiştirilemedi." } });
  }
});

router.put("/me", kimlikDogrula, async (req: AuthRequest, res: Response) => {
  try {
    const {
      fullName,
      smsNotificationsEnabled,
      emailNotificationsEnabled,
      preferredLanguage,
      calendarDigestEnabled,
      pushNotificationsEnabled,
    } = req.body;

    // E-posta ve takvim özeti tercihleri mobilden kaldırıldı; gönderilmezse mevcut değer korunur.
    const istegeBagliMantiksal = (v: unknown) => v === undefined || typeof v === "boolean";

    if (
      typeof fullName !== "string" ||
      fullName.trim().length < 2 ||
      typeof smsNotificationsEnabled !== "boolean" ||
      !istegeBagliMantiksal(emailNotificationsEnabled) ||
      !istegeBagliMantiksal(calendarDigestEnabled) ||
      !istegeBagliMantiksal(pushNotificationsEnabled) ||
      !["Turkish", "English"].includes(preferredLanguage)
    ) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: "Profil bilgileri geçersiz." },
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET
         full_name = $1,
         sms_notifications_enabled = $2,
         email_notifications_enabled = COALESCE($3, email_notifications_enabled),
         preferred_language = $4,
         calendar_digest_enabled = COALESCE($5, calendar_digest_enabled),
         push_notifications_enabled = COALESCE($7, push_notifications_enabled),
         updated_at = NOW()
       WHERE id = $6 AND is_active = TRUE
       RETURNING
         id,
         full_name,
         email,
         phone,
         role,
         profile_image_url,
         sms_notifications_enabled,
         email_notifications_enabled,
         calendar_digest_enabled,
         push_notifications_enabled,
         preferred_language`,
      [
        fullName.trim(),
        smsNotificationsEnabled,
        emailNotificationsEnabled ?? null,
        preferredLanguage,
        calendarDigestEnabled ?? null,
        req.userId,
        pushNotificationsEnabled ?? null,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        error: { message: "Kullanıcı bulunamadı." },
      });
    }

    const user = result.rows[0];

    return res.json({
      success: true,
      data: {
        id: user.id,
        fullName: user.full_name ?? "",
        phoneNumber: user.phone,
        phoneNumberVerified: true,
        email: user.email,
        emailVerified: false,
        role: user.role,
        avatarAssetId: null,
        avatarUrl: user.profile_image_url,
        isProfileComplete: Boolean(user.full_name),
        smsNotificationsEnabled: user.sms_notifications_enabled,
        emailNotificationsEnabled: user.email_notifications_enabled,
        preferredLanguage: user.preferred_language,
        calendarDigestEnabled: user.calendar_digest_enabled,
        pushNotificationsEnabled: user.push_notifications_enabled,
      },
      error: null,
    });
  } catch (error) {
    console.error("PROFİL GÜNCELLEME HATASI:", error);

    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Profil güncellenemedi." },
    });
  }
});

export default router;
