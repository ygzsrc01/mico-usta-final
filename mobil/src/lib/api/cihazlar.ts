import { istek } from "./client";

// Push bildirim için cihaz kaydı (backend: routes/devices.ts)
export const pushJetonuKaydet = (token: string, platform: "ios" | "android", deviceName: string | null) =>
  istek<{ id: string; registered: boolean }>("/api/devices/push-token", {
    method: "POST",
    body: JSON.stringify({ token, platform, deviceName }),
  });

export const pushJetonuSil = (token: string) =>
  istek<{ registered: boolean }>("/api/devices/push-token", { method: "DELETE", body: JSON.stringify({ token }) });
