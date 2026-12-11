import { Router } from "express";
import { metinYaDaNull, sar, transaction } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli, type AuthRequest } from "../lib/kimlik.js";
import { odemeModu, teklifiOnayla } from "../lib/onay.js";
import { KDV_ORANI, tabanAdres, talepDetayiGetir, talepSatiriGetir } from "../lib/talep.js";

// DEMO KART ÖDEMESİ
// ---------------------------------------------------------------------------------------------
// Gerçek para hareketi YOKTUR ve hiçbir ödeme kuruluşuna bağlanılmaz. Yalnız aşağıdaki test kartları kabul edilir;
// başka bir kart numarası girilirse istek reddedilir ve kayıt tutulmaz. Kart numarasının tamamı ve CVC hiçbir
// yerde saklanmaz, loglanmaz; veritabanına yalnız marka ve son 4 hane yazılır.
//
//   4242 4242 4242 4242  Visa        → ödeme başarılı
//   5555 5555 5555 4444  Mastercard  → ödeme başarılı
//   4000 0000 0000 3220  Visa        → 3D Secure doğrulaması istenir (demo kodu: 123456)
//   4000 0000 0000 0002  Visa        → kart reddedilir
//
// Akış: POST /api/requests/:id/payment/demo → (3D Secure gerekiyorsa) POST /api/requests/:id/payment/demo/:odemeId/confirm
// Başarılı ödeme, teklif onayıyla aynı transaction içinde yapılır: ödeme kaydedilmeden teklif onaylanmaz, tersi de olmaz.

export const TEST_KARTLARI: Record<string, { marka: string; sonuc: "basarili" | "3ds" | "red"; neden?: string }> = {
  "4242424242424242": { marka: "Visa", sonuc: "basarili" },
  "5555555555554444": { marka: "Mastercard", sonuc: "basarili" },
  "4000000000003220": { marka: "Visa", sonuc: "3ds" },
  "4000000000000002": { marka: "Visa", sonuc: "red", neden: "Kart bankası işlemi onaylamadı (demo: yetersiz bakiye)." },
};
export const DEMO_3DS_KODU = "123456";
const EN_FAZLA_3DS_DENEMESI = 3;

const router = Router();
router.use(kimlikDogrula, rolGerekli("Customer"));

const kullanici = (req: AuthRequest) => ({ id: req.userId!, rol: req.userRole! });
const kdvDahil = (t: number) => Math.round(t * (1 + KDV_ORANI / 100) * 100) / 100;

function luhnGecerli(no: string) {
  let toplam = 0;
  for (let i = 0; i < no.length; i++) {
    let r = Number(no[no.length - 1 - i]);
    if (i % 2 === 1) {
      r *= 2;
      if (r > 9) r -= 9;
    }
    toplam += r;
  }
  return toplam % 10 === 0;
}

// "AA/YY" → geçerli ve geçmemiş mi?
function sonKullanmaGecerli(deger: unknown) {
  if (typeof deger !== "string") return false;
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(deger.trim());
  if (!m) return false;
  const ay = Number(m[1]);
  const yil = 2000 + Number(m[2]);
  if (ay < 1 || ay > 12) return false;
  const simdi = new Date();
  return yil > simdi.getFullYear() || (yil === simdi.getFullYear() && ay >= simdi.getMonth() + 1);
}

// Kart alanlarını doğrular; yalnız test kartlarını kabul eder. Gerçek kart numarası hiçbir yere yazılmaz.
export function demoKartiDogrula(govde: any) {
  const sahibi = metinYaDaNull(govde?.cardHolder, 100);
  const numara = typeof govde?.cardNumber === "string" ? govde.cardNumber.replace(/[\s-]/g, "") : "";
  const cvc = typeof govde?.cvc === "string" ? govde.cvc.trim() : "";

  if (!sahibi || sahibi.length < 3) throw new IstekHatasi(400, "Kart üzerindeki adı yazın.");
  if (!/^\d{13,19}$/.test(numara) || !luhnGecerli(numara)) throw new IstekHatasi(400, "Kart numarası geçersiz.");
  if (!sonKullanmaGecerli(govde?.expiry)) throw new IstekHatasi(400, "Son kullanma tarihi geçersiz (AA/YY).");
  if (!/^\d{3,4}$/.test(cvc)) throw new IstekHatasi(400, "CVC 3 ya da 4 haneli olmalı.");

  const kart = TEST_KARTLARI[numara];
  if (!kart) {
    throw new IstekHatasi(
      400,
      "Bu bir demo ödemedir; yalnız test kartları kabul edilir. Lütfen gerçek kart bilgisi girmeyin. Test kartı: 4242 4242 4242 4242",
    );
  }
  return { sahibi, numara, kart };
}

function odemeOzeti(p: any) {
  return {
    id: p.id,
    status: p.status as "RequiresAction" | "Succeeded" | "Failed",
    amount: Number(p.amount),
    currency: p.currency,
    cardBrand: p.card_brand,
    cardLast4: p.card_last4,
    failureReason: p.failure_reason ?? null,
    isDemo: p.is_demo,
    paidAt: p.completed_at && p.status === "Succeeded" ? p.completed_at : null,
  };
}

// POST /api/requests/:id/payment/demo  { cardHolder, cardNumber, expiry, cvc }
router.post(
  "/:id/payment/demo",
  sar("DEMO ÖDEME", async (req, res) => {
    if (odemeModu() !== "demo") throw new IstekHatasi(400, "Kart ödemesi kapalı.");
    const id = String(req.params.id);
    const { sahibi, numara, kart } = demoKartiDogrula(req.body);

    const sonuc = await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, kullanici(req), true);
      if (row.status !== "Quoted" || row.quote_id === null || row.quote_status === "Rejected") {
        throw new IstekHatasi(409, "Bu talep için ödenecek bir teklif yok.");
      }
      const tutar = kdvDahil(Number(row.quote_amount));
      const durum = kart.sonuc === "basarili" ? "Succeeded" : kart.sonuc === "3ds" ? "RequiresAction" : "Failed";

      // Önceki yarım kalmış 3D Secure denemelerini kapat.
      await db.query(
        `UPDATE payments SET status = 'Failed', failure_reason = 'Yeni ödeme denemesiyle iptal edildi.', completed_at = NOW()
         WHERE request_id = $1 AND status = 'RequiresAction'`,
        [id],
      );
      const odeme = await db.query(
        `INSERT INTO payments (id, request_id, quote_id, user_id, purpose, amount, currency, status, card_brand, card_last4,
                               card_holder, failure_reason, is_demo, created_at, completed_at)
         VALUES (gen_random_uuid(), $1, $2, $3, 'Quote', $4, 'TRY', $5, $6, $7, $8, $9, TRUE, NOW(),
                 CASE WHEN $5::varchar = 'RequiresAction' THEN NULL ELSE NOW() END)
         RETURNING *`,
        [id, row.quote_id, req.userId, tutar, durum, kart.marka, numara.slice(-4), sahibi, kart.neden ?? null],
      );
      const p = odeme.rows[0];
      if (durum === "Succeeded") {
        await teklifiOnayla(db, row, req.userId!, `Ödeme alındı: ${tutar.toLocaleString("tr-TR")} ₺ · ${kart.marka} •••• ${numara.slice(-4)} (demo).`);
      }
      return p;
    });

    return basari(res, {
      payment: odemeOzeti(sonuc),
      requiresAction:
        sonuc.status === "RequiresAction"
          ? { type: "3DSecure", bankName: "Demo Bank", hint: `Demo doğrulama kodu: ${DEMO_3DS_KODU}` }
          : null,
      request: sonuc.status === "Succeeded" ? await talepDetayiGetir(id, kullanici(req), tabanAdres(req)) : null,
    });
  }),
);

// POST /api/requests/:id/payment/demo/:odemeId/confirm  { code }  — 3D Secure doğrulaması
router.post(
  "/:id/payment/demo/:odemeId/confirm",
  sar("3D SECURE", async (req, res) => {
    const id = String(req.params.id);
    const odemeId = String(req.params.odemeId);
    const kod = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    if (!/^[0-9a-f-]{36}$/i.test(odemeId)) throw new IstekHatasi(404, "Ödeme bulunamadı.");

    const sonuc = await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, kullanici(req), true);
      const kayit = await db.query(
        `SELECT * FROM payments WHERE id = $1 AND request_id = $2 AND user_id = $3 FOR UPDATE`,
        [odemeId, id, req.userId],
      );
      const p = kayit.rows[0];
      if (!p) throw new IstekHatasi(404, "Ödeme bulunamadı.");
      if (p.status !== "RequiresAction") throw new IstekHatasi(409, "Bu ödeme için doğrulama beklenmiyor.");
      if (Date.now() - new Date(p.created_at).getTime() > 10 * 60_000) {
        const g = await db.query(
          `UPDATE payments SET status = 'Failed', failure_reason = 'Doğrulama süresi doldu.', completed_at = NOW() WHERE id = $1 RETURNING *`,
          [p.id],
        );
        return { p: g.rows[0], hataMesaji: null };
      }
      if (row.status !== "Quoted") throw new IstekHatasi(409, "Bu talep için ödenecek bir teklif yok.");

      if (kod !== DEMO_3DS_KODU) {
        const deneme = p.attempts + 1;
        if (deneme >= EN_FAZLA_3DS_DENEMESI) {
          const g = await db.query(
            `UPDATE payments SET attempts = $2, status = 'Failed', failure_reason = '3D Secure doğrulaması başarısız.', completed_at = NOW()
             WHERE id = $1 RETURNING *`,
            [p.id, deneme],
          );
          return { p: g.rows[0], hataMesaji: null };
        }
        await db.query(`UPDATE payments SET attempts = $2 WHERE id = $1`, [p.id, deneme]);
        return { p: null, hataMesaji: `Doğrulama kodu hatalı. Kalan deneme: ${EN_FAZLA_3DS_DENEMESI - deneme}.` };
      }

      const g = await db.query(
        `UPDATE payments SET status = 'Succeeded', attempts = attempts + 1, completed_at = NOW() WHERE id = $1 RETURNING *`,
        [p.id],
      );
      const tutar = Number(p.amount);
      await teklifiOnayla(db, row, req.userId!, `Ödeme alındı: ${tutar.toLocaleString("tr-TR")} ₺ · ${p.card_brand} •••• ${p.card_last4} (demo, 3D Secure).`);
      return { p: g.rows[0], hataMesaji: null };
    });

    // Hatalı kod: deneme sayısı kaydedildi (transaction tamamlandı), kullanıcıya hata dönülür.
    if (sonuc.hataMesaji) throw new IstekHatasi(400, sonuc.hataMesaji);
    return basari(res, {
      payment: odemeOzeti(sonuc.p),
      requiresAction: null,
      request: sonuc.p.status === "Succeeded" ? await talepDetayiGetir(id, kullanici(req), tabanAdres(req)) : null,
    });
  }),
);

export default router;

