import { Router } from "express";
import { pool } from "../db.js";
import { ekHizmetAylikUcret, tekneAboneligi } from "../lib/abonelik.js";
import { sar, transaction } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli, type AuthRequest } from "../lib/kimlik.js";
import { odemeModu } from "../lib/onay.js";
import { demoKartiDogrula } from "./payments.js";

// Tekne aboneliği: aktif paket ve hak kullanımı, pakete geçiş (ilk ay demo kartla ödenir), iptal.
// /api/boats altında: GET|POST|DELETE /api/boats/:id/subscription
const router = Router();
// Ara katman yalnız bu uçlara uygulanır (router /api/boats altında diğer tekne uçlarıyla birlikte bağlı).
const musteri = [kimlikDogrula, rolGerekli("Customer")];

async function tekneyiDogrula(tekneId: string, kullaniciId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(tekneId)) throw new IstekHatasi(404, "Tekne bulunamadı.");
  const t = await pool.query(`SELECT id, name FROM boats WHERE id = $1 AND user_id = $2 AND is_active = TRUE`, [tekneId, kullaniciId]);
  if (!t.rows[0]) throw new IstekHatasi(404, "Tekne bulunamadı.");
  return t.rows[0] as { id: string; name: string };
}

router.get(
  "/:id/subscription",
  ...musteri,
  sar("TEKNE ABONELİĞİ", async (req, res) => {
    const tekne = await tekneyiDogrula(String(req.params.id), (req as AuthRequest).userId!);
    return basari(res, await tekneAboneligi(tekne.id));
  }),
);

// POST { planSlug, cardHolder, cardNumber, expiry, cvc } — pakete geç / paketi değiştir.
router.post(
  "/:id/subscription",
  ...musteri,
  sar("ABONELİK BAŞLAT", async (req, res) => {
    const kullaniciId = (req as AuthRequest).userId!;
    const tekne = await tekneyiDogrula(String(req.params.id), kullaniciId);
    if (odemeModu() === "kapali") throw new IstekHatasi(400, "Kart ödemesi kapalı; abonelik başvurusu web sitesinden yapılır.");
    const plan = await pool.query(`SELECT * FROM subscription_plans WHERE slug = $1 AND is_active = TRUE`, [req.body?.planSlug]);
    const p = plan.rows[0];
    if (!p || p.monthly_price === null) throw new IstekHatasi(400, "Paket bulunamadı.");

    const { sahibi, numara, kart } = demoKartiDogrula(req.body);
    if (kart.sonuc === "3ds") throw new IstekHatasi(400, "Abonelik ekranında 3D Secure kartı desteklenmez; 4242 4242 4242 4242 kullanın.");
    const tutar = Number(p.monthly_price);
    const marka = kart.marka;
    const son4 = numara.slice(-4);

    const sonuc = await transaction(async (db) => {
      const mevcut = await db.query(`SELECT id, plan_id FROM boat_subscriptions WHERE boat_id = $1 AND status = 'Active' FOR UPDATE`, [tekne.id]);
      if (mevcut.rows[0]?.plan_id === p.id) throw new IstekHatasi(409, "Tekne zaten bu pakette.");

      if (kart.sonuc === "red") {
        await db.query(
          `INSERT INTO payments (id, request_id, user_id, purpose, amount, currency, status, card_brand, card_last4, card_holder, failure_reason, is_demo, created_at, completed_at)
           VALUES (gen_random_uuid(), NULL, $1, 'Subscription', $2, 'TRY', 'Failed', $3, $4, $5, $6, TRUE, NOW(), NOW())`,
          [kullaniciId, tutar, marka, son4, sahibi, kart.neden ?? "Kart reddedildi."],
        );
        return { hata: kart.neden ?? "Kart reddedildi." };
      }

      if (mevcut.rows[0]) {
        await db.query(`UPDATE boat_subscriptions SET status = 'Cancelled', cancelled_at = NOW() WHERE id = $1`, [mevcut.rows[0].id]);
      }
      const yeni = await db.query(
        `INSERT INTO boat_subscriptions (boat_id, plan_id, status, monthly_price, created_by) VALUES ($1, $2, 'Active', $3, $4) RETURNING id`,
        [tekne.id, p.id, tutar, kullaniciId],
      );
      await db.query(
        `INSERT INTO payments (id, request_id, user_id, purpose, amount, currency, status, card_brand, card_last4, card_holder, is_demo, boat_subscription_id, created_at, completed_at)
         VALUES (gen_random_uuid(), NULL, $1, 'Subscription', $2, 'TRY', 'Succeeded', $3, $4, $5, TRUE, $6, NOW(), NOW())`,
        [kullaniciId, tutar, marka, son4, sahibi, yeni.rows[0].id],
      );
      // Tekne karnesine otomatik gider kaydı.
      const ay = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date());
      await db.query(
        `INSERT INTO boat_expenses (boat_id, title, amount, expense_date, description, category, currency, source)
         VALUES ($1, $2, $3, (NOW() AT TIME ZONE 'Europe/Istanbul')::date, $4, 'Subscription', 'TRY', 'MicoUsta')`,
        [tekne.id, `${p.name} · ${ay} üyelik bedeli`, tutar, `${p.name} · ${ay} üyelik bedeli`],
      );
      await db.query(
        `INSERT INTO notifications (user_id, type, title, message, is_read, created_at)
         SELECT id, 'General', 'Yeni abonelik', $1, FALSE, NOW() FROM users WHERE role = 'Admin' AND is_active = TRUE`,
        [`${tekne.name} · ${p.name} paketine geçti (demo ödeme).`],
      );
      return { hata: null };
    });

    if (sonuc.hata) throw new IstekHatasi(402, sonuc.hata);
    return basari(res, await tekneAboneligi(tekne.id), 201);
  }),
);

router.delete(
  "/:id/subscription",
  ...musteri,
  sar("ABONELİK İPTAL", async (req, res) => {
    const tekne = await tekneyiDogrula(String(req.params.id), (req as AuthRequest).userId!);
    const r = await pool.query(
      `UPDATE boat_subscriptions SET status = 'Cancelled', cancelled_at = NOW() WHERE boat_id = $1 AND status = 'Active' RETURNING id`,
      [tekne.id],
    );
    if (!r.rows[0]) throw new IstekHatasi(404, "Aktif abonelik yok.");
    return basari(res, null);
  }),
);

// POST { serviceId } — "Aboneliğime ekle": hizmeti aktif aboneliğe yılda 2 hakla ekler, aylık ücret artar.
router.post(
  "/:id/subscription/extras",
  ...musteri,
  sar("ABONELİĞE HİZMET EKLE", async (req, res) => {
    const tekne = await tekneyiDogrula(String(req.params.id), (req as AuthRequest).userId!);
    const hizmetId = req.body?.serviceId;
    if (typeof hizmetId !== "string" || !/^[0-9a-f-]{36}$/i.test(hizmetId)) throw new IstekHatasi(400, "Hizmet seçin.");
    await transaction(async (db) => {
      const ab = await db.query(`SELECT id FROM boat_subscriptions WHERE boat_id = $1 AND status = 'Active' FOR UPDATE`, [tekne.id]);
      if (!ab.rows[0]) throw new IstekHatasi(409, "Önce bir pakete geçin; hizmet aktif aboneliğe eklenir.");
      const h = await db.query(`SELECT id, name, category_id, base_price FROM services WHERE id = $1 AND is_active`, [hizmetId]);
      if (!h.rows[0]) throw new IstekHatasi(404, "Hizmet bulunamadı.");
      const var_mi = await db.query(`SELECT 1 FROM boat_subscription_extras WHERE boat_subscription_id = $1 AND service_id = $2`, [ab.rows[0].id, hizmetId]);
      if (var_mi.rows[0]) throw new IstekHatasi(409, "Bu hizmet aboneliğinizde zaten var.");
      const ucret = ekHizmetAylikUcret(Number(h.rows[0].base_price ?? 0));
      await db.query(
        `INSERT INTO boat_subscription_extras (boat_subscription_id, service_id, category_id, name, quantity, monthly_price)
         VALUES ($1, $2, $3, $4, 2, $5)`,
        [ab.rows[0].id, hizmetId, h.rows[0].category_id, h.rows[0].name, ucret],
      );
      await db.query(`UPDATE boat_subscriptions SET monthly_price = monthly_price + $2 WHERE id = $1`, [ab.rows[0].id, ucret]);
    });
    return basari(res, await tekneAboneligi(tekne.id), 201);
  }),
);

export default router;
