import { istek } from "./client";
import type { TekneAboneligi } from "./tipler";

// Tekne aboneliği (yalnız tekne sahibi). Ödeme demodur: yalnız test kartları kabul edilir.
export const tekneAboneligiGetir = (tekneId: string) => istek<TekneAboneligi | null>(`/api/boats/${tekneId}/subscription`);

export const paketeGec = (tekneId: string, govde: { planSlug: string; cardHolder: string; cardNumber: string; expiry: string; cvc: string }) =>
  istek<TekneAboneligi>(`/api/boats/${tekneId}/subscription`, { method: "POST", body: JSON.stringify(govde) });

export const aboneligiIptalEt = (tekneId: string) => istek<null>(`/api/boats/${tekneId}/subscription`, { method: "DELETE" });

// "Aboneliğime ekle": hizmeti aktif aboneliğe yılda 2 hakla ekler; aylık ücret artar.
export const aboneligeHizmetEkle = (tekneId: string, hizmetId: string) =>
  istek<TekneAboneligi>(`/api/boats/${tekneId}/subscription/extras`, { method: "POST", body: JSON.stringify({ serviceId: hizmetId }) });
