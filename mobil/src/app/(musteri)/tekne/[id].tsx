import { useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { TekneFormu } from "@/components/TekneFormu";
import { VeriDurumu } from "@/components/VeriDurumu";
import { tekneGetir } from "@/lib/api/tekneler";
import { useVeri } from "@/lib/useVeri";

// Tekne düzenleme: tekneyi çeker (GET /api/boats/{id}), sonra formu o değerlerle açar.
export default function TekneDuzenle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const getir = useCallback(() => tekneGetir(id), [id]);
  const tekne = useVeri(getir);

  if (!tekne.veri) {
    return (
      <Ekran>
        <GeriBasligi baslik="Tekneyi düzenle" />
        <VeriDurumu yukleniyor={tekne.yukleniyor} hata={tekne.hata} yenile={tekne.yenile} />
      </Ekran>
    );
  }
  return <TekneFormu baslangic={tekne.veri} />;
}
