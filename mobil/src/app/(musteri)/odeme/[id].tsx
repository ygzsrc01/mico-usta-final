import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { demoDogrula, demoOde, TEST_KARTLARI } from "@/lib/api/odeme";
import { talepGetir } from "@/lib/api/talepler";
import type { DemoOdemeSonucu } from "@/lib/api/tipler";
import { paraYaz } from "@/lib/metin";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// DEMO kart ödemesi: teklif onayı bu ekrandan ödenerek yapılır. Gerçek para çekilmez; backend yalnız test kartlarını
// kabul eder ve kart numarasının tamamını ya da CVC'yi saklamaz. Bu ekran da kart bilgisini hiçbir yere yazmaz.

// "4242424242424242" → "4242 4242 4242 4242"
const kartBicimle = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");

// "1230" → "12/30"
const sktBicimle = (v: string) => {
  const r = v.replace(/\D/g, "").slice(0, 4);
  return r.length > 2 ? `${r.slice(0, 2)}/${r.slice(2)}` : r;
};

export default function OdemeEkrani() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const getir = useCallback(() => talepGetir(id), [id]);
  const is = useVeri(getir);
  const t = is.veri;

  const [ad, setAd] = useState("");
  const [numara, setNumara] = useState("");
  const [skt, setSkt] = useState("");
  const [cvc, setCvc] = useState("");
  const [kod, setKod] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [sonuc, setSonuc] = useState<DemoOdemeSonucu | null>(null);

  const ode = async () => {
    setHata(null);
    setYukleniyor(true);
    try {
      const s = await demoOde(id, { cardHolder: ad.trim(), cardNumber: numara, expiry: skt, cvc });
      setSonuc(s);
      if (s.payment.status === "Failed") setHata(s.payment.failureReason ?? "Ödeme yapılamadı.");
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Ödeme yapılamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  const dogrula = async () => {
    if (!sonuc) return;
    setHata(null);
    setYukleniyor(true);
    try {
      const s = await demoDogrula(id, sonuc.payment.id, kod.trim());
      setSonuc(s);
      if (s.payment.status === "Failed") setHata(s.payment.failureReason ?? "Doğrulama başarısız.");
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Doğrulama yapılamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  const yenidenDene = () => {
    setSonuc(null);
    setKod("");
    setHata(null);
  };

  const basarili = sonuc?.payment.status === "Succeeded";
  const dogrulamaBekliyor = sonuc?.payment.status === "RequiresAction";
  const formGecerli =
    ad.trim().length >= 3 && numara.replace(/\D/g, "").length >= 13 && /^\d{2}\/\d{2}$/.test(skt) && /^\d{3,4}$/.test(cvc);

  return (
    <Ekran>
      <GeriBasligi baslik="Ödeme" />
      <VeriDurumu yukleniyor={is.yukleniyor && !t} hata={is.hata} yenile={is.yenile} />

      {t ? (
        <>
          <View style={styles.demo}>
            <MaterialCommunityIcons name="flask-outline" size={20} color={renk.vurgu} />
            <Text style={styles.demoYazi}>
              DEMO ÖDEME · Gerçek para çekilmez. Lütfen gerçek kart bilgisi girmeyin; yalnız aşağıdaki test kartları kabul edilir.
            </Text>
          </View>

          <View style={styles.kutu}>
            <Text style={yazi.soluk}>
              {t.code} · {t.serviceNameSnapshot}
            </Text>
            <Text style={styles.tutar}>{paraYaz(t.quotedTotalAmount ?? 0)}</Text>
            <Text style={yazi.soluk}>KDV dahil · ödeme alınınca teklif onaylanır ve usta işe başlayabilir</Text>
          </View>

          {basarili ? (
            <View style={[styles.kutu, styles.basari]}>
              <MaterialCommunityIcons name="check-circle" size={40} color={renk.basari} />
              <Text style={styles.baslik}>Ödeme alındı</Text>
              <Text style={yazi.govde}>
                {sonuc!.payment.cardBrand} •••• {sonuc!.payment.cardLast4} · {paraYaz(sonuc!.payment.amount)} (demo)
              </Text>
              <Text style={yazi.soluk}>Teklif onaylandı. Ustanız işe başladığında bildirim alacaksınız.</Text>
              <View style={styles.tamGenislik}>
                <Dugme yazi="İşe dön" basildi={() => router.back()} />
              </View>
            </View>
          ) : dogrulamaBekliyor ? (
            <View style={styles.kutu}>
              <Text style={styles.baslik}>{sonuc!.requiresAction?.bankName ?? "Banka"} · 3D Secure</Text>
              <Text style={yazi.govde}>
                {sonuc!.payment.cardBrand} •••• {sonuc!.payment.cardLast4} ile {paraYaz(sonuc!.payment.amount)} ödemesini onaylamak
                için bankanızın gönderdiği kodu girin.
              </Text>
              <Text style={styles.ipucu}>{sonuc!.requiresAction?.hint}</Text>
              <MetinGirdisi
                etiket="Doğrulama kodu"
                value={kod}
                onChangeText={(v) => setKod(v.replace(/\D/g, "").slice(0, 6))}
                placeholder="6 haneli kod"
                keyboardType="number-pad"
                maxLength={6}
              />
              {hata ? <Text style={styles.hata}>{hata}</Text> : null}
              <Dugme yazi="Onayla" basildi={dogrula} yukleniyor={yukleniyor} pasif={kod.length !== 6} />
              <Dugme ikincil yazi="Başka kartla dene" basildi={yenidenDene} />
            </View>
          ) : t.status !== "Quoted" ? (
            <View style={styles.kutu}>
              <Text style={yazi.govde}>Bu iş için ödenecek bir teklif yok.</Text>
              <Dugme ikincil yazi="İşe dön" basildi={() => router.back()} />
            </View>
          ) : (
            <View style={styles.kutu}>
              <MetinGirdisi etiket="Kart üzerindeki ad" value={ad} onChangeText={setAd} placeholder="Ad Soyad" autoCapitalize="characters" />
              <MetinGirdisi
                etiket="Kart numarası"
                value={numara}
                onChangeText={(v) => setNumara(kartBicimle(v))}
                placeholder="0000 0000 0000 0000"
                keyboardType="number-pad"
                autoComplete="off"
              />
              <View style={styles.satir}>
                <View style={styles.yarim}>
                  <MetinGirdisi
                    etiket="Son kullanma"
                    value={skt}
                    onChangeText={(v) => setSkt(sktBicimle(v))}
                    placeholder="AA/YY"
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.yarim}>
                  <MetinGirdisi
                    etiket="CVC"
                    value={cvc}
                    onChangeText={(v) => setCvc(v.replace(/\D/g, "").slice(0, 4))}
                    placeholder="123"
                    keyboardType="number-pad"
                    secureTextEntry
                  />
                </View>
              </View>
              {hata ? <Text style={styles.hata}>{hata}</Text> : null}
              <Dugme
                yazi={`${paraYaz(t.quotedTotalAmount ?? 0)} öde`}
                basildi={ode}
                yukleniyor={yukleniyor}
                pasif={!formGecerli}
              />
              {sonuc?.payment.status === "Failed" ? <Dugme ikincil yazi="Başka kartla dene" basildi={yenidenDene} /> : null}
            </View>
          )}

          {!basarili && !dogrulamaBekliyor && t.status === "Quoted" ? (
            <View style={styles.kutu}>
              <Text style={styles.bolum}>TEST KARTLARI</Text>
              <Text style={yazi.soluk}>Doldurmak için dokunun. Son kullanma: gelecekte herhangi bir tarih, CVC: herhangi 3 hane.</Text>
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
          ) : null}
        </>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  demo: {
    flexDirection: "row",
    gap: bosluk.sm,
    alignItems: "flex-start",
    backgroundColor: "#FDF0E9",
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.vurgu,
    padding: bosluk.md,
  },
  demoYazi: { flex: 1, color: "#9A3412", fontWeight: "700", fontSize: 13, lineHeight: 19 },
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.lg,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  basari: { alignItems: "center" },
  tamGenislik: { alignSelf: "stretch" },
  baslik: { fontSize: 17, fontWeight: "800", color: renk.metin },
  bolum: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk },
  tutar: { fontSize: 28, fontWeight: "800", color: renk.metin },
  ipucu: { color: renk.birincil, fontWeight: "700" },
  hata: { color: renk.hata, fontWeight: "600" },
  satir: { flexDirection: "row", gap: bosluk.md },
  yarim: { flex: 1 },
  testKarti: {
    borderWidth: 1,
    borderColor: renk.kenarlik,
    borderRadius: yaricap.md,
    padding: bosluk.md,
    gap: 2,
    backgroundColor: renk.arkaplan,
  },
  testNumara: { fontSize: 16, fontWeight: "700", color: renk.metin, letterSpacing: 1 },
});
