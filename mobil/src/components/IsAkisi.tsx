import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import type { TalepDurumu } from "@/lib/api/tipler";
import { bosluk, renk, yaricap, yazi } from "@/theme";

const ADIMLAR: { ad: string; durumlar: TalepDurumu[] }[] = [
  { ad: "Talep", durumlar: ["PendingPayment", "Requested"] },
  { ad: "Keşif / teklif", durumlar: ["Quoted"] },
  { ad: "Onaylandı", durumlar: ["Approved"] },
  { ad: "Devam ediyor", durumlar: ["Started"] },
  { ad: "Tamamlandı", durumlar: ["Completed"] },
];

// 5 adımlı iş akışı çizelgesi: geçilen adımlar tikli, bulunulan adım vurgulu. İptal edilen işlerde gösterilmez.
export function IsAkisi({ durum }: { durum: TalepDurumu }) {
  if (durum === "Cancelled") return null;
  const sira = ADIMLAR.findIndex((a) => a.durumlar.includes(durum));
  return (
    <View style={styles.kutu}>
      <View style={styles.baslikSatir}>
        <Text style={yazi.altBaslik}>İş akışı</Text>
        <Text style={yazi.soluk}>Anlık güncellenir</Text>
      </View>
      <View style={styles.satir}>
        {ADIMLAR.map((a, i) => {
          const gecti = i < sira || durum === "Completed";
          const simdi = i === sira && durum !== "Completed";
          return (
            <View key={a.ad} style={styles.adim}>
              {i > 0 ? <View style={[styles.cizgi, (gecti || simdi) && { backgroundColor: renk.birincil }]} /> : null}
              <View style={[styles.daire, gecti && styles.gecti, simdi && styles.simdi]}>
                {gecti ? <MaterialCommunityIcons name="check" size={15} color="#fff" /> : <Text style={[styles.no, simdi && { color: "#fff" }]}>{i + 1}</Text>}
              </View>
              <Text style={[styles.ad, (gecti || simdi) && { color: renk.metin, fontWeight: "700" }]} numberOfLines={2}>
                {a.ad}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.md },
  baslikSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  satir: { flexDirection: "row" },
  adim: { flex: 1, alignItems: "center", gap: 6 },
  cizgi: { position: "absolute", top: 14, right: "50%", width: "100%", height: 2, backgroundColor: renk.kenarlik, zIndex: -1 },
  daire: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: renk.kenarlik, backgroundColor: renk.kart, alignItems: "center", justifyContent: "center" },
  gecti: { backgroundColor: renk.birincilKoyu, borderColor: renk.birincilKoyu },
  simdi: { backgroundColor: renk.mercan, borderColor: renk.mercan },
  no: { fontSize: 12, fontWeight: "700", color: renk.metinSoluk },
  ad: { fontSize: 11, color: renk.metinSoluk, textAlign: "center" },
});
