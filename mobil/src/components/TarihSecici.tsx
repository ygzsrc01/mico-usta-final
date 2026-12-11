import { useMemo } from "react";
import { gunler } from "@/lib/tarih";
import { KategoriCipleri } from "./KategoriCipleri";

type Props = { secili: string | null; sec: (gun: string) => void; gunSayisi?: number };

// Randevu günü seçici: bugünden itibaren yatay kaydırılan gün çipleri (müşteri saat seçmez).
export function TarihSecici({ secili, sec, gunSayisi = 30 }: Props) {
  const liste = useMemo(() => gunler(gunSayisi), [gunSayisi]);
  return <KategoriCipleri cipler={liste} secili={secili} sec={(id) => id && sec(id)} />;
}
