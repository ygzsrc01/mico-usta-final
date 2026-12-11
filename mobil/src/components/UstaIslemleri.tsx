import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { YuklenenFoto } from "@/lib/api/dosyalar";
import {
  yapilanIsEkle,
  atamayiKabulEt,
  atamayiReddet,
  gunlukEkle,
  isiBaslat,
  isiTamamla,
  teklifVer,
} from "@/lib/api/talepler";
import type { TalepDetayi } from "@/lib/api/tipler";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { Dugme } from "./Dugme";
import { FotografEkle } from "./FotografEkle";
import { MetinGirdisi } from "./MetinGirdisi";
import { TercihSatiri } from "./TercihSatiri";
import { Uyari } from "@/lib/uyari";

type Panel = null | "reddet" | "teklif" | "gunluk" | "tamamla";

const sayi = (s: string) => (s.trim() === "" ? null : Number(s.trim().replace(",", ".")));

// Ustanın bir işte yapabildikleri; işin durumuna göre değişir:
// atama kabul/red → keşif sonrası teklif → onay sonrası başlat → günlük notu/fotoğraf → tamamla (rapor zorunlu).
export function UstaIslemleri({ talep, yenile }: { talep: TalepDetayi; yenile: () => void }) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  // Alanlar
  const [neden, setNeden] = useState("");
  const [tutar, setTutar] = useState("");
  const [not, setNot] = useState("");
  const [metin, setMetin] = useState("");
  const [dahili, setDahili] = useState(false);
  const [ozet, setOzet] = useState("");
  const [parcalar, setParcalar] = useState("");
  const [oneriler, setOneriler] = useState("");
  const [motorSaati, setMotorSaati] = useState("");
  const [fotolar, setFotolar] = useState<YuklenenFoto[]>([]);

  const ac = (p: Panel) => {
    setHata(null);
    setPanel(p);
  };

  // Ortak: yükleniyor/hata yönetimi, başarıda paneli kapatıp ekranı tazeler.
  const calistir = async (is: () => Promise<unknown>, temizle?: () => void) => {
    setHata(null);
    setYukleniyor(true);
    try {
      await is();
      setPanel(null);
      setFotolar([]);
      temizle?.();
      yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  const kimlikler = fotolar.map((f) => f.assetId);

  const teklifiGonder = () => {
    const miktar = sayi(tutar);
    const paket = !!talep.subscriptionAllowanceName;
    if (miktar === null || Number.isNaN(miktar) || miktar < 0 || (miktar === 0 && !paket)) return setHata("Geçerli bir teklif tutarı girin.");
    void calistir(() => teklifVer(talep.id, miktar, not.trim() || null, kimlikler), () => {
      setTutar("");
      setNot("");
    });
  };

  const gunlukGonder = () => {
    if (!metin.trim()) return setHata("Bir not yazın.");
    void calistir(() => gunlukEkle(talep.id, metin.trim(), kimlikler, dahili), () => {
      setMetin("");
      setDahili(false);
    });
  };

  const tamamla = () => {
    if (!ozet.trim()) return setHata("Yapılan işin özetini yazın.");
    const saat = sayi(motorSaati);
    if (saat !== null && (Number.isNaN(saat) || !Number.isInteger(saat) || saat < 0)) return setHata("Motor saati geçerli değil.");
    const liste = parcalar
      .split("\n")
      .map((p) => p.trim())
      .filter(Boolean);
    Uyari.alert("İşi tamamla", "İş tamamlandı olarak işaretlensin mi? Müşteriye bildirim gider.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Tamamla",
        onPress: () =>
          void calistir(
            () => isiTamamla(talep.id, { workSummary: ozet.trim(), parts: liste, recommendations: oneriler.trim() || null }, saat, kimlikler),
            () => {
              setOzet("");
              setParcalar("");
              setOneriler("");
              setMotorSaati("");
            },
          ),
      },
    ]);
  };

  const hataYazisi = hata ? <Text style={styles.hata}>{hata}</Text> : null;

  // --- Atama henüz kabul edilmediyse yalnız kabul/red ---
  if (talep.assignmentPendingUntil) {
    return (
      <View style={styles.kutu}>
        <Text style={styles.baslik}>Bu iş size atandı</Text>
        <Text style={yazi.soluk}>İşi kabul edin ya da nedenini yazarak reddedin.</Text>
        {panel === "reddet" ? (
          <>
            <MetinGirdisi etiket="Red nedeni" value={neden} onChangeText={setNeden} placeholder="Örn. O gün başka marinadayım" maxLength={500} />
            {hataYazisi}
            <Dugme
              yazi="Atamayı reddet"
              yukleniyor={yukleniyor}
              basildi={() =>
                neden.trim()
                  ? void (async () => {
                      // Reddedilen iş artık ustaya görünmez; ekranı tazelemek yerine listeye dönülür.
                      setHata(null);
                      setYukleniyor(true);
                      try {
                        await atamayiReddet(talep.id, neden.trim());
                        Uyari.alert("Atama reddedildi", "Operasyon ekibine iletildi.");
                        router.back();
                      } catch (e) {
                        setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");
                        setYukleniyor(false);
                      }
                    })()
                  : setHata("Bir neden yazın.")
              }
            />
            <Dugme ikincil yazi="Vazgeç" basildi={() => ac(null)} />
          </>
        ) : (
          <>
            {hataYazisi}
            <Dugme yazi="İşi kabul et" yukleniyor={yukleniyor} basildi={() => void calistir(() => atamayiKabulEt(talep.id))} />
            <Dugme ikincil yazi="Reddet" basildi={() => ac("reddet")} />
          </>
        )}
      </View>
    );
  }

  switch (talep.status) {
    case "Requested":
      return (
        <View style={styles.kutu}>
          <Text style={styles.baslik}>Keşif sonrası teklif</Text>
          {talep.subscriptionAllowanceName ? (
            <Text style={styles.paket}>Paket kapsamında: {talep.subscriptionAllowanceName}. Paket hakkı içindeki işlem için 0 yazın; ek iş varsa tutarını girin.</Text>
          ) : null}
          {panel === "teklif" ? (
            <>
              <MetinGirdisi etiket="Teklif tutarı (₺, KDV hariç)" value={tutar} onChangeText={setTutar} placeholder="18000" keyboardType="decimal-pad" />
              <MetinGirdisi
                etiket="Not (isteğe bağlı)"
                value={not}
                onChangeText={setNot}
                placeholder="Yapılacak işlemler"
                multiline
                maxLength={2000}
                style={styles.cokSatir}
              />
              <FotografEkle amac="JobLogPhoto" etiket="Tespit fotoğrafları" fotolar={fotolar} degisti={setFotolar} />
              {hataYazisi}
              <Dugme yazi="Teklifi gönder" yukleniyor={yukleniyor} basildi={teklifiGonder} />
              <Dugme ikincil yazi="Vazgeç" basildi={() => ac(null)} />
            </>
          ) : (
            <>
              <Text style={yazi.soluk}>Yerinde inceledikten sonra müşteriye fiyat teklifi verin.</Text>
              <Dugme yazi="Fiyat teklifi ver" basildi={() => ac("teklif")} />
            </>
          )}
        </View>
      );

    case "Quoted":
      return (
        <View style={styles.kutu}>
          <Text style={styles.baslik}>Müşteri onayı bekleniyor</Text>
          <Text style={yazi.soluk}>Teklifiniz müşteriye iletildi. Onay gelince işi başlatabilirsiniz.</Text>
        </View>
      );

    case "Approved":
      return (
        <View style={styles.kutu}>
          <Text style={styles.baslik}>Teklif onaylandı</Text>
          {hataYazisi}
          <Dugme yazi="İşi başlat" yukleniyor={yukleniyor} basildi={() => void calistir(() => isiBaslat(talep.id))} />
        </View>
      );

    case "Started":
      return (
        <>
        <YapilanIsler talep={talep} yenile={yenile} />
        <View style={styles.kutu}>
          <Text style={styles.baslik}>İş devam ediyor</Text>
          {panel === "gunluk" ? (
            <>
              <MetinGirdisi
                etiket="İlerleme notu"
                value={metin}
                onChangeText={setMetin}
                placeholder="Karina raspası tamamlandı…"
                multiline
                maxLength={2000}
                style={styles.cokSatir}
              />
              <FotografEkle amac="JobLogPhoto" etiket="Fotoğraflar" fotolar={fotolar} degisti={setFotolar} />
              <TercihSatiri baslik="Yalnız ekip görsün" aciklama="Açıksa müşteri bu notu görmez." deger={dahili} degisti={setDahili} />
              {hataYazisi}
              <Dugme yazi="Notu ekle" yukleniyor={yukleniyor} basildi={gunlukGonder} />
              <Dugme ikincil yazi="Vazgeç" basildi={() => ac(null)} />
            </>
          ) : panel === "tamamla" ? (
            <>
              <MetinGirdisi
                etiket="Yapılan iş özeti *"
                value={ozet}
                onChangeText={setOzet}
                placeholder="Şaft keçesi ve rulman değiştirildi."
                multiline
                maxLength={2000}
                style={styles.cokSatir}
              />
              <MetinGirdisi
                etiket="Kullanılan parçalar (her satıra bir parça)"
                value={parcalar}
                onChangeText={setParcalar}
                placeholder={"Şaft keçesi\nRulman 6205"}
                multiline
                style={styles.cokSatir}
              />
              <MetinGirdisi
                etiket="Öneriler (isteğe bağlı)"
                value={oneriler}
                onChangeText={setOneriler}
                placeholder="Kaplin 100 saat içinde kontrol edilmeli."
                multiline
                maxLength={1000}
                style={styles.cokSatir}
              />
              <MetinGirdisi etiket="Motor saati (isteğe bağlı)" value={motorSaati} onChangeText={setMotorSaati} placeholder="1250" keyboardType="number-pad" />
              <FotografEkle amac="JobLogPhoto" etiket="Bitiş fotoğrafları" fotolar={fotolar} degisti={setFotolar} />
              {hataYazisi}
              <Dugme yazi="İşi tamamla" yukleniyor={yukleniyor} basildi={tamamla} />
              <Dugme ikincil yazi="Vazgeç" basildi={() => ac(null)} />
            </>
          ) : (
            <>
              <Dugme ikincil yazi="İlerleme notu / fotoğraf ekle" basildi={() => ac("gunluk")} />
              <Dugme
                yazi="İşi tamamla"
                basildi={() => {
                  if (!ozet.trim() && talep.workItems?.length) setOzet(talep.workItems.map((w) => w.text).join(". "));
                  ac("tamamla");
                }}
              />
            </>
          )}
        </View>
        </>
      );

    default:
      return null;
  }
}

// İş sürerken ustanın madde madde eklediği "Yapılan işler" (müşteri anlık görür, tamamlanınca karneye geçer).
function YapilanIsler({ talep, yenile }: { talep: TalepDetayi; yenile: () => void }) {
  const [madde, setMadde] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const ekle = async () => {
    if (!madde.trim()) return;
    setYukleniyor(true);
    setHata(null);
    try {
      await yapilanIsEkle(talep.id, madde.trim());
      setMadde("");
      yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Eklenemedi.");
    } finally {
      setYukleniyor(false);
    }
  };
  return (
    <View style={styles.kutu}>
      <Text style={styles.baslik}>Yapılan işler</Text>
      <Text style={yazi.soluk}>Her adımı kısa bir madde olarak ekleyin. Telefon klavyesindeki mikrofonla sesli de yazabilirsiniz.</Text>
      {(talep.workItems ?? []).map((w) => (
        <View key={w.id} style={styles.madde}>
          <Text style={{ color: renk.basari, fontWeight: "800" }}>✓</Text>
          <Text style={[yazi.govde, { flex: 1 }]}>{w.text}</Text>
        </View>
      ))}
      <MetinGirdisi etiket="Yeni madde" value={madde} onChangeText={setMadde} placeholder="Pompa söküldü; impeller hasarlı" maxLength={300} onSubmitEditing={ekle} />
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme yazi="Yapılanlara ekle" basildi={ekle} yukleniyor={yukleniyor} pasif={!madde.trim()} />
    </View>
  );
}

const styles = StyleSheet.create({
  madde: { flexDirection: "row", gap: bosluk.sm, alignItems: "flex-start", backgroundColor: renk.arkaplan, borderRadius: yaricap.sm, padding: bosluk.md },
  paket: { color: renk.birincil, fontWeight: "700", backgroundColor: renk.birincilAcik, padding: bosluk.sm, borderRadius: yaricap.sm, overflow: "hidden" },
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 2,
    borderColor: renk.birincil,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  baslik: { fontSize: 17, fontWeight: "800", color: renk.metin },
  hata: { color: renk.hata, fontWeight: "600" },
  cokSatir: { height: 100, paddingTop: bosluk.md, textAlignVertical: "top" },
});
