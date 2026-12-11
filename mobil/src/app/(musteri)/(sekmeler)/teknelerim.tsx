
import { BosDurum } from "@/components/BosDurum";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { EkranBasligi } from "@/components/EkranBasligi";
import { TekneKarti } from "@/components/TekneKarti";
import { VeriDurumu } from "@/components/VeriDurumu";
import { useOturum } from "@/context/OturumContext";
import { tekneleriGetir } from "@/lib/api/tekneler";
import { useVeri } from "@/lib/useVeri";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";

// Teknelerim: tekne listesi, ekleme ve düzenleme.
export default function Teknelerim() {
  const router = useRouter();
  const { kullanici } = useOturum();
  const onizleme = kullanici?.id === "onizleme";

  const getir = useCallback(
    () =>
      onizleme
        ? Promise.reject(
            new Error("Önizleme modunda tekneler yüklenmez, gerçek girişle deneyin."),
          )
        : tekneleriGetir(),
    [onizleme],
  );

  const tekneler = useVeri(getir);

  const { yenile } = tekneler;

  useFocusEffect(
    useCallback(() => {
      yenile();
    }, [yenile]),
  );

  const liste = tekneler.veri ?? [];
  const ekle = () => router.push("/(musteri)/tekne/yeni");

  return (
    <Ekran yenile={tekneler.yenile}>
      <EkranBasligi
        baslik="Teknelerim"
        altBaslik="Hizmet talebi için en az bir tekne gerekir"
      />

      {tekneler.veri === null ? (
        <VeriDurumu
          yukleniyor={tekneler.yukleniyor}
          hata={tekneler.hata}
          yenile={tekneler.yenile}
        />
      ) : liste.length === 0 ? (
        <>
          <BosDurum
            simge="sail-boat"
            baslik="Henüz tekneniz yok"
            aciklama="Hizmet talebi oluşturabilmek için önce teknenizi tanımlayın."
          />
          <Dugme yazi="Tekne ekle" basildi={ekle} />
        </>
      ) : (
        <>
          {liste.map((t) => (
            <TekneKarti
              key={t.id}
              tekne={t}
              basildi={() =>
                router.push({
                  pathname: "/(musteri)/tekne/karne/[id]",
                  params: { id: t.id },
                })
              }
            />
          ))}
          <Dugme yazi="Tekne ekle" basildi={ekle} ikincil />
        </>
      )}
    </Ekran>
  );
}
