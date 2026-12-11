import { createHmac, timingSafeEqual } from "crypto";
import express, { Router } from "express";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { pool } from "../db.js";
import { sar } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula } from "../lib/kimlik.js";
import { dosyaAdresi, tabanAdres } from "../lib/talep.js";

// Fotoğraf yükleme (mobil dosyalar.ts ile uyumlu, üç adım):
//   1) POST /api/assets/upload-url        → kayıt açılır, imzalı yükleme adresi döner
//   2) PUT  /api/assets/:id/upload?sig=…  → görsel baytları gönderilir (token gerekmez, imza yeterli)
//   3) POST /api/assets/:id/confirm       → genişlik/yükseklik kaydedilir, dosya kullanılabilir olur
// Dosyalar backend klasöründeki uploads/ altına yazılır ve /uploads/... adresinden sunulur.
// Sunucuya taşınınca bu katman bir bulut depolamasıyla (ör. Google Cloud Storage) değiştirilebilir.

export const YUKLEME_KLASORU = path.resolve(process.env.UPLOAD_DIR || "uploads");
const AMACLAR = ["BoatPhoto", "RequestAttachment", "JobLogPhoto", "Avatar", "TechnicianCv"];
const TURLER: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };
const EN_BUYUK_BAYT = 10 * 1024 * 1024;
const IMZA_SURESI_MS = 15 * 60 * 1000;

const router = Router();

function imzala(assetId: string, bitis: number) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET tanımlı değil.");
  return createHmac("sha256", secret).update(`${assetId}.${bitis}`).digest("hex");
}

function imzaGecerli(assetId: string, bitis: number, imza: string) {
  if (!Number.isFinite(bitis) || bitis < Date.now()) return false;
  const beklenen = Buffer.from(imzala(assetId, bitis), "hex");
  const gelen = Buffer.from(imza, "hex");
  return gelen.length === beklenen.length && timingSafeEqual(gelen, beklenen);
}

// 1) Yükleme adresi iste
router.post(
  "/upload-url",
  kimlikDogrula,
  sar("YÜKLEME ADRESİ", async (req, res) => {
    const { purpose, contentType, fileName } = req.body || {};
    if (!AMACLAR.includes(purpose)) throw new IstekHatasi(400, "Geçersiz yükleme amacı.");
    const uzanti = TURLER[contentType];
    if (!uzanti || (contentType === "application/pdf" && purpose !== "TechnicianCv")) {
      throw new IstekHatasi(400, "Yalnız JPEG, PNG, WEBP veya HEIC görsel yüklenebilir (özgeçmiş için PDF de olur).");
    }

    const kayit = await pool.query(
      `INSERT INTO media_assets (id, owner_id, purpose, content_type, file_name, storage_key, status, created_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, '', 'Pending', NOW())
       RETURNING id`,
      [req.userId, purpose, contentType, typeof fileName === "string" ? fileName.slice(0, 200) : null],
    );
    const assetId: string = kayit.rows[0].id;
    const anahtar = `${assetId}.${uzanti}`;
    await pool.query(`UPDATE media_assets SET storage_key = $2 WHERE id = $1`, [assetId, anahtar]);

    const bitis = Date.now() + IMZA_SURESI_MS;
    return basari(res, {
      assetId,
      // Göreli adres: mobil başına kendi API_URL'ini ekler.
      uploadUrl: `/api/assets/${assetId}/upload?exp=${bitis}&sig=${imzala(assetId, bitis)}`,
      httpMethod: "PUT",
      requiredHeaders: { "Content-Type": contentType },
      maxImageDimension: 1600,
    });
  }),
);

// 2) Baytları yükle (imzalı adres)
router.put(
  "/:id/upload",
  express.raw({ type: () => true, limit: EN_BUYUK_BAYT }),
  sar("DOSYA YÜKLEME", async (req, res) => {
    const id = String(req.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(id) || !imzaGecerli(id, Number(req.query.exp), String(req.query.sig || ""))) {
      throw new IstekHatasi(403, "Yükleme adresi geçersiz veya süresi dolmuş.");
    }
    const kayit = await pool.query(`SELECT storage_key, status FROM media_assets WHERE id = $1`, [id]);
    if (kayit.rows.length === 0) throw new IstekHatasi(404, "Yükleme kaydı bulunamadı.");
    if (kayit.rows[0].status !== "Pending") throw new IstekHatasi(409, "Bu dosya zaten yüklenmiş.");

    const govde = req.body;
    if (!Buffer.isBuffer(govde) || govde.length === 0) throw new IstekHatasi(400, "Dosya içeriği boş.");

    await mkdir(YUKLEME_KLASORU, { recursive: true });
    await writeFile(path.join(YUKLEME_KLASORU, kayit.rows[0].storage_key), govde);
    await pool.query(`UPDATE media_assets SET status = 'Uploaded', size_bytes = $2 WHERE id = $1`, [id, govde.length]);
    return res.status(200).end();
  }),
);

// 3) Yüklemeyi onayla
router.post(
  "/:id/confirm",
  kimlikDogrula,
  sar("YÜKLEME ONAYI", async (req, res) => {
    const id = String(req.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new IstekHatasi(404, "Dosya bulunamadı.");
    const { width, height } = req.body || {};
    const sonuc = await pool.query(
      `UPDATE media_assets
       SET status = 'Ready', width = $3, height = $4, confirmed_at = NOW()
       WHERE id = $1 AND owner_id = $2 AND status IN ('Uploaded', 'Ready')
       RETURNING id, storage_key, purpose`,
      [id, req.userId, Number.isInteger(width) ? width : null, Number.isInteger(height) ? height : null],
    );
    if (sonuc.rows.length === 0) throw new IstekHatasi(404, "Yüklenmiş dosya bulunamadı. Önce dosyayı gönderin.");
    const r = sonuc.rows[0];
    const url = dosyaAdresi(tabanAdres(req), r.storage_key);
    return basari(res, { assetId: r.id, purpose: r.purpose, url, thumbnailUrl: url });
  }),
);

export default router;
