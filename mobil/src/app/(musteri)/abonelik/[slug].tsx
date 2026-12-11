import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { paketDetayiGetir } from "@/lib/api/katalog";
import { faturaDonemiYaz, paraYaz } from "@/lib/metin";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Paket detayı: özellikler, kategori bazlı yıllık haklar (GET /api/subscription-plans/{slug}).
export default function PaketDetayi() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const getir = useCallback(() => paketDetayiGetir(slug), [slug]);
  const paket = useVeri(getir);
  const p = paket.veri;

  return (
    <Ekran>
      <GeriBasligi baslik={p?.name ?? "Paket"} />
      <VeriDurumu yukleniyor={paket.yukleniyor} hata={paket.hata} yenile={paket.yenile} />

      {p ? (
        <>
          <View style={styles.ust}>
            <Text style={yazi.baslik}>{p.name}</Text>
            <Text style={yazi.soluk}>{p.summary}</Text>
            <Text style={styles.donem}>{p.monthlyPrice !== null ? `${paraYaz(p.monthlyPrice)} / ay` : `${faturaDonemiYaz(p.billingCycle)} abonelik`}</Text>
            {p.priceNote ? <Text style={yazi.soluk}>{p.priceNote}</Text> : null}
          </View>

          <View style={styles.kutu}>
            <Text style={yazi.altBaslik}>Pakete dahil</Text>
            {p.features.map((o) => (
              <View key={o} style={styles.satir}>
                <MaterialCommunityIcons name="check-circle-outline" size={20} color={renk.basari} />
                <Text style={[yazi.govde, styles.metin]}>{o}</Text>
              </View>
            ))}
          </View>

          {p.allowances.length > 0 ? (
            <View style={styles.kutu}>
              <Text style={yazi.altBaslik}>Paket hakları</Text>
              {p.allowances.map((a) => (
                <View key={a.id} style={styles.satir}>
                  <MaterialCommunityIcons name="ticket-confirmation-outline" size={20} color={renk.birincil} />
                  <Text style={[yazi.govde, styles.metin]}>
                    {a.name}: {a.isUnlimited ? a.unitLabel : `${a.quantity} ${a.unitLabel}`}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {p.hasDedicatedTechnician ? (
            <View style={styles.satir}>
              <MaterialCommunityIcons name="account-star-outline" size={20} color={renk.birincil} />
              <Text style={[yazi.govde, styles.metin]}>Tekneye özel sorumlu usta</Text>
            </View>
          ) : null}

          <Pressable style={styles.dugme} onPress={() => router.push({ pathname: "/(musteri)/abonelik", params: {} })}>
            <Text style={styles.dugmeYazi}>Teknem için bu pakete geç</Text>
          </Pressable>
        </>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  ust: { gap: bosluk.xs },
  donem: { fontSize: 13, fontWeight: "700", color: renk.birincil, marginTop: bosluk.xs },
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  satir: { flexDirection: "row", gap: bosluk.sm, alignItems: "center" },
  metin: { flex: 1 },
  dugme: { backgroundColor: renk.birincil, borderRadius: yaricap.md, paddingVertical: bosluk.lg, alignItems: "center" },
  pasif: { backgroundColor: renk.metinSoluk },
  dugmeYazi: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
