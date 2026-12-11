import { istek } from "./client";

export type KategoriOnerisi = { id: string; name: string; slug: string; segment: string; confidence: number };

// "Tarif et": müşterinin serbest metin anlatımına uygun hizmet kategorilerini yapay zekâ önerir
// (POST /api/assistant/category-suggestions, yalnız müşteri, hız sınırlı). Tekne dikeyiyle sınırlıdır.
export const kategoriOner = async (aciklama: string) =>
  (
    await istek<{ suggestions: KategoriOnerisi[] }>("/api/assistant/category-suggestions", {
      method: "POST",
      body: JSON.stringify({ description: aciklama, segment: "Marine" }),
    })
  ).suggestions;
