import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { bosluk, renk, yaricap, yazi } from "@/theme";

type Props = { yukleniyor: boolean; hata: string | null; yenile: () => void };

// Liste ekranlarında: yüklenirken döner, hata olursa mesaj + "Tekrar dene" gösterir.
export function VeriDurumu({ yukleniyor, hata, yenile }: Props) {
  if (yukleniyor) {
    return (
      <View style={styles.kok}>
        <ActivityIndicator color={renk.birincil} />
      </View>
    );
  }
  if (hata) {
    return (
      <View style={styles.kok}>
        <Text style={yazi.altBaslik}>Yüklenemedi</Text>
        <Text style={[yazi.soluk, styles.metin]}>{hata}</Text>
        <Pressable onPress={yenile} style={styles.dugme}>
          <Text style={styles.dugmeYazi}>Tekrar dene</Text>
        </Pressable>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  kok: { alignItems: "center", gap: bosluk.sm, paddingVertical: bosluk.xxl * 2 },
  metin: { textAlign: "center", paddingHorizontal: bosluk.xl },
  dugme: {
    marginTop: bosluk.sm,
    backgroundColor: renk.birincil,
    borderRadius: yaricap.tam,
    paddingHorizontal: bosluk.xl,
    paddingVertical: bosluk.md,
  },
  dugmeYazi: { color: "#fff", fontWeight: "700" },
});
