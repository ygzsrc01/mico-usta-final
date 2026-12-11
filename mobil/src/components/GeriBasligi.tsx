import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { bosluk, renk, yazi } from "@/theme";

// Ayrıntı ekranlarının üst çubuğu: geri oku + başlık.
export function GeriBasligi({ baslik, koyu }: { baslik: string; koyu?: boolean }) {
  const router = useRouter();
  return (
    <View style={styles.satir}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.geri}>
        <MaterialCommunityIcons name="chevron-left" size={28} color={koyu ? "#FFFFFF" : renk.metin} />
      </Pressable>
      <Text style={[yazi.altBaslik, styles.baslik, koyu && { color: "#FFFFFF" }]} numberOfLines={1}>
        {baslik}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: "row", alignItems: "center", gap: bosluk.sm },
  geri: { marginLeft: -bosluk.sm },
  baslik: { flex: 1 },
});
