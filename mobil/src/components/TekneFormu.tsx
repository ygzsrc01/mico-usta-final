import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { FotografEkle } from "@/components/FotografEkle";
import { GeriBasligi } from "@/components/GeriBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { MarinaSecici } from "@/components/MarinaSecici";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { TercihSatiri } from "@/components/TercihSatiri";
import type { YuklenenFoto } from "@/lib/api/dosyalar";
import { tekneGuncelle, tekneOlustur, tekneSil } from "@/lib/api/tekneler";
import type { Tekne, TekneGirdisi } from "@/lib/api/tipler";
import { bosluk, renk } from "@/theme";
import { Uyari } from "@/lib/uyari";

// Tekne tipleri (backend ile aynı anahtarlar).
export const TEKNE_TIPLERI: { id: string; ad: string }[] = [
  { id: "Motor Yacht", ad: "Motor yat" },
  { id: "Sailing Yacht", ad: "Yelkenli" },
  { id: "Gulet", ad: "Gulet" },
  { id: "Catamaran", ad: "Katamaran" },
  { id: "Speedboat", ad: "Sürat teknesi" },
  { id: "Fishing Boat", ad: "Balıkçı teknesi" },
  { id: "RIB", ad: "Şişme bot (RIB)" },
  { id: "Other", ad: "Diğer" },
];
export const tekneTipiAdi = (id: string | null | undefined) => TEKNE_TIPLERI.find((t) => t.id === id)?.ad ?? null;

// "12,5" ya da "12.5" → 12.5; boşsa null; sayı değilse NaN.
const sayi = (s: string) => (s.trim() === "" ? null : Number(s.trim().replace(",", ".")));
const metin = (s: string) => (s.trim() === "" ? null : s.trim());

// Tekne ekleme ve düzenleme formu (POST /api/boats, PUT /api/boats/{id}). `baslangic` doluysa düzenleme.
export function TekneFormu({ baslangic }: { baslangic?: Tekne }) {
  const router = useRouter();
  const duzenleme = !!baslangic;

  const [ad, setAd] = useState(baslangic?.name ?? "");
  const [uretici, setUretici] = useState(baslangic?.manufacturer ?? "");
  const [model, setModel] = useState(baslangic?.model ?? "");
  const [yil, setYil] = useState(baslangic?.productionYear ? String(baslangic.productionYear) : "");
  const [boy, setBoy] = useState(baslangic?.lengthInMeters ? String(baslangic.lengthInMeters) : "");
  const [marina, setMarina] = useState<string | null>(baslangic?.homeMarinaId ?? null);
  const [baglama, setBaglama] = useState(baslangic?.berthNumber ?? "");
  const [motorUretici, setMotorUretici] = useState(baslangic?.engineManufacturer ?? "");
  const [motorModel, setMotorModel] = useState(baslangic?.engineModel ?? "");
  const [birincil, setBirincil] = useState(baslangic?.isPrimary ?? false);
  const [tip, setTip] = useState<string | null>(baslangic?.boatType ?? null);
  const [govdeNo, setGovdeNo] = useState(baslangic?.hullNumber ?? "");
  const [kayitLimani, setKayitLimani] = useState(baslangic?.registryPort ?? "");
  // Tek fotoğraf: mevcut fotoğraf varsa önizleme olarak listede gelir, kaldırılırsa kayıttan da silinir.
  const [fotolar, setFotolar] = useState<YuklenenFoto[]>(
    baslangic?.photoAssetId ? [{ assetId: baslangic.photoAssetId, yerelUri: baslangic.thumbnailUrl ?? baslangic.photoUrl ?? "" }] : [],
  );

  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const kaydet = async () => {
    const yilSayi = sayi(yil);
    const boySayi = sayi(boy);
    if (!ad.trim()) return setHata("Teknenin adını girin.");
    if (yilSayi !== null && (!Number.isInteger(yilSayi) || yilSayi < 1900 || yilSayi > new Date().getFullYear() + 1))
      return setHata("Yapım yılı geçerli değil.");
    if (boySayi !== null && (Number.isNaN(boySayi) || boySayi <= 0 || boySayi > 200)) return setHata("Boy geçerli değil (metre).");

    const girdi: TekneGirdisi = {
      name: ad.trim(),
      manufacturer: metin(uretici),
      model: metin(model),
      productionYear: yilSayi,
      lengthInMeters: boySayi,
      homeMarinaId: marina,
      berthNumber: metin(baglama),
      photoAssetId: fotolar[0]?.assetId ?? null,
      isPrimary: birincil,
      engineManufacturer: metin(motorUretici),
      engineModel: metin(motorModel),
      boatType: tip,
      hullNumber: metin(govdeNo),
      registryPort: metin(kayitLimani),
    };

    setHata(null);
    setYukleniyor(true);
    try {
      if (baslangic) await tekneGuncelle(baslangic.id, girdi);
      else await tekneOlustur(girdi);
      router.back();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kaydedilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  const sil = () => {
    if (!baslangic) return;
    Uyari.alert("Tekneyi sil", `${baslangic.name} silinsin mi? Bu işlem geri alınamaz.`, [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          try {
            await tekneSil(baslangic.id);
            router.back();
          } catch (e) {
            setHata(e instanceof Error ? e.message : "Silinemedi.");
          }
        },
      },
    ]);
  };

  return (
    <Ekran>
      <GeriBasligi baslik={duzenleme ? "Tekneyi düzenle" : "Tekne ekle"} />
      <FotografEkle amac="BoatPhoto" etiket="Tekne fotoğrafı" fotolar={fotolar} degisti={setFotolar} enFazla={1} />
      <MetinGirdisi etiket="Tekne adı *" value={ad} onChangeText={setAd} placeholder="Örn. SEREN" maxLength={100} />
      <View style={{ gap: bosluk.xs + 2 }}>
        <Text style={styles.etiket}>TEKNE TİPİ</Text>
        <KategoriCipleri cipler={TEKNE_TIPLERI} secili={tip} sec={setTip} />
      </View>
      <View style={styles.cift}>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Üretici" value={uretici} onChangeText={setUretici} placeholder="Beneteau" />
        </View>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Model" value={model} onChangeText={setModel} placeholder="Oceanis 41.1" />
        </View>
      </View>
      <View style={styles.cift}>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Yapım yılı" value={yil} onChangeText={setYil} placeholder="2018" keyboardType="number-pad" maxLength={4} />
        </View>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Boy (metre)" value={boy} onChangeText={setBoy} placeholder="12,45" keyboardType="decimal-pad" />
        </View>
      </View>
      <View style={styles.cift}>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Gövde no (HIN)" value={govdeNo} onChangeText={setGovdeNo} placeholder="TR-ABC12345" autoCapitalize="characters" maxLength={40} />
        </View>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Kayıt limanı" value={kayitLimani} onChangeText={setKayitLimani} placeholder="İstanbul" maxLength={80} />
        </View>
      </View>
      <MarinaSecici etiket="Marina" deger={marina} degisti={setMarina} />
      <MetinGirdisi etiket="Bağlama yeri" value={baglama} onChangeText={setBaglama} placeholder="D-42" maxLength={40} />
      <View style={styles.cift}>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Motor üreticisi" value={motorUretici} onChangeText={setMotorUretici} placeholder="Volvo Penta" />
        </View>
        <View style={{ flex: 1 }}>
          <MetinGirdisi etiket="Motor modeli" value={motorModel} onChangeText={setMotorModel} placeholder="D2-60" />
        </View>
      </View>
      <TercihSatiri
        baslik="Birincil tekne"
        aciklama="Talep formunda otomatik seçili gelir."
        deger={birincil}
        degisti={setBirincil}
      />

      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme yazi={duzenleme ? "Kaydet" : "Tekneyi ekle"} basildi={kaydet} yukleniyor={yukleniyor} />
      {duzenleme ? <Dugme ikincil yazi="Tekneyi sil" basildi={sil} /> : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  cift: { flexDirection: "row", gap: bosluk.md },
  hata: { color: renk.hata, fontWeight: "600" },
  etiket: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk },
});
