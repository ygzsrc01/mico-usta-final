import type { Rol } from "@/context/OturumContext";

// Tarayıcı sürümünde push bildirim yok (Expo Push Service yalnız iOS/Android). Uygulama içi bildirimler ve
// zil rozeti web'de de çalışır.
export type PushDurumu = { durum: "kayitli" | "atlandi" | "izin-yok" | "hata"; neden?: string };

export async function pushKaydi(): Promise<PushDurumu> {
  return { durum: "atlandi", neden: "Tarayıcıda push yok." };
}

export async function pushKaydiniSil() {}

export function useBildirimYonlendirme(_rol: Rol | null) {}
