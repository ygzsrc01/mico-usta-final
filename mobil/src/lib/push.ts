import Constants from "expo-constants";
import * as Device from "expo-device";
import { isRunningInExpoGo } from "expo";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { pushJetonuKaydet, pushJetonuSil } from "@/lib/api/cihazlar";
import type { Rol } from "@/context/OturumContext";

// PUSH BİLDİRİM (telefon). Tarayıcı sürümü: push.web.ts (push yok).
//
// Push yalnız uygulamanın derlenmiş sürümünde çalışır (APK / geliştirme sürümü). Expo Go, SDK 53'ten beri uzak
// bildirimleri desteklemez; Expo Go'da bu dosya sessizce hiçbir şey yapmaz, uygulama içi bildirimler çalışmaya devam eder.
// Gerekenler (EKIP_KURULUM_REHBERI.md → Push bildirim):
//   - EAS proje kimliği (eas init → app.json extra.eas.projectId)
//   - Android için Firebase (FCM) kimlik bilgileri EAS'a yüklenmiş olmalı

export const ANDROID_KANALI = "varsayilan"; // backend'in gönderdiği channelId ile aynı

// Uygulama açıkken gelen bildirim de üstte gösterilsin.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let kayitliJeton: string | null = null;

export type PushDurumu = { durum: "kayitli" | "atlandi" | "izin-yok" | "hata"; neden?: string };

// Girişten sonra çağrılır: izin ister, Expo push jetonunu alır ve backend'e kaydeder.
export async function pushKaydi(): Promise<PushDurumu> {
  try {
    if (isRunningInExpoGo()) return { durum: "atlandi", neden: "Expo Go push desteklemiyor (derlenmiş sürüm gerekir)." };
    if (!Device.isDevice) return { durum: "atlandi", neden: "Emülatör/simülatör: push için gerçek cihaz gerekir." };

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(ANDROID_KANALI, {
        name: "Miço Usta bildirimleri",
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: "#0E9AA7",
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return { durum: "izin-yok", neden: "Bildirim izni verilmedi." };

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return { durum: "atlandi", neden: "EAS proje kimliği yok (eas init çalıştırılmalı)." };

    const { data: jeton } = await Notifications.getExpoPushTokenAsync({ projectId });
    await pushJetonuKaydet(jeton, Platform.OS === "ios" ? "ios" : "android", Device.deviceName ?? Device.modelName ?? null);
    kayitliJeton = jeton;
    return { durum: "kayitli" };
  } catch (e) {
    console.log("[Push] Kayıt yapılamadı:", String(e));
    return { durum: "hata", neden: e instanceof Error ? e.message : String(e) };
  }
}

// Çıkışta çağrılır: bu cihaza artık bu kullanıcının bildirimleri gitmesin.
export async function pushKaydiniSil() {
  if (!kayitliJeton) return;
  try {
    await pushJetonuSil(kayitliJeton);
  } catch {
    // Sunucuya ulaşılamasa da çıkış sürer; jeton bir sonraki girişte yeni kullanıcıya devredilir.
  }
  kayitliJeton = null;
}

// Bildirime dokununca ilgili işin detayını açar (uygulama kapalıyken dokunulduysa açılışta da).
export function useBildirimYonlendirme(rol: Rol | null) {
  const router = useRouter();

  useEffect(() => {
    if (!rol) return;
    const ac = (yanit: Notifications.NotificationResponse | null) => {
      const talepId = yanit?.notification.request.content.data?.serviceRequestId;
      if (typeof talepId !== "string" || !talepId) return;
      const pathname = rol === "Technician" ? "/(usta)/is/[id]" : rol === "Admin" ? "/(yonetici)/is/[id]" : "/(musteri)/is/[id]";
      router.push({ pathname, params: { id: talepId } });
    };

    // Uygulama bildirime dokunularak açıldıysa: gezinme yapısı kurulsun diye kısa bir gecikmeyle aç.
    const son = Notifications.getLastNotificationResponse();
    const zamanlayici = son
      ? setTimeout(() => {
          ac(son);
          Notifications.clearLastNotificationResponse();
        }, 300)
      : undefined;
    const abonelik = Notifications.addNotificationResponseReceivedListener(ac);
    return () => {
      abonelik.remove();
      if (zamanlayici) clearTimeout(zamanlayici);
    };
  }, [rol, router]);
}
