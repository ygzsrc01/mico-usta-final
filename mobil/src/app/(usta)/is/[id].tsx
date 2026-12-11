import { useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { IsOzeti } from "@/components/IsOzeti";
import { UstaIslemleri } from "@/components/UstaIslemleri";
import { VeriDurumu } from "@/components/VeriDurumu";
import { talepGetir } from "@/lib/api/talepler";
import { useVeri } from "@/lib/useVeri";

// Usta iş detayı (GET /api/requests/{id}): ortak özet + işin durumuna göre ustanın yapabilecekleri.
export default function UstaIsDetayi() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const getir = useCallback(() => talepGetir(id), [id]);
  const is = useVeri(getir);
  const t = is.veri;

  return (
    <Ekran>
      <GeriBasligi baslik={t?.code ?? "İş detayı"} />
      <VeriDurumu yukleniyor={is.yukleniyor && !t} hata={is.hata} yenile={is.yenile} />
      {t ? (
        <>
          <UstaIslemleri talep={t} yenile={is.yenile} />
          <IsOzeti talep={t} yapilanlariGizle={t.status === "Started"} />
        </>
      ) : null}
    </Ekran>
  );
}
