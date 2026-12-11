import type { PoolClient } from "pg";
import { bildirimOlustur, yoneticilereBildir } from "./bildirim.js";
import { iyzicoAktifMi } from "./iyzico.js";
import { durumDegistir, talepKodu } from "./talep.js";

type Sorgulayici = Pick<PoolClient, "query">;

// Ödeme modu (ODEME_MODU):
//   "iyzico" → teklif onayı iyzico ödeme sayfasında (gerçek kart akışı, test ortamında sandbox) ödenerek yapılır
//   "demo"   → teklif onayı demo kart ödemesiyle yapılır (yalnız test kartları, hiçbir ödeme kuruluşuna bağlanmaz)
//   "kapali" → ödemesiz onay
// ODEME_MODU boşsa: iyzico anahtarları (IYZICO_API_KEY, IYZICO_SECRET_KEY, PUBLIC_URL) tanımlıysa "iyzico", değilse "demo".
export const odemeModu = (): "iyzico" | "demo" | "kapali" => {
  const ayar = (process.env.ODEME_MODU || "").toLowerCase();
  if (ayar === "kapali") return "kapali";
  if (ayar === "iyzico") return iyzicoAktifMi() ? "iyzico" : "demo";
  if (ayar === "demo") return "demo";
  return iyzicoAktifMi() ? "iyzico" : "demo";
};

// Teklifin onaylanması (ödemeli ya da ödemesiz). Çağıran, talep satırını kilitlemiş olmalı (talepSatiriGetir kilitle=true).
export async function teklifiOnayla(db: Sorgulayici, row: any, musteriId: string, odemeNotu: string | null) {
  const id: string = row.id;
  const hizmet = row.service_name || row.category_name || "Hizmet";

  await db.query(`UPDATE quotes SET status = 'Approved', decided_at = NOW() WHERE id = $1`, [row.quote_id]);
  await durumDegistir(db, id, row.status, "Approved", musteriId, odemeNotu ? `Teklif onaylandı. ${odemeNotu}` : "Teklif onaylandı.");

  if (row.technician_id) {
    await bildirimOlustur(
      db,
      row.technician_id,
      "QuoteApproved",
      "Teklifiniz onaylandı",
      `${hizmet} (${talepKodu(id)}) için işe başlayabilirsiniz.${odemeNotu ? " Ödeme alındı." : ""}`,
      id,
    );
  }
  await yoneticilereBildir(
    db,
    "QuoteApproved",
    "Teklif onaylandı",
    `${talepKodu(id)} · ${Number(row.quote_amount).toLocaleString("tr-TR")} ₺ + KDV${odemeNotu ? ` · ${odemeNotu}` : ""}`,
    id,
  );
}
