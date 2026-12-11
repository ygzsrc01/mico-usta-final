import { istek } from "./client";
import type { DemoOdemeSonucu } from "./tipler";

// DEMO kart ödemesi (backend: routes/payments.ts). Gerçek para hareketi yok, yalnız test kartları kabul edilir.
export type KartBilgisi = { cardHolder: string; cardNumber: string; expiry: string; cvc: string };

export const demoOde = (talepId: string, kart: KartBilgisi) =>
  istek<DemoOdemeSonucu>(`/api/requests/${talepId}/payment/demo`, { method: "POST", body: JSON.stringify(kart) });

export const demoDogrula = (talepId: string, odemeId: string, code: string) =>
  istek<DemoOdemeSonucu>(`/api/requests/${talepId}/payment/demo/${odemeId}/confirm`, {
    method: "POST",
    body: JSON.stringify({ code }),
  });

// Ekranda listelenen test kartları (backend'deki liste ile aynı)
export const TEST_KARTLARI = [
  { numara: "4242 4242 4242 4242", aciklama: "Başarılı ödeme" },
  { numara: "4000 0000 0000 3220", aciklama: "3D Secure doğrulaması (kod: 123456)" },
  { numara: "4000 0000 0000 0002", aciklama: "Kart reddedilir" },
];

// GERÇEK kart ödemesi (iyzico Ödeme Formu, test ortamında sandbox; backend: routes/iyzico.ts). Kart bilgisi uygulamadan
// ve backend'den geçmez: iyzico'nun ödeme sayfası tarayıcıda açılır, sonucu backend iyzico'dan sorgulayıp teklifi onaylar.
export const iyzicoOdemeBaslat = (talepId: string, returnUrl: string) =>
  istek<{ paymentId: string; paymentPageUrl: string }>(`/api/requests/${talepId}/payment/iyzico`, {
    method: "POST",
    body: JSON.stringify({ returnUrl }),
  });
