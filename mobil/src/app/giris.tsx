import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Image } from "expo-image";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { GoogleGirisi, googleGirisiVarMi } from "@/components/GoogleGirisi";
import { Ekran } from "@/components/Ekran";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { otpIste, type GirisRolu } from "@/lib/api/auth";
import { telefonGecerliMi, telefonSade, telefonUyarisi } from "@/lib/telefon";
import { baslikYaziTipi, bosluk, renk } from "@/theme";

// Giriş: telefon numarasına SMS kodu istenir (POST /api/auth/otp/request).
export default function Giris() {
  const router = useRouter();
  // Önce rol seçilir (tekne sahibi / usta), sonra numara girilir.
  const [rol, setRol] = useState<GirisRolu | null>(null);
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
          rol,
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

  const rolAdi = rol === "Technician" ? "Usta girişi" : rol === "Admin" ? "Yönetici girişi" : "Tekne sahibi girişi";

  const kvkk = (
    <Text style={styles.soluk}>
      Giriş yaparak kişisel verilerinizin{" "}
      <Text style={styles.bag} onPress={() => router.push("/kvkk")} accessibilityRole="link">
        aydınlatma metninde
      </Text>{" "}
      açıklandığı şekilde işleneceğini bilirsiniz.
    </Text>
  );

  return (
    <Ekran koyu>
      <StatusBar style="light" />
      <View style={styles.ust}>
        <Image source={require("../../assets/images/icon.png")} style={styles.logo} accessibilityLabel="Miço Usta logosu" />
        <Text style={styles.marka}>Miço Usta</Text>
        <Text style={styles.slogan}>Teknenizin dijital karnesi ve bakım ustası.</Text>
      </View>

      {rol === null ? (
        <>
          <Text style={styles.soluk}>Nasıl giriş yapmak istersiniz?</Text>
          <Dugme yazi="Tekne sahibiyim" basildi={() => setRol("Customer")} />
          <Dugme ikincil koyu yazi="Ustayım" basildi={() => setRol("Technician")} />
          <Text style={styles.yoneticiBag} onPress={() => setRol("Admin")} accessibilityRole="link">
            Yönetici girişi
          </Text>
          {kvkk}
        </>
      ) : (
        <>
          <View style={styles.rolSatiri}>
            <Pressable
              onPress={() => {
                setRol(null);
                setHata(null);
              }}
              style={styles.geri}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Geri dön, rolü değiştir"
            >
              <MaterialCommunityIcons name="chevron-left" size={26} color="#FFFFFF" />
              <Text style={styles.geriYazi}>Geri</Text>
            </Pressable>
            <Text style={styles.rolAdi}>{rolAdi}</Text>
          </View>
          <Text style={styles.soluk}>
            Telefon numaranızla giriş yapın. Size SMS ile tek kullanımlık bir kod göndereceğiz.
            {rol === "Technician" ? " Usta olarak ilk kez giriyorsanız numaranızı yazın; ardından kısa bir başvuru formu açılır." : ""}
          </Text>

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
          {rol === "Customer" && googleGirisiVarMi ? <GoogleGirisi /> : null}
          {kvkk}
        </>
      )}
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
  rolSatiri: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: bosluk.sm },
  rolAdi: { fontSize: 18, fontWeight: "700", color: "#FFFFFF" },
  geri: { flexDirection: "row", alignItems: "center", paddingVertical: bosluk.xs, paddingRight: bosluk.sm, marginLeft: -6 },
  geriYazi: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
  yoneticiBag: { color: renk.koyuUzeriSoluk, fontSize: 13, textAlign: "center", textDecorationLine: "underline", paddingVertical: bosluk.sm },
});
