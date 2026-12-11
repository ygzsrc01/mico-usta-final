import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { BosDurum } from "@/components/BosDurum";
import { Ekran } from "@/components/Ekran";
import { EkranBasligi } from "@/components/EkranBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { TalepKarti } from "@/components/TalepKarti";
import { VeriDurumu } from "@/components/VeriDurumu";
import { useOturum } from "@/context/OturumContext";
import { talepleriGetir, type TalepKapsami } from "@/lib/api/talepler";
import { useVeri } from "@/lib/useVeri";

const sekmeler = [
  { id: "Active", ad: "Aktif" },
  { id: "Past", ad: "Geçmiş" },
];

// Usta İşlerim: bana atanan işler (GET /api/requests?scope=...). Ekrana dönülünce tazelenir.
export default function UstaIslerim() {
  const router = useRouter();
  const { kullanici } = useOturum();
  const onizleme = kullanici?.id === "onizleme";
  const [kapsam, setKapsam] = useState<TalepKapsami>("Active");

  const getir = useCallback(
    () => (onizleme ? Promise.reject(new Error("Önizleme modunda işler yüklenmez, gerçek girişle deneyin.")) : talepleriGetir(kapsam)),
    [onizleme, kapsam],
  );
  const isler = useVeri(getir);

  const { yenile } = isler;
  useFocusEffect(
    useCallback(() => {
      yenile();
    }, [yenile]),
  );

  const liste = isler.veri ?? [];

  return (
    <Ekran yenile={isler.yenile}>
      <EkranBasligi baslik="İşlerim" altBaslik="Size atanan işler" />
      <KategoriCipleri cipler={sekmeler} secili={kapsam} sec={(id) => id && setKapsam(id as TalepKapsami)} />

      <VeriDurumu yukleniyor={isler.yukleniyor && !isler.veri} hata={isler.hata} yenile={isler.yenile} />

      {isler.veri && liste.length === 0 ? (
        <BosDurum
          simge="anchor"
          baslik={kapsam === "Active" ? "Aktif işiniz yok" : "Geçmiş işiniz yok"}
          aciklama={kapsam === "Active" ? "Size bir iş atandığında burada görünecek." : "Tamamladığınız işler burada listelenir."}
        />
      ) : (
        liste.map((t) => (
          <TalepKarti usta key={t.id} talep={t} basildi={() => router.push({ pathname: "/(usta)/is/[id]", params: { id: t.id } })} />
        ))
      )}
    </Ekran>
  );
}
