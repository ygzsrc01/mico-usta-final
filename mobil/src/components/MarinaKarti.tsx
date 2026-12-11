import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import type { Marina } from "@/lib/api/tipler";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Liste görünümündeki marina kartı: ad, ilçe/şehir, çekek yeri etiketi ve arama düğmesi.
export function MarinaKarti({ marina, mesafeKm }: { marina: Marina; mesafeKm?: number }) {
  const konum = [marina.district, marina.city].filter(Boolean).join(", ");
  return (
    <View style={styles.kart}>
      <View style={styles.simgeKutusu}>
        <MaterialCommunityIcons name="anchor" size={24} color={renk.birincil} />
      </View>
      <View style={styles.metin}>
        <Text style={yazi.altBaslik}>{marina.name}</Text>
        <Text style={yazi.soluk}>{konum}</Text>
        {mesafeKm !== undefined ? <Text style={styles.mesafe}>{mesafeKm.toFixed(1)} km uzakta</Text> : null}
        {marina.hasBoatyard ? <Text style={styles.etiket}>Çekek yeri var</Text> : null}
      </View>
      {marina.contactPhone ? (
        <Pressable
          onPress={() => Linking.openURL(`tel:${marina.contactPhone}`)}
          hitSlop={8}
          style={styles.ara}
          accessibilityLabel={`${marina.name} marinasını ara`}
        >
          <MaterialCommunityIcons name="phone-outline" size={22} color={renk.birincil} />
        </Pressable>
      ) : null}
    </View>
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
  simgeKutusu: {
    width: 48,
    height: 48,
    borderRadius: yaricap.md,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
  },
  metin: { flex: 1, gap: 2 },
  mesafe: { fontSize: 13, fontWeight: "700", color: renk.birincil },
  etiket: {
    alignSelf: "flex-start",
    marginTop: bosluk.xs,
    fontSize: 12,
    fontWeight: "700",
    color: renk.basari,
    backgroundColor: "#E7F5EE",
    paddingHorizontal: bosluk.sm + 2,
    paddingVertical: 3,
    borderRadius: yaricap.tam,
    overflow: "hidden",
  },
  ara: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
  },
});
