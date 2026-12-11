import { Fraunces_600SemiBold, useFonts } from "@expo-google-fonts/fraunces";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { OturumBekleniyor } from "@/components/OturumBekleniyor";
import { OturumSaglayici, useOturum } from "@/context/OturumContext";
import { useBildirimYonlendirme } from "@/lib/push";

// Gezinme yapısı, kayıtlı oturum geri yüklendikten sonra kurulur. Böylece sayfa yenilendiğinde (web) ya da
// uygulama bir bağlantıyla açıldığında açılan adres korunur; kullanıcı ana sayfaya atılmaz.
function Gezinme() {
  const { hazir, rol, kullanici } = useOturum();
  // Yeni usta adayı (onay bekliyor / reddedildi) iş ekranları yerine başvuru ekranını görür.
  const ustaBasvuruda = rol === "Technician" && (kullanici?.approvalStatus === "Pending" || kullanici?.approvalStatus === "Rejected");
  const ustaOnayli = rol === "Technician" && !ustaBasvuruda;
  // Başlık yazı tipi: yüklenene kadar (ya da yüklenemezse en fazla ~sistem) bekleme ekranı gösterilir.
  const [yaziTipi, yaziTipiHatasi] = useFonts({ Fraunces_600SemiBold });
  useBildirimYonlendirme(hazir ? rol : null); // push bildirimine dokununca ilgili iş açılır
  if (!hazir || (!yaziTipi && !yaziTipiHatasi)) return <OturumBekleniyor />;
  // Korumalı rotalar: koşul sağlanmayınca ekran gezinme geçmişinden de silinir. Böylece girişten sonra kaydırarak
  // (ya da geri tuşuyla) giriş ekranına, çıkıştan sonra da uygulamanın içine dönülemez.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="kvkk" />
      <Stack.Protected guard={rol === null}>
        <Stack.Screen name="giris" />
        <Stack.Screen name="dogrulama" />
      </Stack.Protected>
      <Stack.Protected guard={rol === "Customer"}>
        <Stack.Screen name="(musteri)" />
      </Stack.Protected>
      <Stack.Protected guard={ustaOnayli}>
        <Stack.Screen name="(usta)" />
      </Stack.Protected>
      <Stack.Protected guard={ustaBasvuruda}>
        <Stack.Screen name="usta-basvuru" />
      </Stack.Protected>
      <Stack.Protected guard={rol === "Admin"}>
        <Stack.Screen name="(yonetici)" />
      </Stack.Protected>
      <Stack.Protected guard={rol !== null}>
        <Stack.Screen name="bildirimler" />
      </Stack.Protected>
    </Stack>
  );
}

export default function KokDuzen() {
  return (
    <OturumSaglayici>
      <StatusBar style="dark" />
      <Gezinme />
    </OturumSaglayici>
  );
}
