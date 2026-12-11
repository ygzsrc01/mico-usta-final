import { istek } from "./client";
import type {
  AbonelikPaketi,
  AbonelikPaketiDetayi,
  Fiyatlandirma,
  Hizmet,
  HizmetDetayi,
  Kategori,
  Sayfali,
} from "./tipler";

export const kategorileriGetir = () => istek<Kategori[]>("/api/categories");

// 70 hizmetin tamamı tek istekte gelir; arama ve süzme cihazda yapılır
// (canlı aramada Türkçe karakterli sorgular sonuç vermiyor: "dümen", "dip boyası").
export const hizmetleriGetir = async () =>
  (await istek<Sayfali<Hizmet>>("/api/services?pageSize=100")).items;

export const hizmetDetayiGetir = (slug: string) =>
  istek<HizmetDetayi>(`/api/services/${encodeURIComponent(slug)}`);

export const fiyatiGetir = () => istek<Fiyatlandirma>("/api/pricing");

export const paketleriGetir = () => istek<AbonelikPaketi[]>("/api/subscription-plans");

export const paketDetayiGetir = (slug: string) =>
  istek<AbonelikPaketiDetayi>(`/api/subscription-plans/${encodeURIComponent(slug)}`);
