import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { BosDurum } from "@/components/BosDurum";
import { Ekran } from "@/components/Ekran";
import { EkranBasligi } from "@/components/EkranBasligi";
import { tekneTipiAdi } from "@/components/TekneFormu";
import { VeriDurumu } from "@/components/VeriDurumu";
import { ustaTekneleri } from "@/lib/api/ozet";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

// Ustanın atandığı tekneler: tekne bilgisi, sahibi, marina, motor saati ve servis kaydı sayısı.
export default function UstaTekneleri() {
  const liste = useVeri(ustaTekneleri);
  useOdaktaYenile(liste.sessizYenile);
  return (
    <Ekran yenile={liste.yenile}>
      <EkranBasligi baslik="Atanmış tekneler" altBaslik="Servis geçmişi ve temel tekne bilgileri" />
      <VeriDurumu yukleniyor={liste.yukleniyor && !liste.veri} hata={liste.hata} yenile={liste.yenile} />
      {liste.veri && liste.veri.length === 0 ? <BosDurum simge="sail-boat" baslik="Henüz tekne yok" aciklama="Size iş atandıkça tekneler burada listelenir." /> : null}
      {(liste.veri ?? []).map((b) => (
        <View key={b.id} style={styles.kart}>
          <View style={styles.simge}>
            <MaterialCommunityIcons name="sail-boat" size={30} color={renk.birincilParlak} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: bosluk.sm }}>
              <Text style={styles.ad}>{b.name}</Text>
              {b.hasOpenJob ? <Text style={styles.rozet}>Açık iş</Text> : null}
            </View>
            <Text style={yazi.soluk}>{[b.model, tekneTipiAdi(b.boatType), b.year].filter(Boolean).join(" · ") || "—"}</Text>
            <Text style={yazi.soluk}>
              <MaterialCommunityIcons name="map-marker-outline" size={13} /> {b.marinaName ?? "Marina girilmedi"}
            </Text>
            <Text style={yazi.soluk}>
              {b.ownerName ?? "Tekne sahibi"} · {b.serviceRecordCount} servis kaydı
              {b.engineHours !== null ? ` · ${b.engineHours} sa` : ""}
            </Text>
          </View>
        </View>
      ))}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  kart: { flexDirection: "row", gap: bosluk.md, backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.md },
  simge: { width: 64, height: 64, borderRadius: yaricap.sm, backgroundColor: renk.birincilKoyu, alignItems: "center", justifyContent: "center" },
  ad: { fontSize: 18, fontFamily: baslikYaziTipi, color: renk.metin },
  rozet: { fontSize: 11, fontWeight: "700", color: renk.mercan, backgroundColor: renk.mercanAcik, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
});
