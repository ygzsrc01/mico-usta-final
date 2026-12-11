import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { bosluk, renk, yaricap } from "@/theme";

type Props = TextInputProps & { etiket: string; koyu?: boolean };

// Etiketli metin girişi (telefon, kod, ad soyad...).
export function MetinGirdisi({ etiket, koyu, style, ...diger }: Props) {
  return (
    <View style={styles.kap}>
      <Text style={[styles.etiket, koyu && { color: renk.koyuUzeriSoluk }]}>{etiket}</Text>
      <TextInput
        placeholderTextColor={koyu ? "#8E9CA2" : renk.metinSoluk}
        autoCorrect={false}
        style={[styles.girdi, koyu && styles.koyuGirdi, style]}
        {...diger}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { gap: bosluk.xs + 2 },
  etiket: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk, textTransform: "uppercase" },
  girdi: {
    backgroundColor: renk.kart,
    borderColor: renk.kenarlik,
    borderWidth: 1,
    borderRadius: yaricap.md,
    paddingHorizontal: bosluk.lg,
    height: 52,
    fontSize: 17,
    color: renk.metin,
  },
  koyuGirdi: { backgroundColor: renk.koyuKart, borderColor: renk.koyuKenarlik, color: "#FFFFFF" },
});
