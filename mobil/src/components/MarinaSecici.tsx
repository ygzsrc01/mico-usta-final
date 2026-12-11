import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { marinalariGetir } from "@/lib/api/marinalar";
import { useVeri } from "@/lib/useVeri";
import { VeriDurumu } from "./VeriDurumu";
import { bosluk, renk, yaricap, yazi } from "@/theme";

type Props = {
  etiket: string;
  deger: string | null; // seçili marinanın kimliği
  degisti: (id: string | null) => void;
  zorunlu?: boolean; // false ise "Seçimi kaldır" gösterilir
};

// Marina seçimi: alan, basınca marina listesini tam ekran pencerede açar (GET /api/marinas).
export function MarinaSecici({ etiket, deger, degisti, zorunlu }: Props) {
  const [acik, setAcik] = useState(false);
  const marinalar = useVeri(marinalariGetir);
  const secili = marinalar.veri?.find((m) => m.id === deger);

  return (
    <View style={styles.kap}>
      <Text style={styles.etiket}>{etiket}</Text>
      <Pressable style={styles.alan} onPress={() => setAcik(true)}>
        <Text style={[yazi.govde, !secili && { color: renk.metinSoluk }]} numberOfLines={1}>
          {secili ? secili.name : "Marina seçin"}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={22} color={renk.metinSoluk} />
      </Pressable>

      <Modal visible={acik} animationType="slide" onRequestClose={() => setAcik(false)}>
        <SafeAreaView style={styles.pencere}>
          <View style={styles.pencereUst}>
            <Text style={yazi.altBaslik}>Marina seçin</Text>
            <Pressable onPress={() => setAcik(false)} hitSlop={12}>
              <Text style={styles.kapat}>Kapat</Text>
            </Pressable>
          </View>
          <VeriDurumu yukleniyor={marinalar.yukleniyor} hata={marinalar.hata} yenile={marinalar.yenile} />
          <FlatList
            data={marinalar.veri ?? []}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.liste}
            ListHeaderComponent={
              !zorunlu && deger ? (
                <Pressable
                  style={styles.satir}
                  onPress={() => {
                    degisti(null);
                    setAcik(false);
                  }}
                >
                  <Text style={{ color: renk.hata, fontWeight: "700" }}>Seçimi kaldır</Text>
                </Pressable>
              ) : undefined
            }
            renderItem={({ item }) => (
              <Pressable
                style={[styles.satir, item.id === deger && styles.seciliSatir]}
                onPress={() => {
                  degisti(item.id);
                  setAcik(false);
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.ad}>{item.name}</Text>
                  <Text style={yazi.soluk}>{[item.district, item.city].filter(Boolean).join(", ")}</Text>
                </View>
                {item.id === deger ? <MaterialCommunityIcons name="check" size={22} color={renk.birincil} /> : null}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { gap: bosluk.xs + 2 },
  etiket: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk, textTransform: "uppercase" },
  alan: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: renk.kart,
    borderColor: renk.kenarlik,
    borderWidth: 1,
    borderRadius: yaricap.md,
    paddingHorizontal: bosluk.lg,
    height: 52,
  },
  pencere: { flex: 1, backgroundColor: renk.arkaplan },
  pencereUst: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: bosluk.lg },
  kapat: { color: renk.birincil, fontWeight: "700", fontSize: 16 },
  liste: { padding: bosluk.lg, gap: bosluk.sm },
  satir: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
  },
  seciliSatir: { borderColor: renk.birincil, borderWidth: 2 },
  ad: { fontSize: 16, fontWeight: "700", color: renk.metin },
});
