import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { ustaKaydet, yonetimUstalari } from "@/lib/api/yonetici";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yazi } from "@/theme";

const liste = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

// Usta ekle / düzenle (yönetici). Eklenen usta bu telefon numarasıyla SMS koduyla giriş yapar.
export default function UstaFormu() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const ustalar = useVeri(yonetimUstalari);
  const [ad, setAd] = useState("");
  const [tel, setTel] = useState("");
  const [eposta, setEposta] = useState("");
  const [uzmanlik, setUzmanlik] = useState("");
  const [sehir, setSehir] = useState("");
  const [bio, setBio] = useState("");
  const [alanlar, setAlanlar] = useState("");
  const [sertifikalar, setSertifikalar] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [dolduruldu, setDolduruldu] = useState(false);

  useEffect(() => {
    const u = id ? ustalar.veri?.find((x) => x.id === id) : null;
    if (!u || dolduruldu) return;
    setAd(u.fullName ?? "");
    setTel(u.phoneNumber?.replace("+90", "0") ?? "");
    setEposta(u.email ?? "");
    setUzmanlik(u.specialty ?? "");
    setSehir(u.city ?? "");
    setBio(u.bio ?? "");
    setAlanlar(u.expertiseAreas.join(", "));
    setSertifikalar(u.certifications.join(", "));
    setDolduruldu(true);
  }, [id, ustalar.veri, dolduruldu]);

  const kaydet = async () => {
    setHata(null);
    setYukleniyor(true);
    try {
      await ustaKaydet(id ?? null, {
        fullName: ad.trim(),
        phoneNumber: tel.trim(),
        email: eposta.trim() || null,
        specialty: uzmanlik.trim() || null,
        city: sehir.trim() || null,
        bio: bio.trim() || null,
        expertiseAreas: liste(alanlar),
        certifications: liste(sertifikalar),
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
      <GeriBasligi baslik={id ? `${ad || "Usta"} — bilgileri düzenle` : "Yeni usta ekle"} />
      {!id ? <Text style={yazi.soluk}>Usta, girdiğiniz cep telefonuyla uygulamaya SMS koduyla giriş yapar ve kendisine atanan işleri görür.</Text> : null}
      <MetinGirdisi etiket="Ad soyad *" value={ad} onChangeText={setAd} placeholder="Kemal Arslan" maxLength={150} />
      <MetinGirdisi etiket="Telefon *" value={tel} onChangeText={setTel} placeholder="05xx xxx xx xx" keyboardType="phone-pad" />
      <MetinGirdisi etiket="E-posta" value={eposta} onChangeText={setEposta} placeholder="usta@micousta.com" keyboardType="email-address" autoCapitalize="none" />
      <MetinGirdisi etiket="Uzmanlık" value={uzmanlik} onChangeText={setUzmanlik} placeholder="Motor sistemleri" maxLength={100} />
      <MetinGirdisi etiket="Şehir / hizmet bölgesi" value={sehir} onChangeText={setSehir} placeholder="İstanbul" maxLength={80} />
      <MetinGirdisi etiket="Uzmanlık alanları (virgülle)" value={alanlar} onChangeText={setAlanlar} placeholder="Motor sistemleri, Periyodik bakım" />
      <MetinGirdisi etiket="Sertifikalar (virgülle)" value={sertifikalar} onChangeText={setSertifikalar} placeholder="Volvo Penta yetkili teknisyen" />
      <MetinGirdisi etiket="Kısa biyografi" value={bio} onChangeText={setBio} multiline style={styles.cok} maxLength={1000} />
      {hata ? <Text style={{ color: renk.hata, fontWeight: "600" }}>{hata}</Text> : null}
      <Dugme yazi="Kaydet" basildi={kaydet} yukleniyor={yukleniyor} pasif={ad.trim().length < 3 || tel.trim().length < 10} />
    </Ekran>
  );
}

const styles = StyleSheet.create({ cok: { height: 100, paddingTop: bosluk.md, textAlignVertical: "top" } });
