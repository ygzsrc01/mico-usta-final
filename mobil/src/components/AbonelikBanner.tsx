import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Hizmetler listesinin üstündeki "Abonelik paketleri" kartı.
export function AbonelikBanner({ basildi }: { basildi: () => void }) {
  return (
    <Pressable onPress={basildi} style={({ pressed }) => [styles.kart, pressed && styles.basili]}>
      <View style={styles.simgeKutusu}>
        <MaterialCommunityIcons name="shield-check-outline" size={24} color={renk.birincil} />
      </View>
      <View style={styles.metin}>
        <Text style={yazi.altBaslik}>Abonelik paketleri</Text>
        <Text style={yazi.soluk}>Teknenizin düzenli bakımı tek pakette. Keşif için bedel alınmaz.</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color={renk.metinSoluk} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  basili: { opacity: 0.7 },
  simgeKutusu: {
    width: 48,
    height: 48,
    borderRadius: yaricap.md,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
  },
  metin: { flex: 1, gap: 2 },
});
