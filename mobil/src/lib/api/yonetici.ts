import { istek } from "./client";
import type { Rapor, RandevuIstegi, TalepDurumu, YonetimHizmeti, YonetimMusterisi, YonetimPaketi, YonetimUstasi, YoneticiPanel, YoneticiTalebi, YoneticiUsta } from "./tipler";

const govde = (b?: unknown) => ({ method: "POST", body: JSON.stringify(b ?? {}) });

// Operasyon ekibinin (Admin rolü) uçları.
export const yoneticiPaneli = () => istek<YoneticiPanel>("/api/overview/admin");

export const yoneticiTalepleri = (suzgec: { durum?: TalepDurumu | null; atanmamis?: boolean } = {}) => {
  const q = new URLSearchParams();
  if (suzgec.durum) q.set("status", suzgec.durum);
  if (suzgec.atanmamis) q.set("unassigned", "true");
  const s = q.toString();
  return istek<YoneticiTalebi[]>(`/api/admin/requests${s ? `?${s}` : ""}`);
};

export const ustalariGetir = () => istek<YoneticiUsta[]>("/api/admin/technicians");

export const ustaAta = (talepId: string, ustaId: string) =>
  istek<unknown>(`/api/admin/requests/${talepId}/assign`, govde({ technicianId: ustaId }));

export const randevuIstekleri = () => istek<RandevuIstegi[]>("/api/admin/appointment-changes");

export const randevuKarari = (id: string, karar: "approve" | "reject", not?: string | null) =>
  istek<unknown>(`/api/admin/appointment-changes/${id}/${karar}`, govde({ note: not ?? null }));

// --- Sistem yönetimi ---

const json = (method: string, b: unknown) => ({ method, body: JSON.stringify(b) });

export type HizmetGirdisi = {
  name: string;
  categoryId: string;
  description: string | null;
  basePrice: number | null;
  durationLabel: string | null;
  tags: string[];
  requiresInspection: boolean;
};
export const yonetimHizmetleri = () => istek<YonetimHizmeti[]>("/api/admin/services");
export const hizmetKaydet = (id: string | null, g: HizmetGirdisi) =>
  istek<YonetimHizmeti>(id ? `/api/admin/services/${id}` : "/api/admin/services", json(id ? "PUT" : "POST", g));
export const hizmetDurumu = (id: string, aktif: boolean) => istek<unknown>(`/api/admin/services/${id}/active`, json("POST", { isActive: aktif }));

export type PaketGirdisi = {
  name: string;
  summary: string | null;
  monthlyPrice: number;
  priceNote: string | null;
  allowances: { id: string; quantity: number; unitLabel: string; isUnlimited: boolean }[];
};
export const yonetimPaketleri = () => istek<YonetimPaketi[]>("/api/admin/plans");
export const paketKaydet = (id: string, g: PaketGirdisi) => istek<YonetimPaketi>(`/api/admin/plans/${id}`, json("PUT", g));
export const paketDurumu = (id: string, aktif: boolean) => istek<unknown>(`/api/admin/plans/${id}/active`, json("POST", { isActive: aktif }));

export type UstaGirdisi = {
  fullName: string;
  phoneNumber: string;
  email: string | null;
  specialty: string | null;
  city: string | null;
  bio: string | null;
  certifications: string[];
  expertiseAreas: string[];
};
export const yonetimUstalari = () => istek<YonetimUstasi[]>("/api/admin/technicians/all");
export const ustaKaydet = (id: string | null, g: UstaGirdisi) =>
  istek<YonetimUstasi>(id ? `/api/admin/technicians/${id}` : "/api/admin/technicians", json(id ? "PUT" : "POST", g));
export const ustaOnayi = (id: string, onayla: boolean, not?: string) =>
  istek<unknown>(`/api/admin/technicians/${id}/approval`, json("POST", { approve: onayla, note: not }));
export const ustaDurumu = (id: string, aktif: boolean) => istek<unknown>(`/api/admin/technicians/${id}/active`, json("POST", { isActive: aktif }));

export const yonetimMusterileri = () => istek<YonetimMusterisi[]>("/api/admin/customers");
export const musteriEkle = (g: { fullName: string; phoneNumber: string; email: string | null }) =>
  istek<{ id: string }>("/api/admin/customers", json("POST", g));

export const raporGetir = (tur: string) => istek<Rapor>(`/api/admin/reports/${tur}`);

export type ServisEmriGirdisi = {
  customerId: string;
  boatId: string;
  serviceCategoryId: string;
  marinaId: string;
  appointmentDate: string;
  note: string | null;
  isPriority: boolean;
  technicianId: string | null;
};
export const servisEmriOlustur = (g: ServisEmriGirdisi) => istek<{ serviceRequestId: string; code: string }>("/api/admin/requests", json("POST", g));
