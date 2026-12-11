import { Router } from "express";
import { pool } from "../db.js";
import { expoJetonuMu } from "../lib/gidenKutusu.js";
import { metinYaDaNull, sar } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula } from "../lib/kimlik.js";

// Push bildirim için cihaz kaydı. Mobil uygulama girişten sonra cihazın Expo push jetonunu buraya gönderir,
// çıkışta siler. Aynı cihazda başka biri giriş yaparsa jeton yeni kullanıcıya geçer.
const router = Router();
router.use(kimlikDogrula);

// POST /api/devices/push-token  { token, platform, deviceName }
router.post(
  "/push-token",
  sar("CİHAZ KAYDI", async (req, res) => {
    const { token, platform } = req.body || {};
    if (!expoJetonuMu(token)) throw new IstekHatasi(400, "Geçersiz push jetonu.");
    const sonuc = await pool.query(
      `INSERT INTO push_tokens (id, user_id, token, platform, device_name, created_at, last_seen_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW(), NOW())
       ON CONFLICT (token) DO UPDATE
         SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, device_name = EXCLUDED.device_name,
             last_seen_at = NOW(), disabled_at = NULL
       RETURNING id`,
      [req.userId, token, platform === "ios" || platform === "android" ? platform : null, metinYaDaNull(req.body?.deviceName, 100)],
    );
    return basari(res, { id: sonuc.rows[0].id, registered: true });
  }),
);

// DELETE /api/devices/push-token  { token }  — çıkış yapılınca
router.delete(
  "/push-token",
  sar("CİHAZ KAYDI SİLME", async (req, res) => {
    const { token } = req.body || {};
    if (!expoJetonuMu(token)) throw new IstekHatasi(400, "Geçersiz push jetonu.");
    await pool.query(`UPDATE push_tokens SET disabled_at = NOW() WHERE token = $1 AND user_id = $2`, [token, req.userId]);
    return basari(res, { registered: false });
  }),
);

export default router;
