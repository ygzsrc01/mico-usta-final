import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useOturum } from "@/context/OturumContext";
import { renk } from "@/theme";

// Açılış: kayıtlı oturum denetlenir, sonra rolüne göre doğru akışa yönlendirilir.
export default function Acilis() {
  const { hazir, rol } = useOturum();
  if (!hazir) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: renk.arkaplan }}>
        <ActivityIndicator color={renk.birincil} />
      </View>
    );
  }
  if (rol === "Customer") return <Redirect href="/(musteri)/(sekmeler)/kesfet" />;
  if (rol === "Technician") return <Redirect href="/(usta)/(sekmeler)/genel" />;
  if (rol === "Admin") return <Redirect href="/(yonetici)/(sekmeler)/panel" />;
  return <Redirect href="/giris" />;
}
