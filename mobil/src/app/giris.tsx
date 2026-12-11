import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { GoogleGirisi, googleGirisiVarMi } from "@/components/GoogleGirisi";
import { Ekran } from "@/components/Ekran";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { useOturum } from "@/context/OturumContext";
import { otpIste } from "@/lib/api/auth";
import { telefonGecerliMi, telefonSade, telefonUyarisi } from "@/lib/telefon";
import { baslikYaziTipi, bosluk, renk } from "@/theme";

// Giriş: telefon numarasına SMS kodu istenir (POST /api/auth/otp/request).
export default function Giris() {
  const router = useRouter();
  const { onizlemeGirisi } = useOturum();
  const [telefon, setTelefon] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const uyari = telefonUyarisi(telefon);

  const kodGonder = async () => {
    if (!telefonGecerliMi(telefon)) {
      setHata("Cep telefonu numaranızı 05XXXXXXXXX biçiminde, 11 hane olarak girin.");
      return;
    }
    setHata(null);
    setYukleniyor(true);
    try {
      const sonuc = await otpIste(telefon);
      router.push({
        pathname: "/dogrulama",
        params: {
          telefon,
          bekle: String(sonuc.resendAfterSeconds),
          // Geliştirme ortamında backend kodu yanıtta da döner; yalnız geliştirme derlemesinde otomatik doldurulur.
          devKod: __DEV__ && sonuc.devCode ? sonuc.devCode : "",
        },
      });
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kod gönderilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  const onizle = (rol: "Customer" | "Technician") => {
    onizlemeGirisi(rol);
    router.replace("/");
  };

  return (
    <Ekran koyu>
      <StatusBar style="light" />
      <View style={styles.ust}>
        <Image source={require("../../assets/images/icon.png")} style={styles.logo} accessibilityLabel="Miço Usta logosu" />
        <Text style={styles.marka}>Miço Usta</Text>
        <Text style={styles.slogan}>Teknenizin dijital karnesi ve bakım ustası.</Text>
        <Text style={styles.soluk}>Telefon numaranızla giriş yapın. Size SMS ile tek kullanımlık bir kod göndereceğiz.</Text>
      </View>

      <MetinGirdisi
        koyu
        etiket="Telefon"
        value={telefon}
        onChangeText={(v) => setTelefon(telefonSade(v))}
        placeholder="05XXXXXXXXX"
        maxLength={14}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
      />
      {uyari ? <Text style={styles.soluk}>{uyari}</Text> : null}
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme yazi="Kod gönder" basildi={kodGonder} yukleniyor={yukleniyor} pasif={!telefonGecerliMi(telefon)} />
      {googleGirisiVarMi ? <GoogleGirisi /> : null}
      <Text style={styles.soluk}>
        Giriş yaparak kişisel verilerinizin{" "}
        <Text style={styles.bag} onPress={() => router.push("/kvkk")} accessibilityRole="link">
          aydınlatma metninde
        </Text>{" "}
        açıklandığı şekilde işleneceğini bilirsiniz.
      </Text>

      {__DEV__ ? (
        <View style={styles.onizleme}>
          <Text style={styles.onizlemeBaslik}>GELİŞTİRME — ÇEVRİMDIŞI ÖNİZLEME</Text>
          <Text style={styles.soluk}>Canlı sisteme bağlanmaz; yalnızca ekranları gezmek içindir.</Text>
          <Dugme ikincil koyu yazi="Tekne sahibi önizlemesi" basildi={() => onizle("Customer")} />
          <Dugme ikincil koyu yazi="Usta önizlemesi" basildi={() => onizle("Technician")} />
        </View>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  ust: { gap: bosluk.sm, marginTop: bosluk.xxl },
  logo: { width: 72, height: 72, borderRadius: 18, borderWidth: 1, borderColor: renk.koyuKenarlik },
  marka: { fontSize: 38, fontFamily: baslikYaziTipi, color: "#FFFFFF" },
  slogan: { fontSize: 16, color: renk.birincilParlak, fontWeight: "600" },
  soluk: { fontSize: 13, color: renk.koyuUzeriSoluk, lineHeight: 19 },
  hata: { color: "#FF9B85", fontWeight: "600" },
  bag: { color: renk.birincilParlak, fontWeight: "700", textDecorationLine: "underline" },
  onizleme: { marginTop: bosluk.xl, gap: bosluk.sm, borderTopWidth: 1, borderTopColor: renk.koyuKenarlik, paddingTop: bosluk.lg },
  onizlemeBaslik: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.koyuUzeriSoluk },
});
