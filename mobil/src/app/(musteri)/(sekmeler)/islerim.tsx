import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { BosDurum } from "@/components/BosDurum";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { EkranBasligi } from "@/components/EkranBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { TalepKarti } from "@/components/TalepKarti";
import { VeriDurumu } from "@/components/VeriDurumu";
import { useOturum } from "@/context/OturumContext";
import { talepleriGetir, type TalepKapsami } from "@/lib/api/talepler";
import { useVeri } from "@/lib/useVeri";
import { StyleSheet, Text, View } from "react-native";
import { baslikYaziTipi, bosluk, renk, yaricap } from "@/theme";

const sekmeler = [
  { id: "All", ad: "Tümü" },
  { id: "Active", ad: "Aktif" },
  { id: "Past", ad: "Geçmiş" },
];

// İşlerim: devam eden ve sonlanmış talepler (GET /api/requests?scope=...). Ekrana dönülünce tazelenir.
export default function Islerim() {
  const router = useRouter();
  const { kullanici } = useOturum();
  const onizleme = kullanici?.id === "onizleme";
  const [kapsam, setKapsam] = useState<TalepKapsami | "All">("All");

  // Aktif ve geçmiş birlikte çekilir: üstteki sayılar ve "Tümü" sekmesi için.
  const getir = useCallback(
    () =>
      onizleme
        ? Promise.reject(new Error("Önizleme modunda işler yüklenmez, gerçek girişle deneyin."))
        : Promise.all([talepleriGetir("Active"), talepleriGetir("Past")]).then(([a, g]) => ({ a, g })),
    [onizleme],
  );
  const hepsi = useVeri(getir);
  const talepler = { ...hepsi, veri: hepsi.veri ? (kapsam === "Active" ? hepsi.veri.a : kapsam === "Past" ? hepsi.veri.g : [...hepsi.veri.a, ...hepsi.veri.g]) : null };
  const tamamlanan = hepsi.veri?.g.filter((t) => t.status === "Completed").length ?? 0;

  const { yenile } = talepler;
  useFocusEffect(
    useCallback(() => {
      yenile();
    }, [yenile]),
  );

  const liste = talepler.veri ?? [];

  return (
    <Ekran yenile={talepler.yenile}>
      <EkranBasligi baslik="Hizmetlerim" takvim={() => router.push("/(musteri)/takvim")} />
      {hepsi.veri ? (
        <View style={styles.ozet}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ozetEtiket}>HİZMET TAKİBİ</Text>
            <Text style={styles.ozetYazi}>Tüm talepleriniz tek ekranda.</Text>
          </View>
          <Sayi n={hepsi.veri.a.length + hepsi.veri.g.length} ad="Toplam" />
          <Sayi n={hepsi.veri.a.length} ad="Aktif" />
          <Sayi n={tamamlanan} ad="Biten" />
        </View>
      ) : null}
      <KategoriCipleri
        cipler={sekmeler.map((x) => ({ ...x, ad: hepsi.veri ? `${x.ad} (${x.id === "All" ? hepsi.veri.a.length + hepsi.veri.g.length : x.id === "Active" ? hepsi.veri.a.length : hepsi.veri.g.length})` : x.ad }))}
        secili={kapsam}
        sec={(id) => id && setKapsam(id as TalepKapsami | "All")}
      />

      <VeriDurumu yukleniyor={talepler.yukleniyor && !talepler.veri} hata={talepler.hata} yenile={talepler.yenile} />

      {talepler.veri && liste.length === 0 ? (
        <>
          <BosDurum
            simge="anchor"
            baslik={kapsam !== "Past" ? "Devam eden hizmetiniz yok" : "Geçmiş hizmetiniz yok"}
            aciklama={
              kapsam !== "Past"
                ? "Bir hizmet seçip keşif talebi oluşturduğunuzda burada görünecek."
                : "Tamamlanan ve iptal edilen hizmetleriniz burada listelenir."
            }
          />
          <Dugme ikincil yazi="Hizmetlere göz at" basildi={() => router.push("/(musteri)/(sekmeler)/hizmetler")} />
        </>
      ) : (
        liste.map((t) => (
          <TalepKarti key={t.id} talep={t} basildi={() => router.push({ pathname: "/(musteri)/is/[id]", params: { id: t.id } })} />
        ))
      )}
    </Ekran>
  );
}

function Sayi({ n, ad }: { n: number; ad: string }) {
  return (
    <View style={{ alignItems: "center", minWidth: 48 }}>
      <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>{n}</Text>
      <Text style={{ color: renk.koyuUzeriSoluk, fontSize: 11 }}>{ad}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ozet: { backgroundColor: renk.birincilKoyu, borderRadius: yaricap.lg, padding: bosluk.lg, flexDirection: "row", alignItems: "center", gap: bosluk.sm },
  ozetEtiket: { color: renk.birincilParlak, fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  ozetYazi: { color: "#fff", fontSize: 15, fontFamily: baslikYaziTipi, marginTop: 2 },
});
