import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { bosluk, renk, yaricap, yazi } from "@/theme";

type Props = {
  ad: string;
  hizmetSayisi: number;
  simge: ComponentProps<typeof MaterialCommunityIcons>["name"];
  basildi: () => void;
};

// Keşfet ızgarasındaki kategori kutusu.
export function KategoriKarti({ ad, hizmetSayisi, simge, basildi }: Props) {
  return (
    <Pressable onPress={basildi} style={({ pressed }) => [styles.kart, pressed && styles.basili]}>
      <View style={styles.simgeKutusu}>
        <MaterialCommunityIcons name={simge} size={22} color={renk.birincil} />
      </View>
      <Text style={styles.ad}>{ad}</Text>
      <Text style={yazi.soluk}>{hizmetSayisi} hizmet</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kart: {
    flex: 1,
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.xs,
    minHeight: 128,
  },
  basili: { opacity: 0.7 },
  simgeKutusu: {
    width: 40,
    height: 40,
    borderRadius: yaricap.sm,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: bosluk.sm,
  },
  ad: { fontSize: 15, fontWeight: "800", color: renk.metin },
});
