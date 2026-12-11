import { istek } from "./client";
import type {
  Gider,
  GiderGirdisi,
  GiderOzeti,
  MotorSaatiKaydi,
  Sayfali,
  ServisKaydi,
  ServisKaydiGirdisi,
  Tekne,
} from "./tipler";

const govde = (yontem: string, nesne?: object): RequestInit => ({
  method: yontem,
  body: nesne ? JSON.stringify(nesne) : undefined,
});

// --- Motor saati ---
export const motorSaatiGuncelle = (tekneId: string, saat: number) =>
  istek<Tekne>(`/api/boats/${tekneId}/engine-hours`, govde("POST", { engineHours: saat }));

export const motorSaatiGecmisi = async (tekneId: string) =>
  (await istek<Sayfali<MotorSaatiKaydi>>(`/api/boats/${tekneId}/engine-hours?pageSize=10`)).items;

// --- Servis kayıtları (usta işleri otomatik düşer, sahibin elle girdikleri silinebilir) ---
export const servisKayitlari = async (tekneId: string) =>
  (await istek<Sayfali<ServisKaydi>>(`/api/boats/${tekneId}/service-records?pageSize=50`)).items;

export const servisKaydiEkle = (tekneId: string, girdi: ServisKaydiGirdisi) =>
  istek<ServisKaydi>(`/api/boats/${tekneId}/service-records`, govde("POST", girdi));

export const servisKaydiSil = (tekneId: string, kayitId: string) =>
  istek<null>(`/api/boats/${tekneId}/service-records/${kayitId}`, govde("DELETE"));

// --- Giderler ---
export const giderOzeti = (tekneId: string) => istek<GiderOzeti>(`/api/boats/${tekneId}/expenses/summary`);

export const giderler = async (tekneId: string) =>
  (await istek<Sayfali<Gider>>(`/api/boats/${tekneId}/expenses?pageSize=50`)).items;

export const giderEkle = (tekneId: string, girdi: GiderGirdisi) =>
  istek<Gider>(`/api/boats/${tekneId}/expenses`, govde("POST", girdi));

export const giderSil = (tekneId: string, giderId: string) =>
  istek<null>(`/api/boats/${tekneId}/expenses/${giderId}`, govde("DELETE"));
