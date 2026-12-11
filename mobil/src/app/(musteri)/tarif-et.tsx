import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { kategoriOner, type KategoriOnerisi } from "@/lib/api/asistan";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// "Tarif et": müşteri sorunu kendi cümleleriyle anlatır, yapay zekâ uygun hizmet kategorilerini önerir.
// Öneriye basınca o kategorinin keşif talebi formu açılır. Servis ulaşılamazsa listeden seçmeye devam edilir.
export default function TarifEt() {
  const router = useRouter();
  const [metin, setMetin] = useState("");
  const [oneriler, setOneriler] = useState<KategoriOnerisi[] | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const oner = async () => {
    if (metin.trim().length < 5) return setHata("Sorunu biraz daha ayrıntılı anlatın.");
    setHata(null);
    setYukleniyor(true);
    setOneriler(null);
    try {
      setOneriler(await kategoriOner(metin.trim()));
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Öneri alınamadı, hizmetler listesinden seçebilirsiniz.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Ekran>
      <GeriBasligi baslik="Sorunu tarif edin" />
      <Text style={yazi.soluk}>Ne olduğunu kendi cümlelerinizle yazın, size uygun hizmet kategorilerini önerelim.</Text>
      <MetinGirdisi
        etiket="Sorun"
        value={metin}
        onChangeText={setMetin}
        placeholder="Örn. Motor rölantide titriyor ve yakıt kokusu geliyor"
        multiline
        maxLength={1000}
        style={{ height: 130, paddingTop: bosluk.md, textAlignVertical: "top" }}
      />
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme yazi="Kategori öner" basildi={oner} yukleniyor={yukleniyor} pasif={metin.trim().length === 0} />

      {oneriler && oneriler.length === 0 ? (
        <View style={styles.bos}>
          <Text style={yazi.govde}>Uygun bir kategori bulunamadı. Hizmetler listesinden seçebilirsiniz.</Text>
          <Dugme ikincil yazi="Hizmetlere göz at" basildi={() => router.replace("/(musteri)/(sekmeler)/hizmetler")} />
        </View>
      ) : null}

      {(oneriler ?? []).map((o) => (
        <Pressable
          key={o.id}
          style={({ pressed }) => [styles.kart, pressed && { opacity: 0.7 }]}
          onPress={() => router.push({ pathname: "/(musteri)/talep/[kategoriId]", params: { kategoriId: o.id, ad: o.name } })}
        >
          <View style={styles.simge}>
            <MaterialCommunityIcons name="creation" size={22} color={renk.birincil} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={yazi.altBaslik}>{o.name}</Text>
            <Text style={yazi.soluk}>%{Math.round(o.confidence * 100)} uyum</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={renk.metinSoluk} />
        </Pressable>
      ))}
      {oneriler && oneriler.length > 0 ? (
        <Text style={yazi.soluk}>Öneriler yapay zekâ tarafından üretilir; emin değilseniz hizmetler listesine de bakabilirsiniz.</Text>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  hata: { color: renk.hata, fontWeight: "600" },
  bos: { gap: bosluk.md },
  kart: {
    flexDirection: "row",
    alignItems: "center",
    gap: bosluk.md,
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
  },
  simge: {
    width: 44,
    height: 44,
    borderRadius: yaricap.sm,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
  },
});
