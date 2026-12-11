import { istek } from "./client";
import type { Tekne, TekneGirdisi } from "./tipler";

// Tüm tekne uçları yalnız tekne sahibi (Customer) içindir.
export const tekneleriGetir = () => istek<Tekne[]>("/api/boats");

export const tekneOlustur = (girdi: TekneGirdisi) =>
  istek<Tekne>("/api/boats", { method: "POST", body: JSON.stringify(girdi) });

// Güncellemede backend isActive'i de ister; aktif tutulur.
export const tekneGuncelle = (id: string, girdi: TekneGirdisi) =>
  istek<Tekne>(`/api/boats/${id}`, { method: "PUT", body: JSON.stringify({ ...girdi, isActive: true }) });

export const tekneSil = (id: string) => istek<null>(`/api/boats/${id}`, { method: "DELETE" });

export const tekneGetir = (id: string) => istek<Tekne>(`/api/boats/${id}`);
