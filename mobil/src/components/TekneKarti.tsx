import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Tekne } from "@/lib/api/tipler";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Teknelerim listesindeki tekne kartı: ad, marka/model, boy, marina ve bağlama yeri.
export function TekneKarti({ tekne, basildi }: { tekne: Tekne; basildi: () => void }) {
  const marka = [tekne.manufacturer, tekne.model].filter(Boolean).join(" ");
  const yer = [tekne.homeMarinaName, tekne.berthNumber].filter(Boolean).join(" · ");
  return (
    <Pressable onPress={basildi} style={({ pressed }) => [styles.kart, pressed && { opacity: 0.7 }]}>
      {tekne.thumbnailUrl ?? tekne.photoUrl ? (
        <Image source={{ uri: (tekne.thumbnailUrl ?? tekne.photoUrl) as string }} style={styles.simgeKutusu} contentFit="cover" />
      ) : (
        <View style={styles.simgeKutusu}>
          <MaterialCommunityIcons name="sail-boat" size={28} color={renk.birincil} />
        </View>
      )}
      <View style={styles.metin}>
        <View style={styles.baslikSatiri}>
          <Text style={yazi.altBaslik}>{tekne.name}</Text>
          {tekne.isPrimary ? <Text style={styles.birincil}>Birincil</Text> : null}
        </View>
        {marka ? <Text style={yazi.govde}>{marka}</Text> : null}
        <Text style={yazi.soluk}>
          {[tekne.lengthInMeters ? `${tekne.lengthInMeters} m` : null, tekne.productionYear ? String(tekne.productionYear) : null]
            .filter(Boolean)
            .join(" · ") || "Ayrıntı girilmemiş"}
        </Text>
        {yer ? <Text style={yazi.soluk}>{yer}</Text> : null}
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
  simgeKutusu: {
    width: 56,
    height: 56,
    borderRadius: yaricap.md,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
  },
  metin: { flex: 1, gap: 2 },
  baslikSatiri: { flexDirection: "row", alignItems: "center", gap: bosluk.sm },
  birincil: {
    fontSize: 11,
    fontWeight: "700",
    color: renk.birincil,
    backgroundColor: renk.cipArkaplan,
    paddingHorizontal: bosluk.sm,
    paddingVertical: 2,
    borderRadius: yaricap.tam,
    overflow: "hidden",
  },
});
