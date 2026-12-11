import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { bosluk, renk, yaricap } from "@/theme";

type Cip = { id: string | null; ad: string };
type Props = { cipler: Cip[]; secili: string | null; sec: (id: string | null) => void };

// Yatay kaydırılan kategori süzgeci. id=null "Tümü" demektir.
export function KategoriCipleri({ cipler, secili, sec }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.satir}>
      {cipler.map((c) => {
        const aktif = c.id === secili;
        return (
          <Pressable key={c.id ?? "tumu"} onPress={() => sec(c.id)} style={[styles.cip, aktif && styles.aktifCip]}>
            <Text style={[styles.yazi, aktif && styles.aktifYazi]}>{c.ad}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  satir: { gap: bosluk.sm },
  cip: {
    paddingHorizontal: bosluk.lg,
    paddingVertical: bosluk.sm + 2,
    borderRadius: yaricap.tam,
    backgroundColor: renk.kart,
    borderWidth: 1,
    borderColor: renk.kenarlik,
  },
  aktifCip: { backgroundColor: renk.birincilKoyu, borderColor: renk.birincilKoyu },
  yazi: { fontSize: 14, fontWeight: "600", color: renk.metinSoluk },
  aktifYazi: { color: "#fff" },
});
