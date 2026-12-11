import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ZilDugmesi } from "@/components/ZilDugmesi";
import { renk, yazi } from "@/theme";

type Props = { baslik: string; altBaslik?: string; takvim?: () => void };

// Üst başlık: solda başlık/alt başlık, sağda (isteğe bağlı takvim ve) bildirim zili (okunmamış rozetiyle).
export function EkranBasligi({ baslik, altBaslik, takvim }: Props) {
  return (
    <View style={styles.satir}>
      <View>
        <Text style={yazi.baslik}>{baslik}</Text>
        {altBaslik ? <Text style={yazi.soluk}>{altBaslik}</Text> : null}
      </View>
      <View style={styles.sag}>
        {takvim ? (
          <Pressable onPress={takvim} hitSlop={12} accessibilityLabel="Takvim">
            <MaterialCommunityIcons name="calendar-month-outline" size={24} color={renk.metin} />
          </Pressable>
        ) : null}
        <ZilDugmesi />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sag: { flexDirection: "row", alignItems: "center", gap: 16 },
});
