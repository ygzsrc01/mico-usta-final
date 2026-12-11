import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { TercihSatiri } from "@/components/TercihSatiri";
import { VeriDurumu } from "@/components/VeriDurumu";
import { kategorileriGetir } from "@/lib/api/katalog";
import { hizmetKaydet, yonetimHizmetleri } from "@/lib/api/yonetici";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk } from "@/theme";

// Hizmet ekle / düzenle (yönetici). id parametresi varsa düzenleme.
export default function HizmetFormu() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const kategoriler = useVeri(kategorileriGetir);
  const hizmetler = useVeri(yonetimHizmetleri);
  const [ad, setAd] = useState("");
  const [kategori, setKategori] = useState<string | null>(null);
  const [aciklama, setAciklama] = useState("");
  const [fiyat, setFiyat] = useState("");
  const [sure, setSure] = useState("");
  const [etiketler, setEtiketler] = useState("");
  const [kesif, setKesif] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [dolduruldu, setDolduruldu] = useState(false);

  useEffect(() => {
    const s = id ? hizmetler.veri?.find((x) => x.id === id) : null;
    if (!s || dolduruldu) return;
    setAd(s.name);
    setKategori(s.categoryId);
    setAciklama(s.description ?? "");
    setFiyat(s.basePrice !== null ? String(s.basePrice) : "");
    setSure(s.durationLabel ?? "");
    setEtiketler(s.tags.join(", "));
    setKesif(s.requiresInspection !== false);
    setDolduruldu(true);
  }, [id, hizmetler.veri, dolduruldu]);

  const kaydet = async () => {
    if (!kategori) return setHata("Kategori seçin.");
    const f = fiyat.trim() === "" ? null : Number(fiyat.replace(",", "."));
    if (f !== null && (Number.isNaN(f) || f < 0)) return setHata("Baz fiyat geçersiz.");
    setHata(null);
    setYukleniyor(true);
    try {
      await hizmetKaydet(id ?? null, {
        name: ad.trim(),
        categoryId: kategori,
        description: aciklama.trim() || null,
        basePrice: f,
        durationLabel: sure.trim() || null,
        tags: etiketler.split(",").map((x) => x.trim()).filter(Boolean),
        requiresInspection: kesif,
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
      <GeriBasligi baslik={id ? "Hizmeti düzenle" : "Yeni hizmet ekle"} />
      <VeriDurumu yukleniyor={kategoriler.yukleniyor} hata={kategoriler.hata} yenile={kategoriler.yenile} />
      <MetinGirdisi etiket="Hizmet adı *" value={ad} onChangeText={setAd} placeholder="Motor yağı ve filtre değişimi" maxLength={200} />
      <View style={{ gap: 6 }}>
        <Text style={styles.etiket}>KATEGORİ *</Text>
        <KategoriCipleri cipler={(kategoriler.veri ?? []).map((k) => ({ id: k.id, ad: k.name }))} secili={kategori} sec={setKategori} />
      </View>
      <MetinGirdisi etiket="Açıklama" value={aciklama} onChangeText={setAciklama} placeholder="Motor yağı ile yağ ve yakıt filtrelerinin değişimi." multiline style={styles.cok} maxLength={2000} />
      <View style={{ flexDirection: "row", gap: bosluk.md }}>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Baz fiyat (₺)" value={fiyat} onChangeText={setFiyat} placeholder="3500" keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Süre" value={sure} onChangeText={setSure} placeholder="2-3 saat" maxLength={100} />
        </View>
      </View>
      <MetinGirdisi etiket="Etiketler (virgülle)" value={etiketler} onChangeText={setEtiketler} placeholder="filtre, yağ, periyodik bakım" />
      <TercihSatiri baslik="Keşif ziyareti gerektirir" aciklama="Kapalıysa hizmet keşifsiz, doğrudan planlanır (ör. temizlik)." deger={kesif} degisti={setKesif} />
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme yazi="Kaydet" basildi={kaydet} yukleniyor={yukleniyor} pasif={ad.trim().length < 3} />
    </Ekran>
  );
}

const styles = StyleSheet.create({
  etiket: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk },
  cok: { height: 100, paddingTop: bosluk.md, textAlignVertical: "top" },
  hata: { color: renk.hata, fontWeight: "600" },
});
