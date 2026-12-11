import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { TarihGirdisi } from "@/components/TarihGirdisi";
import { servisKaydiEkle, servisKaydiSil, servisKayitlari } from "@/lib/api/karne";
import { paraYaz } from "@/lib/metin";
import { gunKodu, gunYaz } from "@/lib/tarih";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { Uyari } from "@/lib/uyari";

const sayi = (s: string) => (s.trim() === "" ? null : Number(s.trim().replace(",", ".")));
const metin = (s: string) => (s.trim() === "" ? null : s.trim());

// Servis geçmişi: ustalarca yapılan işler otomatik düşer, sahibi elle de kayıt ekleyebilir.
export function ServisBolumu({ tekneId }: { tekneId: string }) {
  const getir = useCallback(() => servisKayitlari(tekneId), [tekneId]);
  const kayitlar = useVeri(getir);

  const [acik, setAcik] = useState(false);
  const [baslik, setBaslik] = useState("");
  const [tarih, setTarih] = useState(new Date());
  const [tutar, setTutar] = useState("");
  const [saglayici, setSaglayici] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [motorSaati, setMotorSaati] = useState("");
  const [parcalar, setParcalar] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const kaydet = async () => {
    const maliyet = sayi(tutar);
    const saat = sayi(motorSaati);
    if (!baslik.trim()) return setHata("Bir başlık girin.");
    if (maliyet === null || Number.isNaN(maliyet) || maliyet < 0) return setHata("Geçerli bir tutar girin (yoksa 0).");
    if (saat !== null && (Number.isNaN(saat) || !Number.isInteger(saat) || saat < 0)) return setHata("Motor saati geçerli değil.");
    setHata(null);
    setYukleniyor(true);
    try {
      await servisKaydiEkle(tekneId, {
        title: baslik.trim(),
        serviceDate: gunKodu(tarih),
        cost: maliyet,
        description: metin(aciklama),
        notes: null,
        providerName: metin(saglayici),
        engineHours: saat,
        parts: parcalar.split("\n").map((p) => p.trim()).filter(Boolean),
        attachmentAssetIds: [],
      });
      setAcik(false);
      setBaslik("");
      setTutar("");
      setSaglayici("");
      setAciklama("");
      setMotorSaati("");
      setParcalar("");
      kayitlar.yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kayıt eklenemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  const sil = (id: string, ad: string) =>
    Uyari.alert("Kaydı sil", `“${ad}” silinsin mi?`, [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () =>
          servisKaydiSil(tekneId, id)
            .then(kayitlar.yenile)
            .catch((e: unknown) => Uyari.alert("Silinemedi", e instanceof Error ? e.message : "Tekrar deneyin.")),
      },
    ]);

  const liste = kayitlar.veri ?? [];

  return (
    <View style={styles.kutu}>
      <Text style={styles.bolum}>SERVİS GEÇMİŞİ</Text>
      {kayitlar.veri && liste.length === 0 ? <Text style={yazi.soluk}>Henüz servis kaydı yok.</Text> : null}
      {kayitlar.hata ? <Text style={styles.hata}>{kayitlar.hata}</Text> : null}

      {liste.map((k) => (
        <View key={k.id} style={styles.kayit}>
          <View style={styles.ustSatir}>
            <Text style={[yazi.altBaslik, { flex: 1 }]}>{k.title}</Text>
            {k.cost !== null ? <Text style={styles.tutar}>{paraYaz(k.cost)}</Text> : null}
          </View>
          <Text style={yazi.soluk}>
            {gunYaz(k.serviceDate)}
            {k.providerName ? ` · ${k.providerName}` : ""}
            {k.serviceRequestCode ? ` · ${k.serviceRequestCode}` : ""}
          </Text>
          {(k.workItems ?? []).map((w, i) => (
            <Text key={i} style={yazi.govde}>
              <Text style={{ color: renk.basari, fontWeight: "800" }}>✓ </Text>
              {w}
            </Text>
          ))}
          {k.parts.length > 0 ? (
            <View style={styles.parcalar}>
              {k.parts.map((p) => (
                <Text key={p} style={styles.parca}>
                  {p}
                </Text>
              ))}
            </View>
          ) : null}
          {k.notes ? (
            <View style={styles.not}>
              <Text style={styles.notBaslik}>⚠ Teknisyen notu</Text>
              <Text style={styles.notYazi}>{k.notes}</Text>
            </View>
          ) : null}
          {k.engineHours !== null ? <Text style={yazi.soluk}>Motor saati: {k.engineHours}</Text> : null}
          {k.source === "Manual" ? (
            <Pressable onPress={() => sil(k.id, k.title)} hitSlop={8}>
              <Text style={styles.sil}>Sil</Text>
            </Pressable>
          ) : (
            <Text style={styles.otomatik}>Miço Usta işinden otomatik eklendi</Text>
          )}
        </View>
      ))}

      {acik ? (
        <View style={{ gap: bosluk.md }}>
          <MetinGirdisi etiket="Başlık *" value={baslik} onChangeText={setBaslik} placeholder="Periyodik motor bakımı" maxLength={200} />
          <TarihGirdisi etiket="Tarih" deger={tarih} degisti={setTarih} enGec={new Date()} />
          <MetinGirdisi etiket="Tutar (₺) *" value={tutar} onChangeText={setTutar} placeholder="12500" keyboardType="decimal-pad" />
          <MetinGirdisi etiket="Servis veren (isteğe bağlı)" value={saglayici} onChangeText={setSaglayici} placeholder="Kemal Arslan" />
          <MetinGirdisi etiket="Açıklama (isteğe bağlı)" value={aciklama} onChangeText={setAciklama} placeholder="Yağ ve filtre değişimi" />
          <MetinGirdisi etiket="Motor saati (isteğe bağlı)" value={motorSaati} onChangeText={setMotorSaati} placeholder="1180" keyboardType="number-pad" />
          <MetinGirdisi
            etiket="Parçalar (her satıra bir parça)"
            value={parcalar}
            onChangeText={setParcalar}
            placeholder={"İmpeller\nAnot takımı"}
            multiline
            style={{ height: 90, paddingTop: bosluk.md, textAlignVertical: "top" }}
          />
          {hata ? <Text style={styles.hata}>{hata}</Text> : null}
          <Dugme yazi="Kaydı ekle" basildi={kaydet} yukleniyor={yukleniyor} />
          <Dugme ikincil yazi="Vazgeç" basildi={() => setAcik(false)} />
        </View>
      ) : (
        <Dugme ikincil yazi="Servis kaydı ekle" basildi={() => setAcik(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  parcalar: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  parca: { fontSize: 12, color: renk.metin, backgroundColor: renk.arkaplan, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  not: { backgroundColor: "#FFF8E6", borderColor: "#F2D48A", borderWidth: 1, borderRadius: 10, padding: 10, gap: 2 },
  notBaslik: { color: "#9A5B00", fontWeight: "800", fontSize: 13 },
  notYazi: { color: "#7A4A00", fontSize: 13 },
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  bolum: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, color: renk.metinSoluk },
  kayit: { gap: 4, backgroundColor: renk.arkaplan, borderRadius: yaricap.sm, padding: bosluk.md },
  ustSatir: { flexDirection: "row", gap: bosluk.sm, alignItems: "center" },
  tutar: { fontSize: 15, fontWeight: "800", color: renk.metin },
  sil: { color: renk.hata, fontWeight: "700", fontSize: 13 },
  otomatik: { color: renk.birincil, fontWeight: "600", fontSize: 12 },
  hata: { color: renk.hata, fontWeight: "600" },
});
