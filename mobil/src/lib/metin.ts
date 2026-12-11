const para = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 0,
});

export const paraYaz = (tutar: number) => para.format(tutar);

// Aramada Türkçe karakterleri ve büyük/küçük harf farkını yok sayar: "Dümen" ~ "dumen".
export const sadelestir = (s: string) =>
  s
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");

// "3 dk önce", "2 sa önce", "12 Eki" gibi kısa göreli zaman.
export function zamanYaz(iso: string): string {
  const fark = Date.now() - new Date(iso).getTime();
  const dakika = Math.floor(fark / 60000);
  if (dakika < 1) return "az önce";
  if (dakika < 60) return `${dakika} dk önce`;
  const saat = Math.floor(dakika / 60);
  if (saat < 24) return `${saat} sa önce`;
  return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

// Paket hakkı dönemi: "Year" → "yılda", "Month" → "ayda" ...
const donemler: Record<string, string> = { Year: "yılda", Month: "ayda", Week: "haftada", Day: "günde" };
export const donemYaz = (donem: string) => donemler[donem] ?? donem;

const faturaDonemleri: Record<string, string> = { Yearly: "Yıllık", Monthly: "Aylık" };
export const faturaDonemiYaz = (d: string) => faturaDonemleri[d] ?? d;
