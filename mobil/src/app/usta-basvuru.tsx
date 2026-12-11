import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { OturumBekleniyor } from "@/components/OturumBekleniyor";
import { useOturum } from "@/context/OturumContext";
import { basvuruGetir, basvuruGonder, cvSec, cvYukle } from "@/lib/api/ustaBasvuru";
import { kategorileriGetir } from "@/lib/api/katalog";
import type { Kategori, UstaBasvurusu } from "@/lib/api/tipler";
import { Uyari } from "@/lib/uyari";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

// Yeni usta adayının başvuru ekranı: deneyim, uzmanlık alanları (hizmet kategorileri) ve özgeçmiş.
// Yönetici onaylayana kadar iş atanmaz; onaylanınca uygulama usta ekranlarına geçer (kullaniciyiYenile).
export default function UstaBasvuru() {
  const { kullanici, kullaniciyiYenile, cikisYap } = useOturum();
  const [basvuru, setBasvuru] = useState<UstaBasvurusu | null>(null);
  const [kategoriler, setKategoriler] = useState<Kategori[]>([]);
  const [yuklendi, setYuklendi] = useState(false);
  const [duzenle, setDuzenle] = useState(false);

  const [ad, setAd] = useState("");
  const [yil, setYil] = useState("");
  const [sehir, setSehir] = useState("");
  const [hakkinda, setHakkinda] = useState("");
  const [secili, setSecili] = useState<string[]>([]);
  const [cv, setCv] = useState<{ assetId?: string; ad: string; dosya?: Awaited<ReturnType<typeof cvSec>> } | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const doldur = useCallback((b: UstaBasvurusu) => {
    setAd(b.fullName ?? "");
    setYil(b.experienceYears === null ? "" : String(b.experienceYears));
    setSehir(b.city ?? "");
    setHakkinda(b.about ?? "");
    setSecili(b.categoryIds);
    setCv(b.cvAssetId ? { assetId: b.cvAssetId, ad: b.cvFileName ?? "Özgeçmiş yüklendi" } : null);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [b, k] = await Promise.all([basvuruGetir(), kategorileriGetir()]);
        setBasvuru(b);
        setKategoriler(k);
        doldur(b);
        setDuzenle(!b.submitted);
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Başvuru bilgisi alınamadı.");
      } finally {
        setYuklendi(true);
      }
    })();
  }, [doldur]);

  const alanSec = (id: string) => setSecili((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const cvSecici = async () => {
    try {
      const d = await cvSec();
      if (d) setCv({ ad: d.name, dosya: d });
    } catch (e) {
      Uyari.alert("Dosya seçilemedi", e instanceof Error ? e.message : "Hata");
    }
  };

  const gonder = async () => {
    const yilSayi = Number(yil);
    if (ad.trim().split(/\s+/).length < 2) return setHata("Ad ve soyadınızı yazın.");
    if (!/^\d{1,2}$/.test(yil.trim()) || yilSayi > 60) return setHata("Kaç yıllık usta olduğunuzu sayıyla yazın (ör. 8).");
    if (!sehir.trim()) return setHata("Çalıştığınız şehri yazın.");
    if (secili.length === 0) return setHata("En az bir uzmanlık alanı seçin.");
    setHata(null);
    setGonderiliyor(true);
    try {
      let cvId = cv?.assetId ?? null;
      if (cv?.dosya) cvId = (await cvYukle(cv.dosya)).assetId;
      const sonuc = await basvuruGonder({ fullName: ad.trim(), experienceYears: yilSayi, city: sehir.trim(), about: hakkinda.trim(), categoryIds: secili, cvAssetId: cvId });
      setBasvuru(sonuc);
      doldur(sonuc);
      setDuzenle(false);
      await kullaniciyiYenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Başvuru gönderilemedi.");
    } finally {
      setGonderiliyor(false);
    }
  };

  const durumuYenile = async () => {
    await kullaniciyiYenile();
    try {
      setBasvuru(await basvuruGetir());
    } catch {
      // yoksay
    }
  };

  if (!yuklendi || !kullanici) return <OturumBekleniyor />;
  const bekliyor = basvuru?.submitted && basvuru.approvalStatus === "Pending" && !duzenle;
  const reddedildi = basvuru?.approvalStatus === "Rejected";

  return (
    <Ekran yenile={durumuYenile}>
      <View style={styles.ust}>
        <Text style={styles.baslik}>Usta başvurusu</Text>
        <Pressable onPress={() => void cikisYap()} hitSlop={10} accessibilityRole="button">
          <Text style={styles.cikis}>Çıkış yap</Text>
        </Pressable>
      </View>

      {bekliyor ? (
        <View style={[styles.kutu, { borderColor: renk.birincil }]}>
          <MaterialCommunityIcons name="clock-outline" size={28} color={renk.birincil} />
          <Text style={yazi.altBaslik}>Başvurunuz inceleniyor</Text>
          <Text style={yazi.soluk}>Ekibimiz bilgilerinizi ve özgeçmişinizi inceleyecek. Onaylandığında size bildirim gelir ve iş atanmaya başlar. Ekranı aşağı çekerek durumu yenileyebilirsiniz.</Text>
          <Dugme yazi="Durumu yenile" basildi={durumuYenile} ikincil />
        </View>
      ) : null}

      {reddedildi && !duzenle ? (
        <View style={[styles.kutu, { borderColor: renk.mercan }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={28} color={renk.mercan} />
          <Text style={yazi.altBaslik}>Başvurunuz onaylanmadı</Text>
          {basvuru?.approvalNote ? <Text style={yazi.soluk}>Gerekçe: {basvuru.approvalNote}</Text> : null}
          <Dugme yazi="Bilgilerimi güncelle" basildi={() => setDuzenle(true)} />
        </View>
      ) : null}

      {bekliyor || (reddedildi && !duzenle) ? (
        <View style={styles.ozet}>
          <Text style={yazi.altBaslik}>Gönderdiğiniz bilgiler</Text>
          <Text style={yazi.soluk}>{basvuru?.fullName} · {basvuru?.city} · {basvuru?.experienceYears} yıl deneyim</Text>
          <Text style={yazi.soluk}>
            Alanlar: {kategoriler.filter((k) => basvuru?.categoryIds.includes(k.id)).map((k) => k.name).join(", ") || "—"}
          </Text>
          <Text style={yazi.soluk}>Özgeçmiş: {basvuru?.cvUrl ? basvuru.cvFileName ?? "yüklendi" : "yüklenmedi"}</Text>
          {bekliyor ? (
            <Pressable onPress={() => setDuzenle(true)} accessibilityRole="button">
              <Text style={styles.baglanti}>Bilgileri düzenle</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <>
          <Text style={yazi.soluk}>
            Usta olarak çalışmak için kısa bir başvuru doldurun. Bildiğiniz alanlara göre size uygun işler yönlendirilir.
          </Text>
          <MetinGirdisi etiket="Ad soyad" value={ad} onChangeText={setAd} placeholder="Ad Soyad" autoCapitalize="words" autoComplete="name" />
          <MetinGirdisi etiket="Kaç yıllık ustasınız?" value={yil} onChangeText={(v) => setYil(v.replace(/\D/g, "").slice(0, 2))} placeholder="Örn. 8" keyboardType="number-pad" maxLength={2} />
          <MetinGirdisi etiket="Çalıştığınız şehir" value={sehir} onChangeText={setSehir} placeholder="Örn. İstanbul" autoCapitalize="words" />

          <View style={{ gap: bosluk.sm }}>
            <Text style={styles.etiket}>Bildiğiniz alanlar (birden fazla seçin)</Text>
            <View style={styles.cipler}>
              {kategoriler.map((k) => {
                const aktif = secili.includes(k.id);
                return (
                  <Pressable key={k.id} onPress={() => alanSec(k.id)} style={[styles.cip, aktif && styles.aktifCip]} accessibilityRole="checkbox" accessibilityState={{ checked: aktif }}>
                    {aktif ? <MaterialCommunityIcons name="check" size={14} color="#fff" /> : null}
                    <Text style={[styles.cipYazi, aktif && { color: "#fff" }]}>{k.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <MetinGirdisi
            etiket="Daha önce neler yaptınız? (isteğe bağlı)"
            value={hakkinda}
            onChangeText={setHakkinda}
            placeholder="Örn. Dizel motor bakımı, elektrik arıza tespiti, 12 yıl marinada çalıştım…"
            multiline
            style={{ height: 110, paddingTop: bosluk.md, textAlignVertical: "top" }}
            maxLength={1000}
          />

          <View style={{ gap: bosluk.sm }}>
            <Text style={styles.etiket}>Özgeçmiş (CV)</Text>
            <Pressable onPress={cvSecici} style={styles.cvKutu} accessibilityRole="button">
              <MaterialCommunityIcons name={cv ? "file-check-outline" : "file-upload-outline"} size={22} color={renk.birincil} />
              <Text style={styles.cvYazi} numberOfLines={1}>
                {cv ? cv.ad : "PDF ya da fotoğraf seç"}
              </Text>
              {cv ? <Text style={styles.baglanti}>Değiştir</Text> : null}
            </Pressable>
            <Text style={yazi.soluk}>İsteğe bağlı ama onayı hızlandırır. PDF, JPG ya da PNG; en çok 10 MB.</Text>
          </View>

          {hata ? <Text style={styles.hata}>{hata}</Text> : null}
          <Dugme yazi={basvuru?.submitted ? "Başvuruyu güncelle" : "Başvuruyu gönder"} basildi={gonder} yukleniyor={gonderiliyor} />
          {basvuru?.submitted ? <Dugme yazi="Vazgeç" basildi={() => (doldur(basvuru), setDuzenle(false))} ikincil /> : null}
        </>
      )}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  ust: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: bosluk.lg },
  baslik: { fontSize: 28, fontFamily: baslikYaziTipi, color: renk.metin },
  cikis: { color: renk.mercan, fontWeight: "700" },
  kutu: { gap: bosluk.sm, padding: bosluk.lg, borderRadius: yaricap.lg, borderWidth: 1.5, backgroundColor: renk.kart },
  ozet: { gap: bosluk.xs, padding: bosluk.lg, borderRadius: yaricap.lg, backgroundColor: renk.kart, borderWidth: 1, borderColor: renk.kenarlik },
  etiket: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk, textTransform: "uppercase" },
  cipler: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.sm },
  cip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: bosluk.md, paddingVertical: bosluk.sm, borderRadius: yaricap.tam, borderWidth: 1, borderColor: renk.kenarlik, backgroundColor: renk.kart },
  aktifCip: { backgroundColor: renk.birincil, borderColor: renk.birincil },
  cipYazi: { fontSize: 14, fontWeight: "600", color: renk.metin },
  cvKutu: { flexDirection: "row", alignItems: "center", gap: bosluk.sm, padding: bosluk.lg, borderRadius: yaricap.md, borderWidth: 1, borderStyle: "dashed", borderColor: renk.birincil, backgroundColor: renk.kart },
  cvYazi: { flex: 1, color: renk.metin, fontWeight: "600" },
  baglanti: { color: renk.birincil, fontWeight: "700", textDecorationLine: "underline" },
  hata: { color: renk.mercan, fontWeight: "600" },
});
