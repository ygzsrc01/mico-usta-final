import { useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { raporGetir } from "@/lib/api/yonetici";
import { useVeri } from "@/lib/useVeri";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

const TON = {
  good: { renk: renk.basari, zemin: "#E7F5EE" },
  warn: { renk: "#9A5B00", zemin: "#FFF4D6" },
  bad: { renk: renk.hata, zemin: "#FBE7E7" },
  neutral: { renk: renk.metin, zemin: renk.arkaplan },
};

// Otomatik rapor: özet cümlesi, öne çıkan sayılar ve satır satır döküm (GET /api/admin/reports/{tur}).
export default function RaporEkrani() {
  const { tur } = useLocalSearchParams<{ tur: string }>();
  const rapor = useVeri(useCallback(() => raporGetir(tur), [tur]));
  const r = rapor.veri;
  return (
    <Ekran yenile={rapor.yenile}>
      <GeriBasligi baslik="Rapor" />
      <VeriDurumu yukleniyor={rapor.yukleniyor} hata={rapor.hata} yenile={rapor.yenile} />
      {r ? (
        <>
          <View style={styles.ust}>
            <Text style={styles.baslik}>{r.title}</Text>
            <Text style={styles.ozet}>{r.summary}</Text>
          </View>
          <View style={styles.izgara}>
            {r.highlights.map((h) => (
              <View key={h.label} style={styles.kutu}>
                <Text style={styles.deger}>{h.value}</Text>
                <Text style={yazi.soluk}>{h.label}</Text>
              </View>
            ))}
          </View>
          <View style={styles.liste}>
            {r.rows.map((s, i) => (
              <View key={`${s.title}-${i}`} style={styles.satir}>
                <View style={{ flex: 1 }}>
                  <Text style={yazi.govde}>{s.title}</Text>
                  <Text style={yazi.soluk}>{s.subtitle}</Text>
                </View>
                <Text style={[styles.etiket, { color: TON[s.tone].renk, backgroundColor: TON[s.tone].zemin }]}>{s.value}</Text>
              </View>
            ))}
          </View>
          <Text style={[yazi.soluk, { textAlign: "center" }]}>Rapor anlık verilerden otomatik hesaplanır.</Text>
        </>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  ust: { backgroundColor: renk.birincilKoyu, borderRadius: yaricap.lg, padding: bosluk.lg, gap: bosluk.sm },
  baslik: { color: "#fff", fontSize: 22, fontFamily: baslikYaziTipi },
  ozet: { color: renk.koyuUzeriSoluk, fontSize: 14, lineHeight: 20 },
  izgara: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.md },
  kutu: { flexBasis: "47%", flexGrow: 1, backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.md },
  deger: { fontSize: 20, fontWeight: "800", color: renk.metin },
  liste: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, paddingHorizontal: bosluk.lg },
  satir: { flexDirection: "row", alignItems: "center", gap: bosluk.md, paddingVertical: bosluk.md, borderBottomWidth: 1, borderBottomColor: renk.kenarlik },
  etiket: { fontSize: 12, fontWeight: "800", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, overflow: "hidden" },
});
