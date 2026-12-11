import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Hizmet } from "@/lib/api/tipler";
import { paraYaz } from "@/lib/metin";
import { bosluk, renk, yaricap, yazi } from "@/theme";

type Props = {
  hizmet: Hizmet;
  kesifBedeli: number | null;
  simge: ComponentProps<typeof MaterialCommunityIcons>["name"];
  basildi: () => void;
};

export function HizmetKarti({ hizmet, kesifBedeli, simge, basildi }: Props) {
  return (
    <Pressable onPress={basildi} style={({ pressed }) => [styles.kart, pressed && { opacity: 0.7 }]}>
      <View style={styles.ust}>
        <View style={styles.simgeKutusu}>
          <MaterialCommunityIcons name={simge} size={26} color={renk.birincil} />
        </View>
        <View style={styles.baslikAlani}>
          <Text style={yazi.altBaslik}>{hizmet.name}</Text>
          <View style={styles.etiketler}>
            {hizmet.tags.slice(0, 3).map((e) => (
              <Text key={e} style={styles.etiket}>
                {e}
              </Text>
            ))}
          </View>
        </View>
      </View>
      {hizmet.requiresInspection !== false ? (
        <Text style={styles.kesif}>⚠ Keşif ziyareti gerektirir</Text>
      ) : (
        <Text style={[styles.kesif, { color: renk.basari }]}>✓ Keşif gerekmez, doğrudan planlanır</Text>
      )}
      <View style={styles.alt}>
        <Text style={yazi.soluk}>{hizmet.estimatedDurationLabel}</Text>
        {kesifBedeli !== null ? (
          // Keşif bedeli sıfırsa (kartla ödeme kapalıyken) "₺0 keşif bedeli" yazılmaz; web de böyle yapar.
          <View style={styles.fiyat}>
            <Text style={styles.tutar}>{kesifBedeli === 0 ? "Ücretsiz" : paraYaz(kesifBedeli)}</Text>
            <Text style={yazi.soluk}>{kesifBedeli === 0 ? "keşif" : "keşif bedeli"}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kesif: { fontSize: 12, fontWeight: "700", color: "#B25E09" },
  kart: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  ust: { flexDirection: "row", gap: bosluk.md },
  simgeKutusu: {
    width: 52,
    height: 52,
    borderRadius: yaricap.md,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
  },
  baslikAlani: { flex: 1, gap: bosluk.sm },
  etiketler: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.xs + 2 },
  etiket: {
    fontSize: 12,
    color: renk.metinSoluk,
    backgroundColor: renk.arkaplan,
    paddingHorizontal: bosluk.sm + 2,
    paddingVertical: 3,
    borderRadius: yaricap.tam,
    overflow: "hidden",
  },
  alt: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderTopWidth: 1,
    borderTopColor: renk.kenarlik,
    paddingTop: bosluk.md,
  },
  fiyat: { alignItems: "flex-end" },
  tutar: { fontSize: 18, fontWeight: "800", color: renk.metin },
});
