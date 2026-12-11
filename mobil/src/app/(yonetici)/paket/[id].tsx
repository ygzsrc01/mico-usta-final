import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { paketKaydet, yonetimPaketleri } from "@/lib/api/yonetici";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

type Hak = { id: string; name: string; quantity: string; unitLabel: string; isUnlimited: boolean };

// Abonelik paketini düzenle (yönetici): ad, slogan, aylık fiyat, fiyat notu ve paket hakları.
export default function PaketFormu() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const paketler = useVeri(yonetimPaketleri);
  const [ad, setAd] = useState("");
  const [slogan, setSlogan] = useState("");
  const [fiyat, setFiyat] = useState("");
  const [not, setNot] = useState("");
  const [haklar, setHaklar] = useState<Hak[]>([]);
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [dolduruldu, setDolduruldu] = useState(false);

  useEffect(() => {
    const p = paketler.veri?.find((x) => x.id === id);
    if (!p || dolduruldu) return;
    setAd(p.name);
    setSlogan(p.summary);
    setFiyat(p.monthlyPrice !== null ? String(p.monthlyPrice) : "");
    setNot(p.priceNote ?? "");
    setHaklar(p.allowances.map((a) => ({ id: a.id, name: a.name, quantity: String(a.quantity), unitLabel: a.unitLabel, isUnlimited: a.isUnlimited })));
    setDolduruldu(true);
  }, [id, paketler.veri, dolduruldu]);

  const degistir = (i: number, d: Partial<Hak>) => setHaklar((l) => l.map((h, j) => (j === i ? { ...h, ...d } : h)));

  const kaydet = async () => {
    const f = Number(fiyat.replace(",", "."));
    if (!fiyat.trim() || Number.isNaN(f) || f < 0) return setHata("Aylık fiyat geçersiz.");
    setHata(null);
    setYukleniyor(true);
    try {
      await paketKaydet(id, {
        name: ad.trim(),
        summary: slogan.trim() || null,
        monthlyPrice: f,
        priceNote: not.trim() || null,
        allowances: haklar.map((h) => ({ id: h.id, quantity: Number(h.quantity) || 0, unitLabel: h.unitLabel.trim(), isUnlimited: h.isUnlimited })),
      });
      router.back();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kaydedilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Ekran>
      <GeriBasligi baslik={ad ? `"${ad}" paketini düzenle` : "Paketi düzenle"} />
      <VeriDurumu yukleniyor={paketler.yukleniyor} hata={paketler.hata} yenile={paketler.yenile} />
      <MetinGirdisi etiket="Paket adı" value={ad} onChangeText={setAd} maxLength={100} />
      <MetinGirdisi etiket="Slogan" value={slogan} onChangeText={setSlogan} maxLength={300} />
      <View style={{ flexDirection: "row", gap: bosluk.md }}>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Aylık fiyat (₺)" value={fiyat} onChangeText={setFiyat} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1.4 }}>
          <MetinGirdisi etiket="Fiyat notu" value={not} onChangeText={setNot} placeholder="Tekneye göre" maxLength={200} />
        </View>
      </View>

      <Text style={yazi.altBaslik}>Paket hakları</Text>
      {haklar.map((h, i) => (
        <View key={h.id} style={styles.hak}>
          <Text style={[yazi.govde, { fontWeight: "700" }]}>{h.name}</Text>
          <View style={styles.hakSatir}>
            <View style={{ width: 80 }}>
              <MetinGirdisi
                etiket="Adet"
                value={h.isUnlimited ? "" : h.quantity}
                editable={!h.isUnlimited}
                onChangeText={(v) => degistir(i, { quantity: v.replace(/\D/g, "").slice(0, 3) })}
                keyboardType="number-pad"
                placeholder={h.isUnlimited ? "∞" : "0"}
              />
            </View>
            <View style={{ flex: 1 }}>
              <MetinGirdisi etiket="Birim" value={h.unitLabel} onChangeText={(v) => degistir(i, { unitLabel: v })} maxLength={40} />
            </View>
            <View style={styles.sinirsiz}>
              <Text style={styles.kucuk}>Sınırsız</Text>
              <Switch value={h.isUnlimited} onValueChange={(v) => degistir(i, { isUnlimited: v })} trackColor={{ true: renk.birincil, false: renk.kenarlik }} />
            </View>
          </View>
        </View>
      ))}
      <Text style={yazi.soluk}>Değişiklik mevcut abonelere de uygulanır; kullanılmış haklar korunur.</Text>
      {hata ? <Text style={{ color: renk.hata, fontWeight: "600" }}>{hata}</Text> : null}
      <Dugme yazi="Kaydet" basildi={kaydet} yukleniyor={yukleniyor} pasif={!ad.trim()} />
    </Ekran>
  );
}

const styles = StyleSheet.create({
  hak: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.md, gap: bosluk.sm },
  hakSatir: { flexDirection: "row", gap: bosluk.sm, alignItems: "flex-end" },
  sinirsiz: { alignItems: "center", gap: 4, paddingBottom: 10 },
  kucuk: { fontSize: 11, color: renk.metinSoluk, fontWeight: "700" },
});
