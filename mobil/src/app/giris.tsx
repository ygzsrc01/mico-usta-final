import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { GoogleGirisi, googleGirisiVarMi } from "@/components/GoogleGirisi";
import { Ekran } from "@/components/Ekran";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { SifreGirdisi } from "@/components/SifreGirdisi";
import { useOturum } from "@/context/OturumContext";
import { ApiHatasi } from "@/lib/api/client";
import { kayitOl, otpIste, sifreyleGiris, type GirisRolu } from "@/lib/api/auth";
import { epostaGecerliMi, kalanSure, SIFRE_KURALI, sifreGecerliMi } from "@/lib/sifre";
import { telefonGecerliMi, telefonSade, telefonUyarisi } from "@/lib/telefon";
import { baslikYaziTipi, bosluk, renk } from "@/theme";

// Giriş: önce rol (tekne sahibi / usta / yönetici), sonra telefon + şifre ile giriş ya da kayıt.
// Kayıt: tüm bilgiler tek formda girilir, numara SMS koduyla doğrulanınca hesap açılır.
export default function Giris() {
  const router = useRouter();
  const { girisTamamla } = useOturum();
  const [rol, setRol] = useState<GirisRolu | null>(null);
  const [mod, setMod] = useState<"giris" | "kayit">("giris");
  const [telefon, setTelefon] = useState("");
  const [sifre, setSifre] = useState("");
  const [ad, setAd] = useState("");
  const [eposta, setEposta] = useState("");
  const [sifre2, setSifre2] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [kilit, setKilit] = useState(0); // 5 yanlış şifreden sonra kalan saniye

  const uyari = telefonUyarisi(telefon);
  const rolAdi = rol === "Technician" ? "Usta" : rol === "Admin" ? "Yönetici" : "Tekne sahibi";

  useEffect(() => {
    if (kilit <= 0) return;
    const z = setTimeout(() => setKilit((k) => k - 1), 1000);
    return () => clearTimeout(z);
  }, [kilit]);

  const geriDon = () => {
    setRol(null);
    setMod("giris");
    setHata(null);
    setSifre("");
    setSifre2("");
  };

  const girisYap = async () => {
    if (!telefonGecerliMi(telefon)) return setHata("Cep telefonu numaranızı 05XXXXXXXXX biçiminde, 11 hane olarak girin.");
    if (!sifre) return setHata("Şifrenizi girin.");
    setHata(null);
    setYukleniyor(true);
    try {
      const t = await sifreyleGiris(telefon, sifre, rol ?? undefined);
      await girisTamamla(t);
      router.replace("/");
    } catch (e) {
      if (e instanceof ApiHatasi && e.ek.retryAfterSeconds) setKilit(e.ek.retryAfterSeconds);
      setHata(e instanceof Error ? e.message : "Giriş yapılamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  const kayitOlustur = async () => {
    if (ad.trim().split(/\s+/).length < 2) return setHata("Ad ve soyadınızı yazın.");
    if (!telefonGecerliMi(telefon)) return setHata("Cep telefonu numaranızı 05XXXXXXXXX biçiminde, 11 hane olarak girin.");
    if (eposta.trim() && !epostaGecerliMi(eposta.trim())) return setHata("E-posta adresi geçersiz.");
    if (!sifreGecerliMi(sifre)) return setHata(SIFRE_KURALI);
    if (sifre !== sifre2) return setHata("Şifreler aynı değil.");
    setHata(null);
    setYukleniyor(true);
    try {
      const sonuc = await kayitOl({ role: rol === "Technician" ? "Technician" : "Customer", fullName: ad.trim(), phone: telefon, email: eposta.trim(), password: sifre });
      router.push({
        pathname: "/dogrulama",
        params: { telefon, rol, mod: "kayit", bekle: String(sonuc.resendAfterSeconds), devKod: __DEV__ && sonuc.devCode ? sonuc.devCode : "" },
      });
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kayıt başlatılamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  // "Şifremi unuttum" (şifresi henüz olmayan eski hesaplar da buradan şifre belirler): SMS kodu → yeni şifre.
  const sifremiUnuttum = async () => {
    if (!telefonGecerliMi(telefon)) return setHata("Önce cep telefonu numaranızı 05XXXXXXXXX biçiminde girin.");
    setHata(null);
    setYukleniyor(true);
    try {
      const sonuc = await otpIste(telefon);
      router.push({
        pathname: "/dogrulama",
        params: { telefon, rol, mod: "sifre", bekle: String(sonuc.resendAfterSeconds), devKod: __DEV__ && sonuc.devCode ? sonuc.devCode : "" },
      });
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kod gönderilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  const kvkk = (
    <Text style={styles.soluk}>
      Devam ederek kişisel verilerinizin{" "}
      <Text style={styles.bag} onPress={() => router.push("/kvkk")} accessibilityRole="link">
        aydınlatma metninde
      </Text>{" "}
      açıklandığı şekilde işleneceğini bilirsiniz.
    </Text>
  );

  const telefonAlani = (
    <>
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
    </>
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
          <Text style={styles.soluk}>Nasıl devam etmek istersiniz?</Text>
          <Dugme yazi="Tekne sahibi" basildi={() => setRol("Customer")} />
          <Dugme ikincil koyu yazi="Usta" basildi={() => setRol("Technician")} />
          <Text style={styles.yoneticiBag} onPress={() => setRol("Admin")} accessibilityRole="link">
            Yönetici girişi
          </Text>
          {kvkk}
        </>
      ) : (
        <>
          <View style={styles.rolSatiri}>
            <Pressable onPress={geriDon} style={styles.geri} hitSlop={12} accessibilityRole="button" accessibilityLabel="Geri dön, rolü değiştir">
              <MaterialCommunityIcons name="chevron-left" size={26} color="#FFFFFF" />
              <Text style={styles.geriYazi}>Geri</Text>
            </Pressable>
            <Text style={styles.rolAdi}>{rolAdi}</Text>
          </View>

          {rol !== "Admin" ? (
            <View style={styles.sekmeler}>
              {(["giris", "kayit"] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => {
                    setMod(m);
                    setHata(null);
                  }}
                  style={[styles.sekme, mod === m && styles.aktifSekme]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: mod === m }}
                >
                  <Text style={[styles.sekmeYazi, mod === m && { color: "#FFFFFF" }]}>{m === "giris" ? "Giriş yap" : "Kayıt ol"}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {mod === "giris" ? (
            <>
              <Text style={styles.soluk}>Telefon numaranız ve şifrenizle giriş yapın.</Text>
              {telefonAlani}
              <SifreGirdisi koyu etiket="Şifre" value={sifre} onChangeText={setSifre} placeholder="Şifreniz" />
              {hata ? <Text style={styles.hata}>{hata}</Text> : null}
              {kilit > 0 ? <Text style={styles.kilit}>Tekrar deneyebilirsiniz: {kalanSure(kilit)}</Text> : null}
              <Dugme yazi="Giriş yap" basildi={girisYap} yukleniyor={yukleniyor} pasif={kilit > 0 || !telefonGecerliMi(telefon) || !sifre} />
              <Text style={styles.yoneticiBag} onPress={sifremiUnuttum} accessibilityRole="link">
                Şifremi unuttum
              </Text>
              {rol === "Customer" && googleGirisiVarMi ? <GoogleGirisi /> : null}
            </>
          ) : (
            <>
              <Text style={styles.soluk}>
                {rol === "Technician"
                  ? "Bilgilerinizi girin; numaranızı SMS koduyla doğruladıktan sonra hesabınız açılır ve usta başvuru formu gelir."
                  : "Bilgilerinizi girin; numaranızı SMS koduyla doğruladıktan sonra hesabınız açılır."}
              </Text>
              <MetinGirdisi koyu etiket="Ad soyad" value={ad} onChangeText={setAd} placeholder="Ad Soyad" autoCapitalize="words" autoComplete="name" />
              {telefonAlani}
              <MetinGirdisi
                koyu
                etiket="E-posta (isteğe bağlı)"
                value={eposta}
                onChangeText={setEposta}
                placeholder="ornek@eposta.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
              <SifreGirdisi koyu etiket="Şifre" value={sifre} onChangeText={setSifre} placeholder="En az 8 karakter" />
              <SifreGirdisi koyu etiket="Şifre (tekrar)" value={sifre2} onChangeText={setSifre2} placeholder="Şifrenizi tekrar yazın" />
              <Text style={styles.soluk}>{SIFRE_KURALI}</Text>
              {hata ? <Text style={styles.hata}>{hata}</Text> : null}
              <Dugme yazi="Devam et" basildi={kayitOlustur} yukleniyor={yukleniyor} />
            </>
          )}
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
  kilit: { color: renk.koyuUzeriSoluk, fontSize: 12 },
  bag: { color: renk.birincilParlak, fontWeight: "700", textDecorationLine: "underline" },
  rolSatiri: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: bosluk.sm },
  rolAdi: { fontSize: 18, fontWeight: "700", color: "#FFFFFF" },
  geri: { flexDirection: "row", alignItems: "center", paddingVertical: bosluk.xs, paddingRight: bosluk.sm, marginLeft: -6 },
  geriYazi: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
  yoneticiBag: { color: renk.koyuUzeriSoluk, fontSize: 13, textAlign: "center", textDecorationLine: "underline", paddingVertical: bosluk.sm },
  sekmeler: { flexDirection: "row", backgroundColor: renk.koyuKart, borderRadius: 14, padding: 4 },
  sekme: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 11 },
  aktifSekme: { backgroundColor: renk.birincil },
  sekmeYazi: { fontSize: 15, fontWeight: "700", color: renk.koyuUzeriSoluk },
});
