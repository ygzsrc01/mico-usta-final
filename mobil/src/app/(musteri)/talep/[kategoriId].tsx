
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { FotografEkle } from "@/components/FotografEkle";
import { GeriBasligi } from "@/components/GeriBasligi";
import { MarinaSecici } from "@/components/MarinaSecici";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { TarihSecici } from "@/components/TarihSecici";
import { VeriDurumu } from "@/components/VeriDurumu";
import type { YuklenenFoto } from "@/lib/api/dosyalar";
import { talepOlustur } from "@/lib/api/talepler";
import { tekneleriGetir } from "@/lib/api/tekneler";
import { gunKodu } from "@/lib/tarih";
import { useKesifBedeli } from "@/lib/useKesifBedeli";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Uyari } from "@/lib/uyari";
import { TercihSatiri } from "@/components/TercihSatiri";
import { tekneAboneligiGetir } from "@/lib/api/abonelik";

// Keşif talebi: tekne, marina, randevu günü ve açıklama.
export default function TalepFormu() {
  const router = useRouter();
  const { kategoriId, ad } = useLocalSearchParams<{
    kategoriId: string;
    ad?: string;
  }>();

  const tekneler = useVeri(tekneleriGetir);
  useOdaktaYenile(tekneler.yenile); // düzenleme / tekne ekleme ekranından dönünce güncel veri
  const { gercek: gercekBedel } = useKesifBedeli();

  const yarin = new Date();
  yarin.setDate(yarin.getDate() + 1);

  const [tekneId, setTekneId] = useState<string | null>(null);
  const [marinaId, setMarinaId] = useState<string | null>(null);
  const [gun, setGun] = useState<string>(gunKodu(yarin));
  const [konum, setKonum] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [fotolar, setFotolar] = useState<YuklenenFoto[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [paketten, setPaketten] = useState(true);

  // Seçili teknenin aboneliğinde bu kategoride kalan hak varsa "Paket hakkımdan kullan" sunulur.
  const abonelik = useVeri(useCallback(() => (tekneId ? tekneAboneligiGetir(tekneId) : Promise.resolve(null)), [tekneId]));
  const hak = abonelik.veri?.allowances.find((h) => h.serviceCategoryId === kategoriId && (h.isUnlimited || (h.remaining ?? 0) > 0)) ?? null;
  const paketKullan = !!hak && paketten;

  const sec = (id: string, marina: string | null) => {
    setTekneId(id);
    setMarinaId(marina);
  };

  // Birincil tekne veya tek kayıtlı tekne otomatik seçilir.
  useEffect(() => {
    const liste = tekneler.veri;
    if (!liste || tekneId) return;

    const ilk =
      liste.find((t) => t.isPrimary) ??
      (liste.length === 1 ? liste[0] : undefined);

    if (ilk) sec(ilk.id, ilk.homeMarinaId);
  }, [tekneler.veri, tekneId]);

  const odemeGerekli = gercekBedel !== null && gercekBedel > 0;

  const gonder = async () => {
    if (!kategoriId) return setHata("Kategori bulunamadı.");
    if (!tekneId) return setHata("Bir tekne seçin.");
    if (!marinaId) return setHata("Marinayı seçin.");

    setHata(null);
    setYukleniyor(true);

    try {
      await talepOlustur({
        serviceCategoryId: kategoriId,
        boatId: tekneId,
        marinaId,
        appointmentDate: gun,
        appointmentSlot: null,
        locationNote: konum.trim() || null,
        customerNote: aciklama.trim() || null,
        isPriority: false,
        attachmentAssetIds: fotolar.map((f) => f.assetId),
        useSubscription: paketKullan,
      });

      Uyari.alert(
        "Talebiniz alındı",
        "Usta ataması yapıldığında bildirim alacaksınız. Talebi İşlerim'den takip edebilirsiniz.",
        [
          {
            text: "Tamam",
            onPress: () =>
              router.replace("/(musteri)/(sekmeler)/islerim"),
          },
        ],
      );
    } catch (e) {
      setHata(
        e instanceof Error ? e.message : "Talep oluşturulamadı.",
      );
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Ekran>
      <GeriBasligi baslik="Keşif talebi" />

      {ad ? <Text style={yazi.soluk}>Kategori: {ad}</Text> : null}

      <Text style={styles.bolum}>TEKNE</Text>

      <VeriDurumu
        yukleniyor={tekneler.yukleniyor && !tekneler.veri}
        hata={tekneler.hata}
        yenile={tekneler.yenile}
      />

      {tekneler.veri && tekneler.veri.length === 0 ? (
        <View style={styles.bos}>
          <Text style={yazi.govde}>
            Talep oluşturmak için önce bir tekne tanımlayın.
          </Text>
          <Dugme
            yazi="Tekne ekle"
            basildi={() => router.push("/(musteri)/tekne/yeni")}
          />
        </View>
      ) : (
        (tekneler.veri ?? []).map((t) => {
          const secili = t.id === tekneId;

          return (
            <Pressable
              key={t.id}
              onPress={() => sec(t.id, t.homeMarinaId)}
              style={[
                styles.tekne,
                secili && styles.seciliTekne,
              ]}
            >
              <MaterialCommunityIcons
                name={
                  secili ? "radiobox-marked" : "radiobox-blank"
                }
                size={22}
                color={secili ? renk.birincil : renk.metinSoluk}
              />

              <View style={{ flex: 1 }}>
                <Text style={styles.tekneAd}>{t.name}</Text>
                <Text style={yazi.soluk}>
                  {[
                    t.manufacturer,
                    t.model,
                    t.homeMarinaName,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Ayrıntı yok"}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}

      <MarinaSecici
        etiket="Marina"
        deger={marinaId}
        degisti={setMarinaId}
        zorunlu
      />

      <Text style={styles.bolum}>RANDEVU GÜNÜ</Text>

      <TarihSecici secili={gun} sec={setGun} />

      <MetinGirdisi
        etiket="Konum notu (isteğe bağlı)"
        value={konum}
        onChangeText={setKonum}
        placeholder="D-42, iskelenin sonu"
        maxLength={400}
      />

      <MetinGirdisi
        etiket="Açıklama (isteğe bağlı)"
        value={aciklama}
        onChangeText={setAciklama}
        placeholder="Sorunu kısaca anlatın"
        multiline
        maxLength={2000}
        style={{
          height: 110,
          paddingTop: bosluk.md,
          textAlignVertical: "top",
        }}
      />

      <FotografEkle
        amac="RequestAttachment"
        etiket="Arıza fotoğrafları (isteğe bağlı)"
        fotolar={fotolar}
        degisti={setFotolar}
      />

      {hak && abonelik.veri ? (
        <TercihSatiri
          baslik="Paket hakkımdan kullan"
          aciklama={`${abonelik.veri.plan.name} · ${hak.name}: ${hak.isUnlimited ? "sınırsız" : `${hak.remaining} hak kaldı`}. Paket kapsamındaki işlerde ödeme alınmaz.`}
          deger={paketten}
          degisti={setPaketten}
        />
      ) : null}

      {gercekBedel === 0 ? (
        <Text style={yazi.soluk}>
          Keşif ücretsizdir. Usta gelip yerinde inceler; yapılacak
          işlemler için size ayrıca teklif oluşturulur.
        </Text>
      ) : null}

      {odemeGerekli ? (
        <Text style={styles.uyari}>
          Bu talep için keşif bedeli alınıyor ve kart ödemesi mobil
          uygulamada henüz desteklenmiyor. Lütfen talebi web
          sitesinden oluşturun.
        </Text>
      ) : null}

      {hata ? <Text style={styles.hata}>{hata}</Text> : null}

      <Dugme
        yazi="Talebi gönder"
        basildi={gonder}
        yukleniyor={yukleniyor}
        pasif={odemeGerekli || !tekneId || !marinaId}
      />
    </Ekran>
  );
}

const styles = StyleSheet.create({
  bolum: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: renk.metinSoluk,
  },
  bos: {
    gap: bosluk.md,
  },
  tekne: {
    flexDirection: "row",
    alignItems: "center",
    gap: bosluk.md,
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
  },
  seciliTekne: {
    borderColor: renk.birincil,
    borderWidth: 2,
  },
  tekneAd: {
    fontSize: 16,
    fontWeight: "700",
    color: renk.metin,
  },
  hata: {
    color: renk.hata,
    fontWeight: "600",
  },
  uyari: {
    color: renk.vurgu,
    fontWeight: "700",
    fontSize: 14,
  },
});

