
import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../db.js";
import { tabanAdres } from "../lib/talep.js";

console.log("BOATS ROUTES DOSYASI YÜKLENDİ");

const router = Router();

interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
}

function kimlikDogrula(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        data: null,
        error: { message: "Oturum açmanız gerekiyor." },
      });
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "JWT_SECRET tanımlanmamış." },
      });
    }

    const decoded = jwt.verify(authorization.slice(7), secret) as {
      sub: string;
      role: string;
    };

    req.userId = decoded.sub;
    req.userRole = decoded.role;
    istekTabani = tabanAdres(req);

    return next();
  } catch {
    return res.status(401).json({
      success: false,
      data: null,
      error: { message: "Geçersiz veya süresi dolmuş oturum." },
    });
  }
}

// Fotoğraf adresi "/uploads/..." olarak saklanır; telefonun bağlandığı adrese göre tamamlanır.
let istekTabani = "";
function fotoAdresi(url: string | null | undefined) {
  if (!url) return null;
  return url.startsWith("/") ? `${istekTabani}${url}` : url;
}

// Mobilden gelen photoAssetId'yi (kullanıcının yüklediği hazır fotoğraf) teknenin kapak fotoğrafı yapar.
async function kapakFotografiAyarla(tekneId: string, userId: string, assetId: unknown) {
  if (assetId === undefined) return;
  if (assetId === null) {
    await pool.query(`DELETE FROM boat_photos WHERE boat_id = $1`, [tekneId]);
    return;
  }
  if (typeof assetId !== "string" || !/^[0-9a-f-]{36}$/i.test(assetId)) return;
  const mevcut = await pool.query(`SELECT 1 FROM boat_photos WHERE boat_id = $1 AND asset_id = $2`, [tekneId, assetId]);
  if (mevcut.rows.length > 0) return;
  const dosya = await pool.query(
    `SELECT storage_key FROM media_assets WHERE id = $1 AND owner_id = $2 AND status <> 'Pending'`,
    [assetId, userId]
  );
  if (dosya.rows.length === 0) return;
  await pool.query(`UPDATE boat_photos SET is_cover = FALSE WHERE boat_id = $1`, [tekneId]);
  await pool.query(
    `INSERT INTO boat_photos (id, boat_id, photo_url, is_cover, asset_id, created_at)
     VALUES (gen_random_uuid(), $1, $2, TRUE, $3, NOW())`,
    [tekneId, `/uploads/${dosya.rows[0].storage_key}`, assetId]
  );
}

const TEKNE_TIPLERI = ["Motor Yacht", "Sailing Yacht", "Gulet", "Catamaran", "Speedboat", "Fishing Boat", "RIB", "Other"];

function metinAlani(deger: unknown, enFazla: number) {
  if (typeof deger !== "string") return null;
  const t = deger.trim().slice(0, enFazla);
  return t || null;
}

// Tekne kimlik alanları (tip, gövde no, kayıt limanı, motor, marina, bağlama yeri). Marina adı da saklanır.
async function kimlikAlanlariniYaz(tekneId: string, govde: any) {
  const tip = TEKNE_TIPLERI.includes(govde.boatType) ? govde.boatType : null;
  let marinaId: string | null = null;
  let marinaAdi: string | null = null;
  if (typeof govde.homeMarinaId === "string" && /^[0-9a-f-]{36}$/i.test(govde.homeMarinaId)) {
    const m = await pool.query(`SELECT id, name FROM marinas WHERE id = $1`, [govde.homeMarinaId]);
    if (m.rows[0]) {
      marinaId = m.rows[0].id;
      marinaAdi = m.rows[0].name;
    }
  }
  await pool.query(
    `UPDATE boats SET boat_type = $2, hull_number = $3, registry_port = $4, engine_manufacturer = $5,
       engine_model = $6, home_marina_id = $7, home_marina_name = $8, berth_number = $9
     WHERE id = $1`,
    [
      tekneId,
      tip,
      metinAlani(govde.hullNumber, 40),
      metinAlani(govde.registryPort, 80),
      metinAlani(govde.engineManufacturer, 80),
      metinAlani(govde.engineModel, 80),
      marinaId,
      marinaAdi,
      metinAlani(govde.berthNumber, 40),
    ]
  );
  // Birincil tekne tek olur.
  if (govde.isPrimary === true) {
    await pool.query(
      `UPDATE boats SET is_primary = FALSE WHERE user_id = (SELECT user_id FROM boats WHERE id = $1) AND id <> $1`,
      [tekneId]
    );
  }
}

async function tekneyiOku(tekneId: string) {
  const r = await pool.query(
    `SELECT b.*, p.photo_url, p.photo_asset_id,
       (SELECT eh.hours FROM engine_hours eh WHERE eh.boat_id = b.id ORDER BY eh.recorded_at DESC, eh.id DESC LIMIT 1) AS engine_hours
     FROM boats b
     LEFT JOIN LATERAL (
       SELECT photo_url, asset_id AS photo_asset_id FROM boat_photos WHERE boat_id = b.id
       ORDER BY is_cover DESC NULLS LAST, created_at DESC LIMIT 1
     ) p ON TRUE
     WHERE b.id = $1`,
    [tekneId]
  );
  return tekneDonustur(r.rows[0]);
}

function tekneDonustur(boat: any) {
  return {
    id: boat.id,
    name: boat.name,
    manufacturer: boat.brand,
    model: boat.model,
    productionYear: boat.year,
    lengthInMeters:
      boat.length === null ? null : Number(boat.length),
    boatType: boat.boat_type ?? null,
    hullNumber: boat.hull_number ?? null,
    registryPort: boat.registry_port ?? null,
    engineManufacturer: boat.engine_manufacturer ?? null,
    engineModel: boat.engine_model ?? null,
    homeMarinaId: boat.home_marina_id ?? null,
    homeMarinaName: boat.home_marina_name ?? null,
    berthNumber: boat.berth_number ?? null,
    photoAssetId: boat.photo_asset_id ?? null,
    photoUrl: fotoAdresi(boat.photo_url),
    thumbnailUrl: fotoAdresi(boat.photo_url),
    isPrimary: Boolean(boat.is_primary),
    isActive: boat.is_active !== false,
    engineHours:
      boat.engine_hours === null ||
      boat.engine_hours === undefined
        ? null
        : { hours: Number(boat.engine_hours) },
  };
}

// Teknenin giriş yapan kullanıcıya ait olduğunu kontrol et.
async function tekneSahibiMi(tekneId: string, userId: string) {
  const result = await pool.query(
    `SELECT id
     FROM boats
     WHERE id = $1
       AND user_id = $2
       AND is_active = TRUE`,
    [tekneId, userId]
  );

  return result.rows.length > 0;
}

// Sayfalama
function sayfalama(req: Request) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(req.query.pageSize) || 50)
  );

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

// --------------------------------------------------
// TEKNELER
// --------------------------------------------------

// Kullanıcının teknelerini listele
router.get("/", kimlikDogrula, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT
         b.*,
         p.photo_url,
         p.photo_asset_id,
         (
           SELECT eh.hours
           FROM engine_hours eh
           WHERE eh.boat_id = b.id
           ORDER BY eh.recorded_at DESC NULLS LAST, eh.id DESC
           LIMIT 1
         ) AS engine_hours
       FROM boats b
       LEFT JOIN LATERAL (
         SELECT photo_url, asset_id AS photo_asset_id
         FROM boat_photos
         WHERE boat_id = b.id
         ORDER BY is_cover DESC NULLS LAST, created_at DESC
         LIMIT 1
       ) p ON TRUE
       WHERE b.user_id = $1
         AND b.is_active = TRUE
       ORDER BY b.is_primary DESC, b.created_at DESC`,
      [req.userId]
    );

    return res.json({
      success: true,
      data: result.rows.map(tekneDonustur),
      error: null,
    });
  } catch (error) {
    console.error("TEKNELER GETİRİLEMEDİ:", error);
    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Tekneler getirilemedi." },
    });
  }
});

// Yeni tekne oluştur
router.post("/", kimlikDogrula, async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      manufacturer,
      model,
      productionYear,
      lengthInMeters,
      isPrimary,
    } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        data: null,
        error: { message: "Tekne adı zorunludur." },
      });
    }

    const result = await pool.query(
      `INSERT INTO boats
       (
         id, user_id, name, brand, model,
         year, length, is_primary, is_active,
         created_at, updated_at
       )
       VALUES
       (
         gen_random_uuid(), $1, $2, $3, $4,
         $5, $6, $7, TRUE, NOW(), NOW()
       )
       RETURNING *`,
      [
        req.userId,
        name.trim(),
        manufacturer ?? null,
        model ?? null,
        productionYear ?? null,
        lengthInMeters ?? null,
        isPrimary === true,
      ]
    );

    await kapakFotografiAyarla(result.rows[0].id, req.userId!, req.body.photoAssetId);
    await kimlikAlanlariniYaz(result.rows[0].id, req.body);

    return res.status(201).json({
      success: true,
      data: await tekneyiOku(result.rows[0].id),
      error: null,
    });
  } catch (error) {
    console.error("TEKNE OLUŞTURULAMADI:", error);
    return res.status(500).json({
      success: false,
      data: null,
      error: { message: "Tekne oluşturulamadı." },
    });
  }
});

// --------------------------------------------------
// MOTOR SAATİ
// --------------------------------------------------

// Motor saati geçmişi
router.get(
  "/:id/engine-hours",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      const { page, pageSize, offset } = sayfalama(req);

      const result = await pool.query(
        `SELECT
           id,
           hours,
           hours - LAG(hours) OVER (
             ORDER BY recorded_at ASC, id ASC
           ) AS change,
           recorded_at,
           recorded_by_owner
         FROM engine_hours
         WHERE boat_id = $1
         ORDER BY recorded_at DESC, id DESC
         LIMIT $2 OFFSET $3`,
        [tekneId, pageSize, offset]
      );

      const count = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM engine_hours
         WHERE boat_id = $1`,
        [tekneId]
      );

      const totalCount = count.rows[0].total;

      return res.json({
        success: true,
        data: {
          items: result.rows.map((row) => ({
            id: row.id,
            hours: Number(row.hours),
            change: row.change === null ? null : Number(row.change),
            recordedAt: row.recorded_at,
            recordedByOwner: row.recorded_by_owner !== false,
            recordedByName: null,
            serviceRequestCode: null,
          })),
          page,
          pageSize,
          totalCount,
          totalPages: Math.ceil(totalCount / pageSize),
        },
        error: null,
      });
    } catch (error) {
      console.error("MOTOR SAATİ GEÇMİŞİ GETİRİLEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Motor saati geçmişi getirilemedi." },
      });
    }
  }
);

// Motor saati ekle
router.post(
  "/:id/engine-hours",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);
      const hours = Number(req.body.engineHours);

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      if (!Number.isFinite(hours) || hours < 0) {
        return res.status(400).json({
          success: false,
          data: null,
          error: { message: "Geçerli bir motor saati giriniz." },
        });
      }

      const previous = await pool.query(
        `SELECT hours
         FROM engine_hours
         WHERE boat_id = $1
         ORDER BY recorded_at DESC, id DESC
         LIMIT 1`,
        [tekneId]
      );

      if (
        previous.rows.length > 0 &&
        hours < Number(previous.rows[0].hours)
      ) {
        return res.status(400).json({
          success: false,
          data: null,
          error: { message: "Yeni motor saati önceki kayıttan düşük olamaz." },
        });
      }

      await pool.query(
        `INSERT INTO engine_hours
         (id, boat_id, hours, recorded_at, recorded_by_owner)
         VALUES (gen_random_uuid(), $1, $2, NOW(), TRUE)`,
        [tekneId, hours]
      );

      const boat = await pool.query(
        `SELECT
           b.*,
           p.photo_url,
           p.photo_asset_id,
           $2::numeric AS engine_hours
         FROM boats b
         LEFT JOIN LATERAL (
           SELECT photo_url, asset_id AS photo_asset_id
           FROM boat_photos
           WHERE boat_id = b.id
           ORDER BY is_cover DESC NULLS LAST, created_at DESC
           LIMIT 1
         ) p ON TRUE
         WHERE b.id = $1`,
        [tekneId, hours]
      );

      return res.status(201).json({
        success: true,
        data: tekneDonustur(boat.rows[0]),
        error: null,
      });
    } catch (error) {
      console.error("MOTOR SAATİ KAYDEDİLEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Motor saati kaydedilemedi." },
      });
    }
  }
);

// --------------------------------------------------
// SERVİS GEÇMİŞİ
// --------------------------------------------------

// Servis kayıtlarını listele
router.get(
  "/:id/service-records",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      const { page, pageSize, offset } = sayfalama(req);

      const result = await pool.query(
        `SELECT *
         FROM service_records
         WHERE boat_id = $1
         ORDER BY service_date DESC, created_at DESC
         LIMIT $2 OFFSET $3`,
        [tekneId, pageSize, offset]
      );

      const count = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM service_records
         WHERE boat_id = $1`,
        [tekneId]
      );

      const totalCount = count.rows[0].total;

      return res.json({
        success: true,
        data: {
          items: result.rows.map((row) => ({
            id: row.id,
            source: row.source ?? "Manual",
            title: row.title,
            serviceDate: row.service_date,
            description: row.description,
            notes: row.notes,
            providerName: row.provider_name,
            engineHours:
              row.engine_hours === null
                ? null
                : Number(row.engine_hours),
            parts: row.parts ?? [],
            workItems: row.work_items ?? [],
            cost: row.cost === null ? null : Number(row.cost),
            currency: row.currency ?? "TRY",
            serviceRequestCode: null,
          })),
          page,
          pageSize,
          totalCount,
          totalPages: Math.ceil(totalCount / pageSize),
        },
        error: null,
      });
    } catch (error) {
      console.error("SERVİS KAYITLARI GETİRİLEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Servis kayıtları getirilemedi." },
      });
    }
  }
);

// Manuel servis kaydı ekle
router.post(
  "/:id/service-records",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);
      const {
        title,
        serviceDate,
        cost,
        description,
        notes,
        providerName,
        engineHours,
        parts,
      } = req.body;

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      if (
        typeof title !== "string" ||
        !title.trim() ||
        !serviceDate ||
        !Number.isFinite(Number(cost)) ||
        Number(cost) < 0 ||
        Number.isNaN(Date.parse(serviceDate))
      ) {
        return res.status(400).json({
          success: false,
          data: null,
          error: { message: "Servis bilgilerini kontrol ediniz." },
        });
      }

      const result = await pool.query(
        `INSERT INTO service_records
         (
           id, boat_id, title, description, service_date,
           cost, source, notes, provider_name, engine_hours,
           parts, currency, created_at
         )
         VALUES
         (
           gen_random_uuid(), $1, $2, $3, $4,
           $5, 'Manual', $6, $7, $8,
           $9::jsonb, 'TRY', NOW()
         )
         RETURNING *`,
        [
          tekneId,
          title.trim(),
          description ?? null,
          serviceDate,
          Number(cost),
          notes ?? null,
          providerName ?? null,
          engineHours === null || engineHours === undefined
            ? null
            : Number(engineHours),
          JSON.stringify(Array.isArray(parts) ? parts : []),
        ]
      );

      const row = result.rows[0];

      return res.status(201).json({
        success: true,
        data: {
          id: row.id,
          source: "Manual",
          title: row.title,
          serviceDate: row.service_date,
          description: row.description,
          notes: row.notes,
          providerName: row.provider_name,
          engineHours:
            row.engine_hours === null ? null : Number(row.engine_hours),
          parts: row.parts ?? [],
          workItems: row.work_items ?? [],
          cost: Number(row.cost),
          currency: row.currency ?? "TRY",
          serviceRequestCode: null,
        },
        error: null,
      });
    } catch (error) {
      console.error("SERVİS KAYDI EKLENEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Servis kaydı eklenemedi." },
      });
    }
  }
);

// Manuel servis kaydını sil
router.delete(
  "/:id/service-records/:recordId",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      const result = await pool.query(
        `DELETE FROM service_records
         WHERE id = $1
           AND boat_id = $2
           AND COALESCE(source, 'Manual') = 'Manual'
         RETURNING id`,
        [req.params.recordId, tekneId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Silinebilir servis kaydı bulunamadı." },
        });
      }

      return res.json({
        success: true,
        data: null,
        error: null,
      });
    } catch (error) {
      console.error("SERVİS KAYDI SİLİNEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Servis kaydı silinemedi." },
      });
    }
  }
);

// --------------------------------------------------
// TEKNE GİDERLERİ
// --------------------------------------------------

const giderKategorileri = [
  "Fuel",
  "Marina",
  "Maintenance",
  "Insurance",
  "Accessory",
  "Utilities",
  "Dues",
  "Subscription",
  "Other",
];

// Giderleri listele
router.get(
  "/:id/expenses",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      const { page, pageSize, offset } = sayfalama(req);

      const result = await pool.query(
        `SELECT *
         FROM boat_expenses
         WHERE boat_id = $1
         ORDER BY expense_date DESC, created_at DESC
         LIMIT $2 OFFSET $3`,
        [tekneId, pageSize, offset]
      );

      const count = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM boat_expenses
         WHERE boat_id = $1`,
        [tekneId]
      );

      const totalCount = count.rows[0].total;

      return res.json({
        success: true,
        data: {
          items: result.rows.map((row) => ({
            id: row.id,
            category: row.category ?? "Other",
            expenseDate: row.expense_date,
            description: row.description || row.title,
            amount: Number(row.amount),
            currency: row.currency ?? "TRY",
            source: row.source ?? "Manual",
            serviceRequestCode: null,
          })),
          page,
          pageSize,
          totalCount,
          totalPages: Math.ceil(totalCount / pageSize),
        },
        error: null,
      });
    } catch (error) {
      console.error("GİDERLER GETİRİLEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Giderler getirilemedi." },
      });
    }
  }
);

// Gider özeti
router.get(
  "/:id/expenses/summary",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      const result = await pool.query(
        `SELECT
           COALESCE(SUM(amount), 0) AS total_amount,
           COUNT(*)::int AS total_count
         FROM boat_expenses
         WHERE boat_id = $1`,
        [tekneId]
      );

      const categories = await pool.query(
        `SELECT
           category,
           SUM(amount) AS amount,
           COUNT(*)::int AS count
         FROM boat_expenses
         WHERE boat_id = $1
         GROUP BY category
         ORDER BY category`,
        [tekneId]
      );

      return res.json({
        success: true,
        data: {
          totalAmount: Number(result.rows[0].total_amount),
          totalCount: result.rows[0].total_count,
          currency: "TRY",
          categories: categories.rows.map((row) => ({
            category: row.category ?? "Other",
            amount: Number(row.amount),
            count: row.count,
          })),
        },
        error: null,
      });
    } catch (error) {
      console.error("GİDER ÖZETİ GETİRİLEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Gider özeti getirilemedi." },
      });
    }
  }
);

// Gider ekle
router.post(
  "/:id/expenses",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);
      const { category, expenseDate, description, amount } = req.body;

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      if (
        !giderKategorileri.includes(category) ||
        typeof description !== "string" ||
        !description.trim() ||
        !expenseDate ||
        Number.isNaN(Date.parse(expenseDate)) ||
        !Number.isFinite(Number(amount)) ||
        Number(amount) <= 0
      ) {
        return res.status(400).json({
          success: false,
          data: null,
          error: { message: "Gider bilgilerini kontrol ediniz." },
        });
      }

      const result = await pool.query(
        `INSERT INTO boat_expenses
         (
           id, boat_id, title, amount, expense_date,
           description, category, currency, source, created_at
         )
         VALUES
         (
           gen_random_uuid(), $1, $2, $3, $4,
           $5, $6, 'TRY', 'Manual', NOW()
         )
         RETURNING *`,
        [
          tekneId,
          description.trim(),
          Number(amount),
          expenseDate,
          description.trim(),
          category,
        ]
      );

      const row = result.rows[0];

      return res.status(201).json({
        success: true,
        data: {
          id: row.id,
          category: row.category,
          expenseDate: row.expense_date,
          description: row.description,
          amount: Number(row.amount),
          currency: row.currency,
          source: "Manual",
          serviceRequestCode: null,
        },
        error: null,
      });
    } catch (error) {
      console.error("GİDER EKLENEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Gider eklenemedi." },
      });
    }
  }
);

// Gider sil
router.delete(
  "/:id/expenses/:expenseId",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const tekneId = String(req.params.id);

      if (!(await tekneSahibiMi(tekneId, req.userId!))) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      const result = await pool.query(
        `DELETE FROM boat_expenses
         WHERE id = $1
           AND boat_id = $2
           AND COALESCE(source, 'Manual') = 'Manual'
         RETURNING id`,
        [req.params.expenseId, tekneId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Silinebilir gider bulunamadı." },
        });
      }

      return res.json({
        success: true,
        data: null,
        error: null,
      });
    } catch (error) {
      console.error("GİDER SİLİNEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Gider silinemedi." },
      });
    }
  }
);

// --------------------------------------------------
// TEKNE DETAYI
// --------------------------------------------------

router.get(
  "/:id",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await pool.query(
        `SELECT
           b.*,
           p.photo_url,
           p.photo_asset_id,
           (
             SELECT eh.hours
             FROM engine_hours eh
             WHERE eh.boat_id = b.id
             ORDER BY eh.recorded_at DESC NULLS LAST, eh.id DESC
             LIMIT 1
           ) AS engine_hours
         FROM boats b
         LEFT JOIN LATERAL (
           SELECT photo_url, asset_id AS photo_asset_id
           FROM boat_photos
           WHERE boat_id = b.id
           ORDER BY is_cover DESC NULLS LAST, created_at DESC
           LIMIT 1
         ) p ON TRUE
         WHERE b.id = $1
           AND b.user_id = $2
           AND b.is_active = TRUE`,
        [req.params.id, req.userId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      return res.json({
        success: true,
        data: tekneDonustur(result.rows[0]),
        error: null,
      });
    } catch (error) {
      console.error("TEKNE DETAYI GETİRİLEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Tekne detayı getirilemedi." },
      });
    }
  }
);

// Tekne bilgilerini güncelle
router.put(
  "/:id",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const {
        name,
        manufacturer,
        model,
        productionYear,
        lengthInMeters,
        isPrimary,
      } = req.body;

      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          data: null,
          error: { message: "Tekne adı zorunludur." },
        });
      }

      const result = await pool.query(
        `UPDATE boats
         SET name = $1,
             brand = $2,
             model = $3,
             year = $4,
             length = $5,
             is_primary = $6,
             updated_at = NOW()
         WHERE id = $7
           AND user_id = $8
           AND is_active = TRUE
         RETURNING *`,
        [
          name.trim(),
          manufacturer ?? null,
          model ?? null,
          productionYear ?? null,
          lengthInMeters ?? null,
          isPrimary === true,
          req.params.id,
          req.userId,
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      await kapakFotografiAyarla(req.params.id as string, req.userId!, req.body.photoAssetId);
      await kimlikAlanlariniYaz(req.params.id as string, req.body);

      return res.json({
        success: true,
        data: await tekneyiOku(req.params.id as string),
        error: null,
      });
    } catch (error) {
      console.error("TEKNE GÜNCELLENEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Tekne güncellenemedi." },
      });
    }
  }
);

// Tekneyi pasifleştir
router.delete(
  "/:id",
  kimlikDogrula,
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await pool.query(
        `UPDATE boats
         SET is_active = FALSE,
             updated_at = NOW()
         WHERE id = $1
           AND user_id = $2
           AND is_active = TRUE
         RETURNING id`,
        [req.params.id, req.userId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          data: null,
          error: { message: "Tekne bulunamadı." },
        });
      }

      return res.json({
        success: true,
        data: null,
        error: null,
      });
    } catch (error) {
      console.error("TEKNE PASİFLEŞTİRİLEMEDİ:", error);
      return res.status(500).json({
        success: false,
        data: null,
        error: { message: "Tekne pasifleştirilemedi." },
      });
    }
  }
);

export default router;
