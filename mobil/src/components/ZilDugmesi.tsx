import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useOturum } from "@/context/OturumContext";
import { okunmamisSayisi } from "@/lib/api/hesap";
import { useAralikliYenile, useVeri } from "@/lib/useVeri";
import { renk } from "@/theme";

// Bildirim zili: okunmamış sayısını rozet olarak gösterir, basınca bildirim kutusunu açar.
// Önizleme modunda (canlıya bağlı değil) sayı istenmez.
export function ZilDugmesi({ simgeRengi = renk.vurgu }: { simgeRengi?: string }) {
  const router = useRouter();
  const { kullanici } = useOturum();
  const gercekOturum = !!kullanici && kullanici.id !== "onizleme";

  const getir = useCallback(() => (gercekOturum ? okunmamisSayisi() : Promise.resolve(0)), [gercekOturum]);
  const sayi = useVeri(getir);

  // Ekrana her dönüldüğünde (bildirim kutusundan çıkınca da) sayı tazelenir.
  const { yenile } = sayi;
  useFocusEffect(
    useCallback(() => {
      yenile();
    }, [yenile]),
  );

  // Ekran açık dururken yeni bildirimler de rozete yansısın.
  useAralikliYenile(sayi.sessizYenile, 30_000, gercekOturum);

  const adet = sayi.veri ?? 0;
  return (
    <Pressable onPress={() => router.push("/bildirimler")} hitSlop={12} style={styles.kap}>
      <MaterialCommunityIcons name="bell" size={24} color={simgeRengi} />
      {adet > 0 ? (
        <View style={styles.rozet}>
          <Text style={styles.rozetYazi}>{adet > 99 ? "99+" : adet}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kap: { padding: 2 },
  rozet: {
    position: "absolute",
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: renk.hata,
    alignItems: "center",
    justifyContent: "center",
  },
  rozetYazi: { color: "#fff", fontSize: 11, fontWeight: "800" },
});
