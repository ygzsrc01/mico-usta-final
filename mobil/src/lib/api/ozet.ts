import { istek } from "./client";
import type { TalepDetayi, UstaGenelBakis, UstaProfili } from "./tipler";

export const ustaGenelBakis = () => istek<UstaGenelBakis>("/api/overview/technician");

export const ustaProfiliGetir = () => istek<UstaProfili>("/api/users/me/technician-profile");
export const ustaProfiliGuncelle = (g: {
  email: string | null;
  specialty: string | null;
  city: string | null;
  bio: string | null;
  expertiseAreas: string[];
  certifications: string[];
  isAvailable?: boolean;
}) => istek<UstaProfili>("/api/users/me/technician-profile", { method: "PUT", body: JSON.stringify(g) });

export const isiPuanla = (talepId: string, puan: number, yorum: string | null) =>
  istek<TalepDetayi>(`/api/requests/${talepId}/rating`, { method: "POST", body: JSON.stringify({ rating: puan, comment: yorum }) });

export type UstaTeknesi = {
  id: string;
  name: string;
  model: string | null;
  year: number | null;
  boatType: string | null;
  marinaName: string | null;
  engineManufacturer: string | null;
  engineHours: number | null;
  ownerName: string | null;
  serviceRecordCount: number;
  hasOpenJob: boolean;
};
export const ustaTekneleri = () => istek<UstaTeknesi[]>("/api/overview/technician/boats");
