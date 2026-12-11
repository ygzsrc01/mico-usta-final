import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { Degerlendirme } from "@/components/Degerlendirme";
import { IsOzeti } from "@/components/IsOzeti";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { RandevuDegisikligi } from "@/components/RandevuDegisikligi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { fiyatiGetir } from "@/lib/api/katalog";
import { iyzicoOdemeBaslat } from "@/lib/api/odeme";
import { talebiGeriCek, talepGetir, teklifiOnayla, teklifiReddet } from "@/lib/api/talepler";
import { useAralikliYenile, useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Müşteri iş detayı (GET /api/requests/{id}): ortak özet + teklif geldiğinde onaylama veya reddetme.
// Ödeme modu backend'den gelir (GET /api/pricing → paymentMode): "iyzico" → iyzico ödeme sayfası, "demo" → test kartı ekranı,
// "kapali" → ödemesiz onay (POST /api/requests/{id}/quote/approve).
export default function IsDetayi() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const getir = useCallback(() => talepGetir(id), [id]);
  const is = useVeri(getir);
  const router = useRouter();
  const fiyat = useVeri(fiyatiGetir);
  // Demo ödeme açıksa teklif onayı ödeme ekranından, iyzico açıksa iyzico sayfasından yapılır.
  const odemeModu = fiyat.veri?.paymentMode;
  const odemeli = odemeModu === "demo";
  const iyzicoIle = odemeModu === "iyzico";
  useOdaktaYenile(is.yenile); // ödeme ekranından dönünce güncel durum
  const paketKapsami = !!is.veri?.subscriptionAllowanceName && is.veri?.quotedTotalAmount === 0;
  const t = is.veri;
  // İş sürerken ustanın notları, teklif ve durum değişiklikleri en geç ~2,5 sn içinde ekrana gelir.
  useAralikliYenile(is.sessizYenile, 2500, !!t && ["Requested", "Quoted", "Approved", "Started"].includes(t.status));

  const [redAcik, setRedAcik] = useState(false);
  const [neden, setNeden] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [onayliyor, setOnayliyor] = useState(false);

  const onayla = async () => {
    setHata(null);
    setOnayliyor(true);
    try {
      await teklifiOnayla(id);
      is.yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Teklif onaylanamadı.");
    } finally {
      setOnayliyor(false);
    }
  };

  // iyzico: ödeme sayfası tarayıcıda açılır; ödeme başarılıysa backend teklifi kendisi onaylar, biz yalnız yenileriz.
  const iyzicoIleOde = async () => {
    setHata(null);
    setOnayliyor(true);
    try {
      const donus = Linking.createURL("odeme");
      const odeme = await iyzicoOdemeBaslat(id, donus);
      const sonuc = await WebBrowser.openAuthSessionAsync(odeme.paymentPageUrl, donus);
      if (sonuc.type === "success" && /durum=(basarisiz|hata)/.test(sonuc.url)) setHata("Ödeme tamamlanamadı. Tekrar deneyebilirsiniz.");
      is.yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Ödeme başlatılamadı.");
    } finally {
      setOnayliyor(false);
    }
  };

  // Teklif gelmişse teklifi reddeder, gelmemişse (Requested) talebi geri çeker.
  const reddet = async () => {
    setHata(null);
    setYukleniyor(true);
    try {
      if (t?.status === "Requested") await talebiGeriCek(id, neden.trim() || null);
      else await teklifiReddet(id, neden.trim() || null);
      setRedAcik(false);
      is.yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Teklif reddedilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Ekran>
      <GeriBasligi baslik={t?.code ?? "İş detayı"} />
      <VeriDurumu yukleniyor={is.yukleniyor && !t} hata={is.hata} yenile={is.yenile} />

      {t ? (
        <>
          <Degerlendirme talep={t} yenile={is.yenile} />
          <IsOzeti talep={t} />
          <RandevuDegisikligi talep={t} yenile={is.yenile} />

          {t.status === "Requested" ? (
            <View style={[styles.kutu, { borderColor: renk.kenarlik }]}>
              <Text style={styles.baslik}>Talepten vazgeçebilirsiniz</Text>
              <Text style={yazi.soluk}>Usta fiyat vermeden önce ücretsiz keşif talebini geri çekebilirsiniz.</Text>
              {redAcik ? (
                <>
                  <MetinGirdisi
                    etiket="Neden (isteğe bağlı)"
                    value={neden}
                    onChangeText={setNeden}
                    placeholder="Örn. Arıza kendiliğinden düzeldi"
                    maxLength={500}
                  />
                  {hata ? <Text style={styles.hata}>{hata}</Text> : null}
                  <Dugme yazi="Talebi geri çek" basildi={reddet} yukleniyor={yukleniyor} />
                  <Dugme ikincil yazi="Vazgeç" basildi={() => setRedAcik(false)} />
                </>
              ) : (
                <Dugme ikincil yazi="Talebi geri çek" basildi={() => setRedAcik(true)} />
              )}
            </View>
          ) : null}

          {t.status === "Quoted" ? (
            <View style={styles.kutu}>
              <Text style={styles.baslik}>Teklif sizin onayınızı bekliyor</Text>
              <Text style={yazi.soluk}>
                {paketKapsami
                  ? `Bu iş paket hakkınızdan (${t.subscriptionAllowanceName}) karşılanıyor; ödeme alınmaz. Onaylarsanız usta işe başlar.`
                  : iyzicoIle
                  ? "Teklifi kartla ödeyerek onaylarsanız usta işe başlar. Ödeme iyzico'nun güvenli sayfasında yapılır, kart bilginiz uygulamada tutulmaz. Reddederseniz talep kapanır."
                  : odemeli
                  ? "Teklifi kartla ödeyerek onaylarsanız usta işe başlar (demo ödeme, gerçek para çekilmez). Reddederseniz talep kapanır."
                  : "Teklifi onaylarsanız usta işe başlar. Reddederseniz talep kapanır."}
              </Text>
              {redAcik ? (
                <>
                  <MetinGirdisi
                    etiket="Red nedeni (isteğe bağlı)"
                    value={neden}
                    onChangeText={setNeden}
                    placeholder="Örn. Fiyat bütçemin üzerinde"
                    maxLength={500}
                  />
                  {hata ? <Text style={styles.hata}>{hata}</Text> : null}
                  <Dugme yazi="Teklifi reddet" basildi={reddet} yukleniyor={yukleniyor} />
                  <Dugme ikincil yazi="Vazgeç" basildi={() => setRedAcik(false)} />
                </>
              ) : (
                <>
                  {hata ? <Text style={styles.hata}>{hata}</Text> : null}
                  {paketKapsami ? (
                    <Dugme yazi="Onayla (paket hakkı)" basildi={onayla} yukleniyor={onayliyor} />
                  ) : iyzicoIle ? (
                    <Dugme yazi="Teklifi onayla ve öde" basildi={iyzicoIleOde} yukleniyor={onayliyor} />
                  ) : odemeli ? (
                    <Dugme
                      yazi="Teklifi onayla ve öde"
                      basildi={() => router.push({ pathname: "/(musteri)/odeme/[id]", params: { id: t.id } })}
                    />
                  ) : (
                    <Dugme yazi="Teklifi onayla" basildi={onayla} yukleniyor={onayliyor} pasif={fiyat.yukleniyor} />
                  )}
                  <Dugme ikincil yazi="Teklifi reddet" basildi={() => setRedAcik(true)} />
                </>
              )}
            </View>
          ) : null}
        </>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 2,
    borderColor: renk.vurgu,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  baslik: { fontSize: 17, fontWeight: "800", color: renk.metin },
  hata: { color: renk.hata, fontWeight: "600" },
});
