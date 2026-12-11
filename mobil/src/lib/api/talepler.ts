import { istek } from "./client";
import type { Sayfali, TakvimIsi, TalepDetayi, TalepGirdisi, TalepOlusturSonucu, TalepOzeti } from "./tipler";

export type TalepKapsami = "Active" | "Past";

const govde = (nesne?: object): RequestInit => ({ method: "POST", body: nesne ? JSON.stringify(nesne) : undefined });

// --- Listeleme (kapsam role göre daralır: müşteri kendi taleplerini, usta atanmış işlerini görür) ---
export const talepleriGetir = async (kapsam: TalepKapsami) =>
  (await istek<Sayfali<TalepOzeti>>(`/api/requests?scope=${kapsam}&pageSize=50`)).items;

export const talepGetir = (id: string) => istek<TalepDetayi>(`/api/requests/${id}`);

export const takvimiGetir = (yil: number, ay: number) =>
  istek<TakvimIsi[]>(`/api/requests/calendar?year=${yil}&month=${ay}`);

// --- Müşteri ---
export const talepOlustur = (girdi: TalepGirdisi) =>
  istek<TalepOlusturSonucu>("/api/requests", govde(girdi));

// Teklifi onaylar; usta işe başlayabilir (kendi backend'imizde kart ödemesi gerekmez).
export const teklifiOnayla = (id: string) => istek<TalepDetayi>(`/api/requests/${id}/quote/approve`, govde());

export const teklifiReddet = (id: string, neden: string | null) =>
  istek<TalepDetayi>(`/api/requests/${id}/quote/reject`, govde({ reason: neden }));

// Teklif gelmeden, ücretsiz keşifte talepten vazgeçme (yalnız "Requested" durumunda çalışır).
export const talebiGeriCek = (id: string, neden: string | null) =>
  istek<TalepDetayi>(`/api/requests/${id}/withdraw`, govde({ reason: neden }));

// --- Usta ---
export const atamayiKabulEt = (id: string) => istek<TalepDetayi>(`/api/requests/${id}/assignment/accept`, govde());

export const atamayiReddet = (id: string, neden: string) =>
  istek<TalepDetayi>(`/api/requests/${id}/assignment/decline`, govde({ reason: neden }));

export const teklifVer = (id: string, tutar: number, not: string | null, fotoKimlikleri: string[]) =>
  istek<TalepDetayi>(`/api/requests/${id}/quote`, govde({ amount: tutar, note: not, assetIds: fotoKimlikleri }));

// İşi başlatır; "Completed" için backend servis raporunu zorunlu tutar.
export type TamamlamaRaporu = { workSummary: string; parts: string[]; recommendations: string | null };

export const isiBaslat = (id: string) =>
  istek<TalepDetayi>(`/api/requests/${id}/status`, govde({ status: "Started", note: null, assetIds: [] }));

export const isiTamamla = (
  id: string,
  rapor: TamamlamaRaporu,
  motorSaati: number | null,
  fotoKimlikleri: string[],
) =>
  istek<TalepDetayi>(
    `/api/requests/${id}/status`,
    govde({ status: "Completed", note: null, assetIds: fotoKimlikleri, engineHours: motorSaati, report: rapor }),
  );

export const yapilanIsEkle = (id: string, metin: string) =>
  istek<unknown>(`/api/requests/${id}/logs`, govde({ text: metin, assetIds: [], isWorkItem: true }));

export const gunlukEkle = (id: string, metin: string, fotoKimlikleri: string[], dahili: boolean) =>
  istek<unknown>(`/api/requests/${id}/logs`, govde({ text: metin, assetIds: fotoKimlikleri, isInternal: dahili }));

// Randevu değişikliği: randevu değişmez, yönetici karar verir; iş başına tek bekleyen istek olur.
export const randevuDegisikligiIste = (id: string, gun: string, neden: string | null) =>
  istek<TalepDetayi>(`/api/requests/${id}/appointment-change`, govde({ appointmentDate: gun, appointmentSlot: null, reason: neden }));

export const randevuDegisikligiGeriCek = (id: string) =>
  istek<TalepDetayi>(`/api/requests/${id}/appointment-change`, { method: "DELETE" });
