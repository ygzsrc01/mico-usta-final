import { createHmac, randomBytes } from "node:crypto";

// iyzico Ödeme Formu (Checkout Form) istemcisi. Kart bilgisi bizim sunucudan HİÇ geçmez:
// müşteri iyzico'nun barındırdığı ödeme sayfasında öder, sonucu biz iyzico'dan jetonla sorgularız.
//
// .env: IYZICO_API_KEY, IYZICO_SECRET_KEY, IYZICO_BASE_URL (test: https://sandbox-api.iyzipay.com),
//       PUBLIC_URL (iyzico'nun geri çağrı yapabileceği herkese açık adres; yerelde ngrok vb.)
export const iyzicoAktifMi = () =>
  Boolean(process.env["IYZICO_API_KEY"] && process.env["IYZICO_SECRET_KEY"] && process.env["PUBLIC_URL"]);

export type OdemeBaslatGirdisi = {
  odemeId: string;
  tutar: number;
  baslik: string;
  geriDonusAdresi: string;
  alici: { id: string; ad: string; soyad: string; telefon: string; eposta: string; ip: string };
};
export type OdemeBaslatSonucu = { token: string; odemeSayfasi: string };
export type OdemeSonucu = { basarili: boolean; odenenTutar: number; iyzicoOdemeId: string | null; odemeKimligi: string | null; hata: string | null };

type Cagri = (yol: string, govde: Record<string, unknown>) => Promise<any>;

async function gercekCagri(yol: string, govde: Record<string, unknown>) {
  const apiKey = process.env["IYZICO_API_KEY"]!;
  const gizli = process.env["IYZICO_SECRET_KEY"]!;
  const taban = (process.env["IYZICO_BASE_URL"] ?? "https://sandbox-api.iyzipay.com").replace(/\/$/, "");
  const metin = JSON.stringify(govde);
  const rastgele = `${Date.now()}${randomBytes(4).toString("hex")}`;
  // IYZWSv2: imza = HMAC-SHA256(gizliAnahtar, rastgeleAnahtar + istekYolu + istekGövdesi)
  const imza = createHmac("sha256", gizli).update(rastgele + yol + metin).digest("hex");
  const yetki = Buffer.from(`apiKey:${apiKey}&randomKey:${rastgele}&signature:${imza}`).toString("base64");
  const yanit = await fetch(`${taban}${yol}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `IYZWSv2 ${yetki}`, "x-iyzi-rnd": rastgele },
    body: metin,
  });
  return yanit.json();
}

let cagri: Cagri = gercekCagri;
// Yalnız testler için: gerçek iyzico'ya gitmeden sahte çağrı koyar.
export function iyzicoCagrisiAyarla(f: Cagri | null) {
  cagri = f ?? gercekCagri;
}

const tutarMetni = (tl: number) => tl.toFixed(2);

export async function odemeBaslat(g: OdemeBaslatGirdisi): Promise<OdemeBaslatSonucu> {
  const adres = { contactName: `${g.alici.ad} ${g.alici.soyad}`, city: "Istanbul", country: "Turkey", address: "Marina", zipCode: "34000" };
  const yanit = await cagri("/payment/iyzipos/checkoutform/initialize/auth/ecom", {
    locale: "tr",
    conversationId: g.odemeId,
    price: tutarMetni(g.tutar),
    paidPrice: tutarMetni(g.tutar),
    currency: "TRY",
    basketId: g.odemeId,
    paymentGroup: "PRODUCT",
    callbackUrl: g.geriDonusAdresi,
    enabledInstallments: [1],
    buyer: {
      id: g.alici.id,
      name: g.alici.ad,
      surname: g.alici.soyad,
      gsmNumber: g.alici.telefon,
      email: g.alici.eposta,
      identityNumber: "11111111111", // iyzico zorunlu tutar; test ortamında örnek değer. Canlıda gerçek TCKN toplanmalıdır.
      registrationAddress: "Marina",
      ip: g.alici.ip,
      city: "Istanbul",
      country: "Turkey",
    },
    shippingAddress: adres,
    billingAddress: adres,
    basketItems: [{ id: g.odemeId, name: g.baslik.slice(0, 100), category1: "Hizmet", itemType: "VIRTUAL", price: tutarMetni(g.tutar) }],
  });
  if (yanit?.status !== "success" || !yanit.token || !yanit.paymentPageUrl) {
    throw new Error(`iyzico ödeme başlatılamadı: ${yanit?.errorMessage ?? "bilinmeyen hata"}`);
  }
  return { token: yanit.token, odemeSayfasi: yanit.paymentPageUrl };
}

export async function odemeSonucuSorgula(token: string, odemeId: string): Promise<OdemeSonucu> {
  const y = await cagri("/payment/iyzipos/checkoutform/auth/ecom/detail", { locale: "tr", conversationId: odemeId, token });
  return {
    basarili: y?.status === "success" && y?.paymentStatus === "SUCCESS",
    odenenTutar: Number(y?.paidPrice ?? 0),
    iyzicoOdemeId: y?.paymentId ? String(y.paymentId) : null,
    odemeKimligi: y?.conversationId ? String(y.conversationId) : null,
    hata: y?.errorMessage ?? null,
  };
}
