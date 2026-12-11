import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { useOturum } from "@/context/OturumContext";
import { SifreGirdisi } from "@/components/SifreGirdisi";
import { kayitDogrula, otpDogrula, otpIste, sifreSifirla, type GirisRolu } from "@/lib/api/auth";
import { SIFRE_KURALI, sifreGecerliMi } from "@/lib/sifre";
import { StatusBar } from "expo-status-bar";
import { renk } from "@/theme";

// SMS kodu doğrulama. mod: "kayit" (kod doğrulanınca hesap açılır), "sifre" (kod + yeni şifre), yoksa eski kodla giriş.
// Başarılıysa oturum açılır, rolüne göre akışa gidilir.
export default function Dogrulama() {
  const router = useRouter();
  const { girisTamamla } = useOturum();
  const { telefon, bekle, devKod, rol, mod } = useLocalSearchParams<{ telefon: string; bekle?: string; devKod?: string; rol?: GirisRolu; mod?: "kayit" | "sifre" }>();
  const [yeniSifre, setYeniSifre] = useState("");
  const [yeniSifre2, setYeniSifre2] = useState("");

  const [kod, setKod] = useState(devKod ?? "");
  const [gelistirme, setGelistirme] = useState(Boolean(devKod));
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [saniye, setSaniye] = useState(Number(bekle) || 60);

  // "Tekrar gönder" için geri sayım.
  useEffect(() => {
    if (saniye <= 0) return;
    const zamanlayici = setTimeout(() => setSaniye((s) => s - 1), 1000);
    return () => clearTimeout(zamanlayici);
  }, [saniye]);

  const dogrula = async () => {
    setHata(null);
    if (mod === "sifre") {
      if (!sifreGecerliMi(yeniSifre)) return setHata(SIFRE_KURALI);
      if (yeniSifre !== yeniSifre2) return setHata("Şifreler aynı değil.");
    }
    setYukleniyor(true);
    try {
      const tokenlar =
        mod === "kayit" ? await kayitDogrula(telefon, kod) : mod === "sifre" ? await sifreSifirla(telefon, kod, yeniSifre) : await otpDogrula(telefon, kod, rol);
      await girisTamamla(tokenlar);
      router.replace("/");
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kod doğrulanamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  const tekrarGonder = async () => {
    setHata(null);
    try {
      const sonuc = await otpIste(telefon);
      setSaniye(sonuc.resendAfterSeconds);
      if (__DEV__ && sonuc.devCode) {
        setKod(sonuc.devCode);
        setGelistirme(true);
      }
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kod gönderilemedi.");
    }
  };

  const eylem = mod === "kayit" ? "Kaydı tamamla" : mod === "sifre" ? "Şifreyi kaydet" : "Giriş yap";

  return (
    <Ekran koyu>
      <StatusBar style="light" />
      <GeriBasligi koyu baslik={mod === "sifre" ? "Yeni şifre belirleyin" : "Numaranızı doğrulayın"} />
      <Text style={styles.soluk}>
        {gelistirme
          ? `Geliştirme modu: SMS gönderilmez, kod aşağıya otomatik yazıldı. “${eylem}” düğmesine dokunun.`
          : `${telefon} numarasına gönderilen kodu girin.`}
      </Text>

      <MetinGirdisi
        koyu
        etiket="Doğrulama kodu"
        value={kod}
        onChangeText={(v) => setKod(v.replace(/\D/g, "").slice(0, 6))}
        placeholder="123456"
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={6}
      />
      {mod === "sifre" ? (
        <>
          <SifreGirdisi koyu etiket="Yeni şifre" value={yeniSifre} onChangeText={setYeniSifre} placeholder="En az 8 karakter" />
          <SifreGirdisi koyu etiket="Yeni şifre (tekrar)" value={yeniSifre2} onChangeText={setYeniSifre2} placeholder="Şifrenizi tekrar yazın" />
          <Text style={styles.soluk}>{SIFRE_KURALI}</Text>
        </>
      ) : null}
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme yazi={eylem} basildi={dogrula} yukleniyor={yukleniyor} pasif={kod.length !== 6} />
      <Dugme
        ikincil
        koyu
        yazi={saniye > 0 ? `Tekrar gönder (${saniye} sn)` : "Kodu tekrar gönder"}
        basildi={tekrarGonder}
        pasif={saniye > 0}
      />
    </Ekran>
  );
}

const styles = StyleSheet.create({
  hata: { color: "#FF9B85", fontWeight: "600" },
  soluk: { fontSize: 13, color: renk.koyuUzeriSoluk },
});
