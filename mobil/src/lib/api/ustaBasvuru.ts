import * as DocumentPicker from "expo-document-picker";
import { istek } from "./client";
import { API_URL } from "./config";
import type { UstaBasvurusu, UstaBasvuruGovdesi } from "./tipler";

// Usta adayının başvurusu: GET/POST /api/users/me/technician-application. Yönetici onaylayana kadar iş atanmaz.
export const basvuruGetir = () => istek<UstaBasvurusu>("/api/users/me/technician-application");
export const basvuruGonder = (g: UstaBasvuruGovdesi) =>
  istek<UstaBasvurusu>("/api/users/me/technician-application", { method: "POST", body: JSON.stringify(g) });

export type YuklenenCv = { assetId: string; ad: string };

// Özgeçmiş (PDF ya da fotoğraf) seçtirir; iptal edilirse null döner. En çok 10 MB.
export async function cvSec(): Promise<DocumentPicker.DocumentPickerAsset | null> {
  const s = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/jpeg", "image/png"], copyToCacheDirectory: true });
  if (s.canceled) return null;
  const dosya = s.assets[0];
  if (dosya.size && dosya.size > 10 * 1024 * 1024) throw new Error("Dosya en çok 10 MB olabilir.");
  return dosya;
}

// Seçilen özgeçmişi yükler (upload-url → PUT → confirm); sunucu dosya türünü TechnicianCv amacıyla kabul eder.
export async function cvYukle(dosya: DocumentPicker.DocumentPickerAsset): Promise<YuklenenCv> {
  const tur = dosya.mimeType ?? "application/pdf";
  const hedef = await istek<{ assetId: string; uploadUrl: string; httpMethod: string; requiredHeaders: Record<string, string> }>(
    "/api/assets/upload-url",
    { method: "POST", body: JSON.stringify({ purpose: "TechnicianCv", contentType: tur, fileName: dosya.name }) },
  );
  const adres = hedef.uploadUrl.startsWith("http") ? hedef.uploadUrl : `${API_URL}${hedef.uploadUrl}`;
  const govde = await (await fetch(dosya.uri)).blob();
  const yanit = await fetch(adres, { method: hedef.httpMethod, headers: hedef.requiredHeaders, body: govde }).catch(() => null);
  if (!yanit?.ok) throw new Error("Özgeçmiş yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.");
  await istek(`/api/assets/${hedef.assetId}/confirm`, { method: "POST", body: JSON.stringify({}) });
  return { assetId: hedef.assetId, ad: dosya.name };
}
