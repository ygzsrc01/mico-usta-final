import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { TarihGirdisi } from "@/components/TarihGirdisi";
import { giderEkle, giderler, giderOzeti, giderSil } from "@/lib/api/karne";
import type { GiderKategorisi } from "@/lib/api/tipler";
import { giderEtiketi, giderKategorileri } from "@/lib/giderKategorisi";
import { paraYaz } from "@/lib/metin";
import { gunKodu, gunYaz } from "@/lib/tarih";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { Uyari } from "@/lib/uyari";

// Giderler: toplam ve kategori dökümü, son giderler, yeni gider ekleme (Miço Usta tahsilatları otomatik düşer).
export function GiderBolumu({ tekneId }: { tekneId: string }) {
  const ozetGetir = useCallback(() => giderOzeti(tekneId), [tekneId]);
  const listeGetir = useCallback(() => giderler(tekneId), [tekneId]);
  const ozet = useVeri(ozetGetir);
  const liste = useVeri(listeGetir);

  const [acik, setAcik] = useState(false);
  const [kategori, setKategori] = useState<GiderKategorisi>("Fuel");
  const [tarih, setTarih] = useState(new Date());
  const [aciklama, setAciklama] = useState("");
  const [tutar, setTutar] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const yenile = () => {
    ozet.yenile();
    liste.yenile();
  };

  const kaydet = async () => {
    const miktar = Number(tutar.trim().replace(",", "."));
    if (!aciklama.trim()) return setHata("Bir açıklama girin.");
    if (!tutar.trim() || Number.isNaN(miktar) || miktar <= 0) return setHata("Geçerli bir tutar girin.");
    setHata(null);
    setYukleniyor(true);
    try {
      await giderEkle(tekneId, {
        category: kategori,
        expenseDate: gunKodu(tarih),
        description: aciklama.trim(),
        amount: miktar,
        attachmentAssetIds: [],
      });
      setAcik(false);
      setAciklama("");
      setTutar("");
      yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Gider eklenemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  const sil = (id: string, ad: string) =>
    Uyari.alert("Gideri sil", `“${ad}” silinsin mi?`, [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () =>
          giderSil(tekneId, id)
            .then(yenile)
            .catch((e: unknown) => Uyari.alert("Silinemedi", e instanceof Error ? e.message : "Tekrar deneyin.")),
      },
    ]);

  const kayitlar = liste.veri ?? [];

  return (
    <View style={styles.kutu}>
      <Text style={styles.bolum}>GİDERLER</Text>
      {ozet.veri ? (
        <View style={{ gap: bosluk.xs }}>
          <Text style={styles.toplam}>{paraYaz(ozet.veri.totalAmount)}</Text>
          <Text style={yazi.soluk}>{ozet.veri.totalCount} kayıt</Text>
          {ozet.veri.categories.map((c) => (
            <View key={c.category} style={styles.kategoriSatir}>
              <Text style={yazi.govde}>{giderEtiketi[c.category]}</Text>
              <Text style={yazi.govde}>{paraYaz(c.amount)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {liste.veri && kayitlar.length === 0 ? <Text style={yazi.soluk}>Henüz gider kaydı yok.</Text> : null}
      {liste.hata ? <Text style={styles.hata}>{liste.hata}</Text> : null}

      {kayitlar.slice(0, 10).map((g) => (
        <View key={g.id} style={styles.kayit}>
          <View style={styles.ustSatir}>
            <Text style={[yazi.altBaslik, { flex: 1 }]}>{g.description}</Text>
            <Text style={styles.tutar}>{paraYaz(g.amount)}</Text>
          </View>
          <Text style={yazi.soluk}>
            {giderEtiketi[g.category]} · {gunYaz(g.expenseDate)}
            {g.serviceRequestCode ? ` · ${g.serviceRequestCode}` : ""}
          </Text>
          {g.source === "Manual" ? (
            <Pressable onPress={() => sil(g.id, g.description)} hitSlop={8}>
              <Text style={styles.sil}>Sil</Text>
            </Pressable>
          ) : (
            <Text style={styles.otomatik}>Otomatik eklendi</Text>
          )}
        </View>
      ))}

      {acik ? (
        <View style={{ gap: bosluk.md }}>
          <KategoriCipleri cipler={giderKategorileri.filter((k) => k.id !== "Subscription")} secili={kategori} sec={(id) => id && setKategori(id as GiderKategorisi)} />
          <TarihGirdisi etiket="Tarih" deger={tarih} degisti={setTarih} enGec={new Date()} />
          <MetinGirdisi etiket="Açıklama *" value={aciklama} onChangeText={setAciklama} placeholder="Kalamış’ta yakıt dolumu" maxLength={300} />
          <MetinGirdisi etiket="Tutar (₺) *" value={tutar} onChangeText={setTutar} placeholder="9180" keyboardType="decimal-pad" />
          {hata ? <Text style={styles.hata}>{hata}</Text> : null}
          <Dugme yazi="Gideri ekle" basildi={kaydet} yukleniyor={yukleniyor} />
          <Dugme ikincil yazi="Vazgeç" basildi={() => setAcik(false)} />
        </View>
      ) : (
        <Dugme ikincil yazi="Gider ekle" basildi={() => setAcik(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  bolum: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, color: renk.metinSoluk },
  toplam: { fontSize: 28, fontWeight: "800", color: renk.metin },
  kategoriSatir: { flexDirection: "row", justifyContent: "space-between" },
  kayit: { gap: 4, backgroundColor: renk.arkaplan, borderRadius: yaricap.sm, padding: bosluk.md },
  ustSatir: { flexDirection: "row", gap: bosluk.sm, alignItems: "center" },
  tutar: { fontSize: 15, fontWeight: "800", color: renk.metin },
  sil: { color: renk.hata, fontWeight: "700", fontSize: 13 },
  otomatik: { color: renk.birincil, fontWeight: "600", fontSize: 12 },
  hata: { color: renk.hata, fontWeight: "600" },
});
