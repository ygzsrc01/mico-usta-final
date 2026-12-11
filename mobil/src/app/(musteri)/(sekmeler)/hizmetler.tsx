import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AbonelikBanner } from "@/components/AbonelikBanner";
import { AramaKutusu } from "@/components/AramaKutusu";
import { EkranBasligi } from "@/components/EkranBasligi";
import { HizmetKarti } from "@/components/HizmetKarti";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { VeriDurumu } from "@/components/VeriDurumu";
import { hizmetleriGetir, kategorileriGetir } from "@/lib/api/katalog";
import { kategoriSimgesi } from "@/lib/kategoriSimgesi";
import { sadelestir } from "@/lib/metin";
import { useKesifBedeli } from "@/lib/useKesifBedeli";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yazi } from "@/theme";

// Hizmet kataloğu: canlı API'den (herkese açık uçlar) hizmet, kategori ve keşif bedelini çeker.
// Keşfet'ten bir kategoriye basılınca `kategori` parametresiyle o kategori seçili açılır.
export default function Hizmetler() {
  const router = useRouter();
  const { kategori } = useLocalSearchParams<{ kategori?: string }>();

  const hizmetler = useVeri(hizmetleriGetir);
  const kategoriler = useVeri(kategorileriGetir);

  const [arama, setArama] = useState("");
  const [seciliKategori, setSeciliKategori] = useState<string | null>(null);

  useEffect(() => {
    if (kategori) setSeciliKategori(kategori);
  }, [kategori]);

  // Hizmeti olmayan kategoriler (Güneş Enerji, Diğer) çiplerde gösterilmez.
  const kategoriVar = useMemo(
    () => (kategoriler.veri ?? []).filter((k) => k.serviceTypeCount > 0),
    [kategoriler.veri],
  );
  const simgeBul = useMemo(() => {
    const harita = new Map((kategoriler.veri ?? []).map((k) => [k.id, kategoriSimgesi(k.iconKey)]));
    return (kategoriId: string) => harita.get(kategoriId) ?? kategoriSimgesi("");
  }, [kategoriler.veri]);

  const gorunenler = useMemo(() => {
    const sorgu = sadelestir(arama.trim());
    return (hizmetler.veri ?? []).filter((h) => {
      if (seciliKategori && h.serviceCategoryId !== seciliKategori) return false;
      if (!sorgu) return true;
      return sadelestir([h.name, h.categoryName, ...h.tags].join(" ")).includes(sorgu);
    });
  }, [hizmetler.veri, arama, seciliKategori]);

  const cipler = [{ id: null, ad: "Tümü" }, ...kategoriVar.map((k) => ({ id: k.id, ad: k.name }))];
  const { tutar: kesifBedeli } = useKesifBedeli();

  return (
    <SafeAreaView style={styles.kok} edges={["top"]}>
      <FlatList
        data={gorunenler}
        keyExtractor={(h) => h.id}
        contentContainerStyle={styles.liste}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.baslikAlani}>
            <EkranBasligi
              baslik="Hizmetler"
              altBaslik={hizmetler.veri ? `${hizmetler.veri.length} hizmet` : undefined}
            />
            <AramaKutusu deger={arama} degisti={setArama} ipucu="Hizmet ara, örneğin dip boyası" />
            <KategoriCipleri cipler={cipler} secili={seciliKategori} sec={setSeciliKategori} />
            <AbonelikBanner basildi={() => router.push("/(musteri)/abonelik")} />
          </View>
        }
        renderItem={({ item }) => (
          <HizmetKarti
            hizmet={item}
            kesifBedeli={kesifBedeli}
            simge={simgeBul(item.serviceCategoryId)}
            basildi={() => router.push({ pathname: "/(musteri)/hizmet/[slug]", params: { slug: item.slug } })}
          />
        )}
        ListEmptyComponent={
          hizmetler.veri ? (
            <Text style={[yazi.soluk, styles.bos]}>Aramanızla eşleşen hizmet bulunamadı.</Text>
          ) : (
            <VeriDurumu yukleniyor={hizmetler.yukleniyor} hata={hizmetler.hata} yenile={hizmetler.yenile} />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, backgroundColor: renk.arkaplan },
  liste: { padding: bosluk.lg, paddingBottom: 120, gap: bosluk.md },
  baslikAlani: { gap: bosluk.md, marginBottom: bosluk.sm },
  bos: { textAlign: "center", paddingVertical: bosluk.xxl },
});
