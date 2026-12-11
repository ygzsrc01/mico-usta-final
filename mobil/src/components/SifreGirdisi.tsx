import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, TextInputProps, View } from "react-native";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { renk } from "@/theme";

// Şifre alanı: yazılanı gizler, sağdaki göz simgesiyle gösterir/gizler.
export function SifreGirdisi(props: Omit<TextInputProps, "secureTextEntry"> & { etiket: string; koyu?: boolean }) {
  const [goster, setGoster] = useState(false);
  return (
    <View>
      <MetinGirdisi
        {...props}
        secureTextEntry={!goster}
        autoCapitalize="none"
        autoComplete="off"
        textContentType="oneTimeCode"
        style={{ paddingRight: 48 }}
      />
      <Pressable
        onPress={() => setGoster((g) => !g)}
        hitSlop={10}
        style={styles.goz}
        accessibilityRole="button"
        accessibilityLabel={goster ? "Şifreyi gizle" : "Şifreyi göster"}
      >
        <MaterialCommunityIcons name={goster ? "eye-off-outline" : "eye-outline"} size={22} color={props.koyu ? renk.koyuUzeriSoluk : renk.metinSoluk} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  goz: { position: "absolute", right: 14, bottom: 15 },
});
