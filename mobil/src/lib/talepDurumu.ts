import type { TalepDurumu } from "./api/tipler";
import { renk } from "@/theme";

// Backend JobStatus değerlerinin Türkçe karşılıkları ve rozet renkleri.
export const durumEtiketi: Record<TalepDurumu, string> = {
  PendingPayment: "Ödeme bekleniyor",
  Requested: "Talep alındı",
  Quoted: "Teklif verildi",
  Approved: "Onaylandı",
  Started: "İş başladı",
  Completed: "Tamamlandı",
  Cancelled: "İptal edildi",
};

export const durumRengi: Record<TalepDurumu, string> = {
  PendingPayment: renk.metinSoluk,
  Requested: renk.birincil,
  Quoted: renk.vurgu,
  Approved: renk.basari,
  Started: renk.basari,
  Completed: renk.basari,
  Cancelled: renk.hata,
};
