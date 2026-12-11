import { Router } from "express";
import { pool } from "../db.js";
import { sar } from "../lib/islem.js";
import { basari, IstekHatasi } from "../lib/kimlik.js";
import { odemeModu } from "../lib/onay.js";

// Abonelik planları ve keşif bedeli. Giriş gerektirmez (mobil hizmet ve abonelik ekranlarında kullanılır).
const router = Router();

export const hakDonustur = (h: any) => ({
  id: h.id,
  name: h.name ?? h.category_name,
  serviceCategoryId: h.category_id ?? null,
  categoryName: h.category_name ?? null,
  quantity: h.quantity,
  unitLabel: h.unit_label ?? "kez/yıl",
  isUnlimited: Boolean(h.is_unlimited),
  period: h.period,
});

export async function planHaklari(planId: string) {
  const r = await pool.query(
    `SELECT a.*, c.name AS category_name
     FROM subscription_plan_allowances a
     LEFT JOIN categories c ON c.id = a.category_id
     WHERE a.plan_id = $1
     ORDER BY a.sort_order, a.name NULLS LAST, c.name`,
    [planId],
  );
  return r.rows.map(hakDonustur);
}

export const planDonustur = (r: any) => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  summary: r.summary ?? "",
  billingCycle: r.billing_cycle,
  features: r.features ?? [],
  isHighlighted: r.is_highlighted,
  canApplyOnline: r.can_apply_online,
  autoRenews: r.auto_renews,
  monthlyPrice: r.monthly_price === null || r.monthly_price === undefined ? null : Number(r.monthly_price),
  priceNote: r.price_note ?? null,
});

// GET /api/subscription-plans
router.get(
  "/subscription-plans",
  sar("ABONELİK PLANLARI", async (_req, res) => {
    const sonuc = await pool.query(
      `SELECT * FROM subscription_plans WHERE is_active = TRUE ORDER BY sort_order ASC, name ASC`,
    );
    const planlar = [];
    for (const r of sonuc.rows) planlar.push({ ...planDonustur(r), allowances: await planHaklari(r.id) });
    return basari(res, planlar);
  }),
);

// GET /api/subscription-plans/:slug
router.get(
  "/subscription-plans/:slug",
  sar("ABONELİK PLANI", async (req, res) => {
    const plan = await pool.query(`SELECT * FROM subscription_plans WHERE slug = $1 AND is_active = TRUE`, [req.params.slug]);
    if (plan.rows.length === 0) throw new IstekHatasi(404, "Abonelik planı bulunamadı.");
    const r = plan.rows[0];
    return basari(res, {
      ...planDonustur(r),
      inspectionFeeDiscountRate: Number(r.inspection_fee_discount_rate),
      hasDedicatedTechnician: r.has_dedicated_technician,
      allowances: await planHaklari(r.id),
    });
  }),
);

// GET /api/pricing — keşif bedeli (KDV dahil). Değerler .env'den okunur; varsayılan ücretsiz keşif.
router.get(
  "/pricing",
  sar("FİYATLANDIRMA", async (_req, res) => {
    const standart = Number(process.env.KESIF_BEDELI_STANDART ?? 0);
    const oncelikli = Number(process.env.KESIF_BEDELI_ONCELIKLI ?? standart);
    return basari(res, {
      standard: { totalAmount: Number.isFinite(standart) ? standart : 0 },
      priority: { totalAmount: Number.isFinite(oncelikli) ? oncelikli : 0 },
      currency: "TRY",
      // iyzico modunda teklif onayı iyzico ödeme sayfasında, demo modunda test kartlarıyla ödenir.
      cardPaymentsEnabled: odemeModu() !== "kapali",
      paymentMode: odemeModu(),
    });
  }),
);

export default router;
