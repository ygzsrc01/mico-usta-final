import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StyleSheet, TextInput, View } from "react-native";
import { bosluk, renk, yaricap } from "@/theme";

type Props = { deger: string; degisti: (v: string) => void; ipucu: string };

export function AramaKutusu({ deger, degisti, ipucu }: Props) {
  return (
    <View style={styles.kutu}>
      <MaterialCommunityIcons name="magnify" size={22} color={renk.metinSoluk} />
      <TextInput
        value={deger}
        onChangeText={degisti}
        placeholder={ipucu}
        placeholderTextColor={renk.metinSoluk}
        style={styles.girdi}
        autoCorrect={false}
        returnKeyType="search"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: {
    flexDirection: "row",
    alignItems: "center",
    gap: bosluk.sm,
    backgroundColor: renk.kart,
    borderColor: renk.kenarlik,
    borderWidth: 1,
    borderRadius: yaricap.md,
    paddingHorizontal: bosluk.md,
    height: 48,
  },
  girdi: { flex: 1, fontSize: 15, color: renk.metin },
});
