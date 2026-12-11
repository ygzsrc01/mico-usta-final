import { pool } from "../db.js";
import type { PoolClient } from "pg";
import { planDonustur, planHaklari } from "../routes/plans.js";

type Sorgulayici = Pick<PoolClient, "query">;

// Teknenin aktif aboneliği ve hak kullanımı. Kullanım dönemi: abonelik başlangıcından itibaren yıllık.
// Kullanılan hak = paket hakkından açılmış ve iptal edilmemiş talepler.
export async function tekneAboneligi(tekneId: string, db: Sorgulayici = pool) {
  const r = await db.query(
    `SELECT bs.*, p.name AS plan_name, p.slug AS plan_slug, p.summary, p.billing_cycle, p.features, p.is_highlighted,
            p.can_apply_online, p.auto_renews, p.monthly_price AS plan_price, p.price_note,
            -- içinde bulunulan abonelik yılının başlangıcı
            bs.started_at + make_interval(years => FLOOR(EXTRACT(EPOCH FROM (NOW() - bs.started_at)) / 31557600)::int) AS donem_baslangic
     FROM boat_subscriptions bs
     JOIN subscription_plans p ON p.id = bs.plan_id
     WHERE bs.boat_id = $1 AND bs.status = 'Active'
     LIMIT 1`,
    [tekneId],
  );
  const a = r.rows[0];
  if (!a) return null;
  const kullanim = await db.query(
    `SELECT COALESCE(subscription_extra_id, subscription_allowance_id) AS id, COUNT(*)::int AS adet
     FROM service_requests
     WHERE boat_subscription_id = $1 AND status <> 'Cancelled' AND created_at >= $2
     GROUP BY 1`,
    [a.id, a.donem_baslangic],
  );
  const ekler = await db.query(
    `SELECT e.*, c.name AS category_name FROM boat_subscription_extras e LEFT JOIN categories c ON c.id = e.category_id
     WHERE e.boat_subscription_id = $1 ORDER BY e.created_at`,
    [a.id],
  );
  const kullanilan = new Map<string, number>(kullanim.rows.map((k) => [k.id, k.adet]));
  const haklar = [
    ...(await planHaklari(a.plan_id)).map((h) => ({ ...h, isExtra: false, extraMonthlyPrice: null as number | null })),
    // Sonradan eklenen hizmetler ("Aboneliğime ekle"): yılda 2 hak, aylık ek ücret.
    ...ekler.rows.map((e) => ({
      id: e.id as string,
      name: e.name as string,
      serviceCategoryId: (e.category_id as string) ?? null,
      categoryName: (e.category_name as string) ?? null,
      quantity: e.quantity as number,
      unitLabel: "kez/yıl",
      isUnlimited: false,
      period: "Yearly",
      isExtra: true,
      extraMonthlyPrice: Number(e.monthly_price),
    })),
  ].map((h) => {
    const used = kullanilan.get(h.id) ?? 0;
    return { ...h, used, remaining: h.isUnlimited ? null : Math.max(0, h.quantity - used) };
  });
  const donemSonu = new Date(a.donem_baslangic);
  donemSonu.setFullYear(donemSonu.getFullYear() + 1);
  return {
    id: a.id,
    status: a.status as "Active",
    startedAt: a.started_at,
    periodStart: a.donem_baslangic,
    periodEnd: donemSonu.toISOString(),
    monthlyPrice: Number(a.monthly_price),
    plan: planDonustur({
      id: a.plan_id,
      name: a.plan_name,
      slug: a.plan_slug,
      summary: a.summary,
      billing_cycle: a.billing_cycle,
      features: a.features,
      is_highlighted: a.is_highlighted,
      can_apply_online: a.can_apply_online,
      auto_renews: a.auto_renews,
      monthly_price: a.plan_price,
      price_note: a.price_note,
    }),
    allowances: haklar,
  };
}

// Kategorideki kullanılabilir paket hakkı (talep açarken). Yoksa null.
export async function kullanilabilirHak(db: Sorgulayici, tekneId: string, kategoriId: string) {
  const ab = await tekneAboneligi(tekneId, db);
  if (!ab) return null;
  const hak = ab.allowances.find((h) => h.serviceCategoryId === kategoriId && (h.isUnlimited || (h.remaining ?? 0) > 0));
  return hak ? { abonelikId: ab.id, hakId: hak.isExtra ? null : hak.id, ekId: hak.isExtra ? hak.id : null, hakAdi: hak.name, plan: ab.plan.name } : null;
}

// "Aboneliğime ekle" aylık ücreti: hizmetin baz fiyatının %70'i, 50 ₺'ye yuvarlanmış (en az 500 ₺). Yılda 2 hak verir.
export function ekHizmetAylikUcret(bazFiyat: number) {
  return Math.max(500, Math.round((bazFiyat * 0.7) / 50) * 50);
}
