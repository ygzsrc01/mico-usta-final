import * as Google from "expo-auth-session/providers/google";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text } from "react-native";
import { Dugme } from "@/components/Dugme";
import { useOturum } from "@/context/OturumContext";
import { googleIleGiris } from "@/lib/api/auth";
import { renk } from "@/theme";

WebBrowser.maybeCompleteAuthSession();

const web = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const android = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const ios = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

// Düğme yalnız Google girişinin çalışabileceği yerde gösterilir: telefonda o platformun istemci kimliği
// tanımlı olmalı ve uygulama Expo Go'da değil, geliştirme derlemesinde çalışmalıdır (Google Expo Go'yu reddeder).
const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const googleGirisiVarMi = Platform.select({
  ios: Boolean(ios) && !expoGo,
  android: Boolean(android) && !expoGo,
  default: Boolean(web),
});

// "Google ile devam et": Google'dan kimlik jetonu (idToken) alınır, backend'e (POST /api/auth/google) gönderilir.
export function GoogleGirisi() {
  const router = useRouter();
  const { girisTamamla } = useOturum();
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [istek, yanit, ac] = Google.useIdTokenAuthRequest({
    clientId: web,
    webClientId: web,
    androidClientId: android,
    iosClientId: ios,
  });

  useEffect(() => {
    if (yanit?.type === "error") {
      setHata("Google girişi tamamlanamadı.");
      return;
    }
    if (yanit?.type !== "success") return;
    const idToken = yanit.params["id_token"];
    if (!idToken) {
      setHata("Google kimlik jetonu alınamadı.");
      return;
    }
    setYukleniyor(true);
    googleIleGiris(idToken)
      .then(async (tokenlar) => {
        await girisTamamla(tokenlar);
        router.replace("/");
      })
      .catch((e) => setHata(e instanceof Error ? e.message : "Google ile giriş başarısız."))
      .finally(() => setYukleniyor(false));
  }, [yanit, girisTamamla, router]);

  return (
    <>
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme ikincil koyu yazi="Google ile devam et" basildi={() => void ac()} yukleniyor={yukleniyor} pasif={!istek} />
    </>
  );
}

const styles = StyleSheet.create({ hata: { color: "#FF9B85", fontWeight: "600" } });
