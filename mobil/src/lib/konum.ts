import * as Location from "expo-location";
import type { Nokta } from "./mesafe";

export { mesafeKm, type Nokta } from "./mesafe";

// Kullanıcının konumunu izin isteyerek bir kez alır (yalnız uygulama açıkken kullanılır, arka planda izlenmez).
export async function konumAl(): Promise<Nokta> {
  const izin = await Location.requestForegroundPermissionsAsync();
  if (!izin.granted) throw new Error("Konum izni verilmedi.");
  const k = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: k.coords.latitude, lon: k.coords.longitude };
}
