import { Redirect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BosDurum } from "@/components/BosDurum";
import { OturumBekleniyor } from "@/components/OturumBekleniyor";
import { GeriBasligi } from "@/components/GeriBasligi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { useOturum } from "@/context/OturumContext";
import { bildirimiOkunduYap, bildirimleriGetir, tumBildirimleriOkunduYap } from "@/lib/api/hesap";
import type { Bildirim } from "@/lib/api/tipler";
import { zamanYaz } from "@/lib/metin";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Bildirim kutusu (GET /api/notifications). Üç rolün de zil düğmesinden açılır.
export default function Bildirimler() {
  const { hazir, kullanici } = useOturum();
  const router = useRouter();
  const onizleme = kullanici?.id === "onizleme";

  const getir = useCallback(
    () => (onizleme ? Promise.reject(new Error("Önizleme modunda bildirimler yüklenmez, gerçek girişle deneyin.")) : bildirimleriGetir()),
    [onizleme],
  );
  const sunucu = useVeri(getir);
  const [liste, setListe] = useState<Bildirim[]>([]);

  useEffect(() => {
    if (sunucu.veri) setListe(sunucu.veri);
  }, [sunucu.veri]);

  if (!hazir) return <OturumBekleniyor />;
  if (!kullanici) return <Redirect href="/" />;

  const okunmamis = liste.filter((b) => !b.readAt).length;

  // İyimser güncelleme: ekran hemen değişir, sunucu çağrısı arkada yapılır.
  // Talebe bağlı bildirim (teklif, atama, randevu...) ilgili işin detayını açar.
  const isiAc = (b: Bildirim) => {
    if (!b.serviceRequestId || b.type === "General") return;
    if (kullanici?.role === "Customer") router.push({ pathname: "/(musteri)/is/[id]", params: { id: b.serviceRequestId } });
    else if (kullanici?.role === "Technician") router.push({ pathname: "/(usta)/is/[id]", params: { id: b.serviceRequestId } });
    else if (kullanici?.role === "Admin") router.push({ pathname: "/(yonetici)/is/[id]", params: { id: b.serviceRequestId } });
  };

  const oku = (b: Bildirim) => {
    isiAc(b);
    if (b.readAt) return;
    setListe((l) => l.map((x) => (x.id === b.id ? { ...x, readAt: new Date().toISOString() } : x)));
    bildirimiOkunduYap(b.id).catch(() => {
      setListe((l) => l.map((x) => (x.id === b.id ? { ...x, readAt: null } : x)));
    });
  };

  const hepsiniOku = () => {
    const onceki = liste;
    const simdi = new Date().toISOString();
    setListe((l) => l.map((x) => ({ ...x, readAt: x.readAt ?? simdi })));
    tumBildirimleriOkunduYap().catch(() => setListe(onceki));
  };

  return (
    <SafeAreaView style={styles.kok} edges={["top"]}>
      <FlatList
        data={liste}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.liste}
        refreshing={sunucu.yukleniyor && liste.length > 0}
        onRefresh={sunucu.yenile}
        ListHeaderComponent={
          <View style={styles.ust}>
            <GeriBasligi baslik="Bildirimler" />
            {okunmamis > 0 ? (
              <Pressable onPress={hepsiniOku}>
                <Text style={styles.hepsi}>Tümünü okundu işaretle ({okunmamis})</Text>
              </Pressable>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => oku(item)} style={[styles.kart, !item.readAt && styles.okunmamis]}>
            {!item.readAt ? <View style={styles.nokta} /> : null}
            <View style={styles.metin}>
              <Text style={styles.baslik}>{item.title}</Text>
              <Text style={yazi.govde}>{item.body}</Text>
              <Text style={yazi.soluk}>{zamanYaz(item.createdAt)}</Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          sunucu.veri ? (
            <BosDurum simge="bell-outline" baslik="Bildirim yok" aciklama="Yeni bir gelişme olduğunda burada görünecek." />
          ) : (
            <VeriDurumu yukleniyor={sunucu.yukleniyor} hata={sunucu.hata} yenile={sunucu.yenile} />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, backgroundColor: renk.arkaplan },
  liste: { padding: bosluk.lg, paddingBottom: bosluk.xxl, gap: bosluk.md },
  ust: { gap: bosluk.sm, marginBottom: bosluk.sm },
  hepsi: { color: renk.birincil, fontWeight: "700", fontSize: 14 },
  kart: {
    flexDirection: "row",
    gap: bosluk.md,
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
  },
  okunmamis: { borderColor: renk.birincil, backgroundColor: renk.birincilAcik },
  nokta: { width: 10, height: 10, borderRadius: 5, backgroundColor: renk.vurgu, marginTop: 6 },
  metin: { flex: 1, gap: 4 },
  baslik: { fontSize: 15, fontWeight: "800", color: renk.metin },
});
