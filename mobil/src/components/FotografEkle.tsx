import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { fotografSec, fotografYukle, type FotoAmaci, type YuklenenFoto } from "@/lib/api/dosyalar";
import { bosluk, renk, yaricap } from "@/theme";
import { Uyari } from "@/lib/uyari";

type Props = {
  amac: FotoAmaci;
  fotolar: YuklenenFoto[];
  degisti: (fotolar: YuklenenFoto[]) => void;
  etiket?: string;
  enFazla?: number;
};

// Fotoğraf ekleme: kamera/galeri seçimi, hemen yükleme, küçük resim önizlemesi ve kaldırma.
export function FotografEkle({ amac, fotolar, degisti, etiket = "Fotoğraf", enFazla = 10 }: Props) {
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const ekle = async (kaynak: "kamera" | "galeri") => {
    setHata(null);
    try {
      const secilen = await fotografSec(kaynak);
      if (!secilen) return;
      setYukleniyor(true);
      const yuklenen = await fotografYukle(secilen, amac);
      degisti([...fotolar, yuklenen]);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Fotoğraf eklenemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  const sor = () =>
    Uyari.alert(etiket, "Fotoğrafı nereden ekleyelim?", [
      { text: "Kamera", onPress: () => void ekle("kamera") },
      { text: "Galeri", onPress: () => void ekle("galeri") },
      { text: "Vazgeç", style: "cancel" },
    ]);

  return (
    <View style={styles.kap}>
      <Text style={styles.etiket}>{etiket}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.satir}>
        {fotolar.map((f) => (
          <View key={f.assetId}>
            <Image source={{ uri: f.yerelUri }} style={styles.kucuk} contentFit="cover" />
            <Pressable
              style={styles.kaldir}
              hitSlop={8}
              onPress={() => degisti(fotolar.filter((x) => x.assetId !== f.assetId))}
              accessibilityLabel="Fotoğrafı kaldır"
            >
              <MaterialCommunityIcons name="close" size={16} color="#fff" />
            </Pressable>
          </View>
        ))}
        {fotolar.length < enFazla ? (
          <Pressable style={styles.ekle} onPress={sor} disabled={yukleniyor}>
            {yukleniyor ? (
              <ActivityIndicator color={renk.birincil} />
            ) : (
              <MaterialCommunityIcons name="camera-plus-outline" size={26} color={renk.birincil} />
            )}
          </Pressable>
        ) : null}
      </ScrollView>
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { gap: bosluk.xs + 2 },
  etiket: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk, textTransform: "uppercase" },
  satir: { gap: bosluk.sm },
  kucuk: { width: 76, height: 76, borderRadius: yaricap.sm },
  kaldir: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: renk.hata,
    alignItems: "center",
    justifyContent: "center",
  },
  ekle: {
    width: 76,
    height: 76,
    borderRadius: yaricap.sm,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: renk.kenarlik,
    backgroundColor: renk.kart,
    alignItems: "center",
    justifyContent: "center",
  },
  hata: { color: renk.hata, fontWeight: "600", fontSize: 13 },
});
