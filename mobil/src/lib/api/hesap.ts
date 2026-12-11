import { istek } from "./client";
import type { Bildirim, Profil, ProfilGuncelleme, Sayfali } from "./tipler";

// --- Profil (giriş gerekir) ---
export const profilGetir = () => istek<Profil>("/api/users/me");

export const profilGuncelle = (govde: ProfilGuncelleme) =>
  istek<Profil>("/api/users/me", { method: "PUT", body: JSON.stringify(govde) });

// --- Bildirim kutusu (giriş gerekir) ---
export const bildirimleriGetir = async () =>
  (await istek<Sayfali<Bildirim>>("/api/notifications?pageSize=50")).items;

export const okunmamisSayisi = async () =>
  (await istek<{ count: number }>("/api/notifications/unread-count")).count;

export const bildirimiOkunduYap = (id: string) =>
  istek<Bildirim>(`/api/notifications/${id}/read`, { method: "POST" });

export const tumBildirimleriOkunduYap = () =>
  istek<{ count: number }>("/api/notifications/read-all", { method: "POST" });
