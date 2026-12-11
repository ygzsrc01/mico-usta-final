import express, { Router } from "express";
import type { Request, Response } from "express";
import { pool } from "../db.js";
import { iyzicoAktifMi, odemeBaslat, odemeSonucuSorgula } from "../lib/iyzico.js";
import { sar, transaction } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli } from "../lib/kimlik.js";
import { odemeModu, teklifiOnayla } from "../lib/onay.js";
import { KDV_ORANI, talepKodu, talepSatiriGetir } from "../lib/talep.js";

// GERÇEK KART ÖDEMESİ (iyzico Ödeme Formu, test ortamı: sandbox)
// ---------------------------------------------------------------------------------------------
// Kart bilgisi bizim sunucudan HİÇ geçmez: müşteri iyzico'nun barındırdığı sayfada öder, sonucu biz iyzico'dan
// jetonla sorgularız. Ödeme başarılıysa teklif, ödemeyle aynı transaction içinde onaylanır.
// Akış: POST /api/requests/:id/payment/iyzico → { paymentPageUrl } → müşteri öder → iyzico
//       GET|POST /api/payments/iyzico/callback?pid=… → sonuç sorgulanır → uygulamaya geri dönülür.
// Etkin olması için ODEME_MODU=iyzico (ya da boşken iyzico anahtarları tanımlıysa) gerekir. Bkz. lib/onay.ts.

const kdvDahil = (t: number) => Math.round(t * (1 + KDV_ORANI / 100) * 100) / 100;

// Geri dönüş adresi yalnız uygulamanın kendi şemalarına izin verir (açık yönlendirme olmasın).
const geriDonusGecerliMi = (u: unknown): u is string =>
  typeof u === "string" && /^(micousta|exp|exps):\/\/[\w\-./:?=&%@]*$/.test(u) && u.length < 300;

const sayfa = (baslik: string, mesaj: string, donus: string | null) => `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${baslik}</title>
${donus ? `<meta http-equiv="refresh" content="1;url=${donus}">` : ""}
<style>body{font-family:system-ui,sans-serif;text-align:center;padding:48px 20px;color:#1b2733}a{color:#0b6fa4}</style></head>
<body><h2>${baslik}</h2><p>${mesaj}</p>${donus ? `<p><a href="${donus}">Uygulamaya dön</a></p>` : ""}</body></html>`;

// ---- Müşteri: ödemeyi başlat ----
export const iyzicoBaslatRouter = Router();
iyzicoBaslatRouter.post(
  "/:id/payment/iyzico",
  kimlikDogrula,
  rolGerekli("Customer"),
  sar("İYZİCO ÖDEME BAŞLATMA", async (req, res) => {
    if (odemeModu() !== "iyzico" || !iyzicoAktifMi()) throw new IstekHatasi(503, "Kart ödemesi şu an kapalı.");
    const id = String(req.params.id);
    const donus = geriDonusGecerliMi(req.body?.returnUrl) ? (req.body.returnUrl as string) : null;

    const { odeme, tutar, kullanici } = await transaction(async (db) => {
      const row = await talepSatiriGetir(db, id, { id: req.userId!, rol: req.userRole! }, true);
      if (row.status !== "Quoted" || row.quote_id === null || row.quote_status === "Rejected") {
        throw new IstekHatasi(409, "Bu talep için ödenecek bir teklif yok.");
      }
      const tutar = kdvDahil(Number(row.quote_amount));
      const k = (await db.query(`SELECT id, full_name, phone, email FROM users WHERE id = $1`, [req.userId])).rows[0];
      // Bu talep için önceden başlatılıp tamamlanmamış ödemeleri geçersiz say.
      await db.query(
        `UPDATE payments SET status = 'Failed', failure_reason = 'Yenisi başlatıldı', completed_at = NOW()
         WHERE request_id = $1 AND status = 'RequiresAction'`,
        [id],
      );
      const o = (
        await db.query(
          `INSERT INTO payments (id, request_id, quote_id, user_id, purpose, amount, currency, status, is_demo, provider, return_url, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, 'Quote', $4, 'TRY', 'RequiresAction', FALSE, 'iyzico', $5, NOW())
           RETURNING id, amount`,
          [id, row.quote_id, req.userId, tutar, donus],
        )
      ).rows[0];
      return { odeme: o, tutar, kullanici: k };
    });

    const parcalar = String(kullanici.full_name ?? "Müşteri").trim().split(/\s+/);
    const soyad = parcalar.length > 1 ? parcalar.pop()! : "Müşteri";
    const sonuc = await odemeBaslat({
      odemeId: odeme.id,
      tutar,
      baslik: `${talepKodu(id)} hizmet bedeli`,
      geriDonusAdresi: `${process.env["PUBLIC_URL"]!.replace(/\/$/, "")}/api/payments/iyzico/callback?pid=${odeme.id}`,
      alici: {
        id: kullanici.id,
        ad: parcalar.join(" ") || "Müşteri",
        soyad,
        telefon: kullanici.phone ?? "+905550000000",
        eposta: kullanici.email ?? "musteri@example.com",
        ip: req.ip ?? "127.0.0.1",
      },
    });
    await pool.query(`UPDATE payments SET provider_token = $2 WHERE id = $1`, [odeme.id, sonuc.token]);
    return basari(res, { paymentId: odeme.id, paymentPageUrl: sonuc.odemeSayfasi }, 201);
  }),
);

// ---- iyzico geri çağrısı (herkese açık) ----
// Gelen jetona güvenmeyiz: sonucu kayıtlı jetonla iyzico'dan kendimiz sorgularız.
async function geriCagri(req: Request, res: Response) {
  const pid = String(req.query["pid"] ?? "");
  let donus: string | null = null;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(pid)) return res.status(400).send(sayfa("Geçersiz istek", "Ödeme kaydı bulunamadı.", null));
    const odeme = (await pool.query(`SELECT * FROM payments WHERE id = $1 AND provider = 'iyzico'`, [pid])).rows[0];
    if (!odeme) return res.status(404).send(sayfa("Geçersiz istek", "Ödeme kaydı bulunamadı.", null));
    donus = odeme.return_url ? `${odeme.return_url}${odeme.return_url.includes("?") ? "&" : "?"}durum=` : null;

    if (odeme.status === "RequiresAction" && odeme.provider_token) {
      const sonuc = await odemeSonucuSorgula(odeme.provider_token, odeme.id);
      const tutarDogru = Math.abs(sonuc.odenenTutar - Number(odeme.amount)) < 0.01;
      if (sonuc.basarili && tutarDogru && sonuc.odemeKimligi === odeme.id) {
        await transaction(async (db) => {
          const row = await talepSatiriGetir(db, odeme.request_id, { id: odeme.user_id, rol: "Customer" }, true);
          if (row.status !== "Quoted" || row.quote_id === null) {
            // Teklif bu arada reddedildi/iptal oldu: teklif onaylanmaz. iyzico'da tahsilat yapıldıysa elle iade gerekir.
            await db.query(
              `UPDATE payments SET status = 'Failed', provider_payment_id = $2, failure_reason = 'Teklif artık geçerli değil; iyzico panelinden iade edilmelidir.', completed_at = NOW()
               WHERE id = $1 AND status = 'RequiresAction'`,
              [odeme.id, sonuc.iyzicoOdemeId],
            );
            return;
          }
          const g = await db.query(
            `UPDATE payments SET status = 'Succeeded', provider_payment_id = $2, completed_at = NOW()
             WHERE id = $1 AND status = 'RequiresAction' RETURNING id`,
            [odeme.id, sonuc.iyzicoOdemeId],
          );
          if (g.rows.length === 0) return; // aynı anda başka bir geri çağrı işledi
          await teklifiOnayla(db, row, odeme.user_id, `Ödeme alındı: ${Number(odeme.amount).toLocaleString("tr-TR")} ₺ (iyzico).`);
        });
      } else {
        await pool.query(
          `UPDATE payments SET status = 'Failed', failure_reason = $2, completed_at = NOW() WHERE id = $1 AND status = 'RequiresAction'`,
          [odeme.id, sonuc.hata ?? (sonuc.basarili ? "Tutar uyuşmadı" : "Ödeme başarısız")],
        );
      }
    }
    const guncel = (await pool.query(`SELECT status FROM payments WHERE id = $1`, [pid])).rows[0];
    return guncel.status === "Succeeded"
      ? res.send(sayfa("Ödeme alındı", "Teklif onaylandı, usta işe başlayabilir. Uygulamaya dönebilirsiniz.", donus ? `${donus}basarili` : null))
      : res.send(sayfa("Ödeme tamamlanamadı", "Ödeme alınamadı. Uygulamaya dönüp tekrar deneyebilirsiniz.", donus ? `${donus}basarisiz` : null));
  } catch (error) {
    console.error("İYZİCO GERİ ÇAĞRI HATASI:", error);
    return res.status(500).send(sayfa("Bir hata oluştu", "Ödeme sonucu işlenemedi. Uygulamaya dönüp talebinizi kontrol edin.", donus ? `${donus}hata` : null));
  }
}
export const iyzicoGeriCagriRouter = Router();
iyzicoGeriCagriRouter.post("/iyzico/callback", express.urlencoded({ extended: false }), geriCagri);
iyzicoGeriCagriRouter.get("/iyzico/callback", geriCagri);
