import { ActivityIndicator, View } from "react-native";
import { renk } from "@/theme";

// Kayıtlı oturum geri yüklenirken gösterilir. Rol korumaları, oturum hazır olmadan yönlendirme yaparsa
// sayfa yenilendiğinde (web) ya da bir bağlantıyla açıldığında kullanıcı hep ana sayfaya düşer.
export function OturumBekleniyor() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: renk.arkaplan }}>
      <ActivityIndicator color={renk.birincil} />
    </View>
  );
}
