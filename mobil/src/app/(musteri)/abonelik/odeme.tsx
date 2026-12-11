import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { paketeGec } from "@/lib/api/abonelik";
import { paketDetayiGetir } from "@/lib/api/katalog";
import { tekneGetir } from "@/lib/api/tekneler";
import type { TekneAboneligi } from "@/lib/api/tipler";
import { paraYaz } from "@/lib/metin";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Pakete geçiş: ilk ayın üyelik bedeli DEMO kartla ödenir. Gerçek para çekilmez; backend yalnız test kartlarını
// kabul eder ve kart numarasının tamamını ya da CVC'yi saklamaz.
const TEST_KARTLARI = [
  { numara: "4242 4242 4242 4242", aciklama: "Başarılı ödeme" },
  { numara: "4000 0000 0000 0002", aciklama: "Kart reddedilir" },
];
const kartBicimle = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
const sktBicimle = (v: string) => {
  const r = v.replace(/\D/g, "").slice(0, 4);
  return r.length > 2 ? `${r.slice(0, 2)}/${r.slice(2)}` : r;
};

export default function AbonelikOdeme() {
  const { slug, tekneId } = useLocalSearchParams<{ slug: string; tekneId: string }>();
  const router = useRouter();
  const paket = useVeri(useCallback(() => paketDetayiGetir(slug), [slug]));
  const tekne = useVeri(useCallback(() => tekneGetir(tekneId), [tekneId]));
  const [ad, setAd] = useState("");
  const [numara, setNumara] = useState("");
  const [skt, setSkt] = useState("");
  const [cvc, setCvc] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [sonuc, setSonuc] = useState<TekneAboneligi | null>(null);
  const p = paket.veri;
  const formGecerli = ad.trim().length >= 3 && numara.replace(/\s/g, "").length >= 13 && skt.length === 5 && cvc.length >= 3;

  const ode = async () => {
    setHata(null);
    setYukleniyor(true);
    try {
      setSonuc(await paketeGec(tekneId, { planSlug: slug, cardHolder: ad.trim(), cardNumber: numara, expiry: skt, cvc }));
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Ödeme yapılamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Ekran>
      <GeriBasligi baslik="Pakete geç" />
      <View style={styles.demo}>
        <MaterialCommunityIcons name="flask-outline" size={20} color={renk.vurgu} />
        <Text style={styles.demoYazi}>DEMO ÖDEME · Gerçek para çekilmez. Lütfen gerçek kart bilgisi girmeyin; yalnız aşağıdaki test kartları kabul edilir.</Text>
      </View>
      <VeriDurumu yukleniyor={paket.yukleniyor} hata={paket.hata ?? tekne.hata} yenile={paket.yenile} />

      {p ? (
        <View style={styles.kutu}>
          <Text style={yazi.soluk}>{tekne.veri?.name ?? "Tekne"}</Text>
          <Text style={yazi.baslik}>{p.name}</Text>
          <Text style={styles.tutar}>
            {paraYaz(p.monthlyPrice ?? 0)}
            <Text style={yazi.soluk}> / ay</Text>
          </Text>
          <Text style={yazi.soluk}>İlk ayın üyelik bedeli şimdi alınır; sonraki aylar otomatik yenilenir (demo). Tutar teknenin karnesine gider olarak işlenir.</Text>
        </View>
      ) : null}

      {sonuc ? (
        <View style={[styles.kutu, { alignItems: "center" }]}>
          <MaterialCommunityIcons name="check-circle" size={48} color={renk.basari} />
          <Text style={styles.baslik}>Paketiniz aktif</Text>
          <Text style={yazi.govde}>
            {sonuc.plan.name} · {paraYaz(sonuc.monthlyPrice)} / ay (demo)
          </Text>
          <Text style={[yazi.soluk, { textAlign: "center" }]}>Paket haklarınızı hizmet talebi oluştururken "Paket hakkımdan kullan" ile kullanabilirsiniz.</Text>
          <View style={{ alignSelf: "stretch" }}>
            <Dugme yazi="Paket haklarımı gör" basildi={() => router.back()} />
          </View>
        </View>
      ) : p ? (
        <>
          <View style={styles.kutu}>
            <MetinGirdisi etiket="Kart üzerindeki ad" value={ad} onChangeText={setAd} placeholder="Ad Soyad" autoCapitalize="characters" />
            <MetinGirdisi etiket="Kart numarası" value={numara} onChangeText={(v) => setNumara(kartBicimle(v))} placeholder="0000 0000 0000 0000" keyboardType="number-pad" autoComplete="off" />
            <View style={{ flexDirection: "row", gap: bosluk.md }}>
              <View style={{ flex: 1 }}>
                <MetinGirdisi etiket="Son kullanma" value={skt} onChangeText={(v) => setSkt(sktBicimle(v))} placeholder="AA/YY" keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <MetinGirdisi etiket="CVC" value={cvc} onChangeText={(v) => setCvc(v.replace(/\D/g, "").slice(0, 4))} placeholder="123" keyboardType="number-pad" secureTextEntry />
              </View>
            </View>
            {hata ? <Text style={styles.hata}>{hata}</Text> : null}
            <Dugme yazi={`${paraYaz(p.monthlyPrice ?? 0)} öde ve pakete geç`} basildi={ode} yukleniyor={yukleniyor} pasif={!formGecerli} />
          </View>
          <View style={styles.kutu}>
            <Text style={styles.bolum}>TEST KARTLARI</Text>
            {TEST_KARTLARI.map((k) => (
              <Pressable
                key={k.numara}
                style={styles.testKarti}
                onPress={() => {
                  setNumara(k.numara);
                  if (!skt) setSkt("12/30");
                  if (!cvc) setCvc("123");
                  if (!ad) setAd("TEST KULLANICI");
                  setHata(null);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.testNumara}>{k.numara}</Text>
                <Text style={yazi.soluk}>{k.aciklama}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  demo: { flexDirection: "row", gap: bosluk.sm, alignItems: "flex-start", backgroundColor: renk.mercanAcik, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.vurgu, padding: bosluk.md },
  demoYazi: { flex: 1, color: "#9A3412", fontWeight: "700", fontSize: 13, lineHeight: 19 },
  kutu: { backgroundColor: renk.kart, borderRadius: yaricap.lg, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.md },
  tutar: { fontSize: 28, fontWeight: "800", color: renk.metin },
  baslik: { fontSize: 17, fontWeight: "800", color: renk.metin },
  bolum: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk },
  hata: { color: renk.hata, fontWeight: "600" },
  testKarti: { borderWidth: 1, borderColor: renk.kenarlik, borderRadius: yaricap.md, padding: bosluk.md, gap: 2, backgroundColor: renk.arkaplan },
  testNumara: { fontSize: 16, fontWeight: "700", color: renk.metin, letterSpacing: 1 },
});
