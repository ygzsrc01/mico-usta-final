import { MaterialCommunityIcons } from "@expo/vector-icons";
import { GestureResponderEvent, Pressable, StyleSheet, Text } from "react-native";
import { renk } from "@/theme";

type Props = {
  onPress?: ((e: GestureResponderEvent) => void) | null;
  accessibilityState?: { selected?: boolean };
};

// Alt çubuğun ortasındaki yükseltilmiş çapa düğmesi ("İşlerim"), altında etiketiyle.
export function OrtaSekmeDugmesi({ onPress, accessibilityState }: Props) {
  const secili = accessibilityState?.selected;
  return (
    <Pressable onPress={onPress ?? undefined} style={styles.kap}>
      <Pressable onPress={onPress ?? undefined} style={[styles.daire, secili && styles.seciliDaire]}>
        <MaterialCommunityIcons name="anchor" size={28} color="#fff" />
      </Pressable>
      <Text style={[styles.etiket, secili && styles.seciliEtiket]}>İşlerim</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kap: { flex: 1, alignItems: "center" },
  daire: {
    marginTop: -22,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: renk.birincilParlak,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: renk.birincilKoyu,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  seciliDaire: { backgroundColor: renk.mercan },
  etiket: { marginTop: 4, fontSize: 11, fontWeight: "600", color: renk.koyuUzeriSoluk },
  seciliEtiket: { color: renk.birincilParlak },
});
