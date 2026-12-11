import { ReactNode, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { DalgaDeseni } from "@/components/DalgaDeseni";
import { bosluk, renk } from "@/theme";

type Props = {
  children: ReactNode;
  kaydirilabilir?: boolean;
  yenile?: () => void; // verilirse ekran aşağı çekilerek yenilenir
  koyu?: boolean; // antrasit zemin + dalga deseni (giriş ekranları)
};

// Her ekranın dış kabuğu: güvenli alan + kum rengi zemin (koyu=true ise antrasit).
// Klavye açılınca odaktaki alan görünür kalır; boş yere dokununca klavye kapanır.
export function Ekran({ children, kaydirilabilir = true, yenile, koyu }: Props) {
  const [yenileniyor, setYenileniyor] = useState(false);

  const cek = () => {
    setYenileniyor(true);
    yenile?.();
    setTimeout(() => setYenileniyor(false), 700); // yenileme çağrısı arka planda sürer; döner gösterge kısa tutulur
  };

  return (
    <SafeAreaView style={[styles.kok, koyu && styles.koyu]} edges={["top"]}>
      {koyu ? <DalgaDeseni /> : null}
      {kaydirilabilir ? (
        <ScrollView
          contentContainerStyle={styles.icerik}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={yenile ? <RefreshControl refreshing={yenileniyor} onRefresh={cek} tintColor={renk.birincilParlak} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.icerik}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, backgroundColor: renk.arkaplan },
  koyu: { backgroundColor: renk.birincilKoyu, overflow: "hidden" },
  icerik: { padding: bosluk.lg, paddingBottom: 120, gap: bosluk.lg },
});
