import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { isiPuanla } from "@/lib/api/ozet";
import type { TalepDetayi } from "@/lib/api/tipler";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { Dugme } from "./Dugme";
import { MetinGirdisi } from "./MetinGirdisi";

// Tamamlanan işte müşterinin ustayı 1-5 yıldızla değerlendirmesi (bir kez). Verilmişse puan gösterilir.
export function Degerlendirme({ talep, yenile }: { talep: TalepDetayi; yenile: () => void }) {
  const [puan, setPuan] = useState(0);
  const [yorum, setYorum] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  if (talep.status !== "Completed" || !talep.assignedTechnicianName) return null;

  if (talep.rating) {
    return (
      <View style={styles.kutu}>
        <Text style={yazi.altBaslik}>Değerlendirmeniz</Text>
        <Text style={styles.yildizlar}>{"★".repeat(talep.rating.rating)}{"☆".repeat(5 - talep.rating.rating)}</Text>
        {talep.rating.comment ? <Text style={yazi.govde}>"{talep.rating.comment}"</Text> : null}
      </View>
    );
  }

  const gonder = async () => {
    setYukleniyor(true);
    setHata(null);
    try {
      await isiPuanla(talep.id, puan, yorum.trim() || null);
      yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Gönderilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <View style={styles.kutu}>
      <Text style={yazi.altBaslik}>{talep.assignedTechnicianName} ustayı değerlendirin</Text>
      <View style={styles.satir}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setPuan(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n} yıldız`}>
            <MaterialCommunityIcons name={n <= puan ? "star" : "star-outline"} size={36} color={n <= puan ? "#E0A100" : renk.metinSoluk} />
          </Pressable>
        ))}
      </View>
      <MetinGirdisi etiket="Yorum (isteğe bağlı)" value={yorum} onChangeText={setYorum} placeholder="Zamanında geldi, işini temiz yaptı." maxLength={1000} />
      {hata ? <Text style={{ color: renk.hata, fontWeight: "600" }}>{hata}</Text> : null}
      <Dugme yazi="Gönder" basildi={gonder} yukleniyor={yukleniyor} pasif={puan === 0} />
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.md },
  satir: { flexDirection: "row", gap: bosluk.sm, justifyContent: "center" },
  yildizlar: { fontSize: 28, color: "#E0A100", letterSpacing: 2 },
});
