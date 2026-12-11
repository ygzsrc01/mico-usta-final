import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";
import { bosluk, renk, yaricap, yazi } from "@/theme";

type Props = {
  simge: ComponentProps<typeof MaterialCommunityIcons>["name"];
  baslik: string;
  aciklama: string;
};

export function BosDurum({ simge, baslik, aciklama }: Props) {
  return (
    <View style={styles.kok}>
      <View style={styles.simgeKutusu}>
        <MaterialCommunityIcons name={simge} size={28} color={renk.birincil} />
      </View>
      <Text style={yazi.altBaslik}>{baslik}</Text>
      <Text style={[yazi.soluk, styles.metin]}>{aciklama}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  kok: { alignItems: "center", gap: bosluk.sm, paddingVertical: bosluk.xxl * 2 },
  simgeKutusu: {
    width: 56,
    height: 56,
    borderRadius: yaricap.md,
    backgroundColor: renk.cipArkaplan,
    alignItems: "center",
    justifyContent: "center",
  },
  metin: { textAlign: "center", paddingHorizontal: bosluk.xl },
});
