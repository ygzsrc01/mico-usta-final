import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useOturum } from "@/context/OturumContext";
import { renk } from "@/theme";

// Açılış: kayıtlı oturum denetlenir, sonra rolüne göre doğru akışa yönlendirilir.
export default function Acilis() {
  const { hazir, rol, kullanici } = useOturum();
  if (!hazir) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: renk.arkaplan }}>
        <ActivityIndicator color={renk.birincil} />
      </View>
    );
  }
  if (rol === "Customer") return <Redirect href="/(musteri)/(sekmeler)/kesfet" />;
  // Onay bekleyen ya da reddedilen usta adayı iş ekranlarına değil başvuru ekranına gider (_layout'taki korumayla aynı kural).
  if (rol === "Technician" && (kullanici?.approvalStatus === "Pending" || kullanici?.approvalStatus === "Rejected")) return <Redirect href="/usta-basvuru" />;
  if (rol === "Technician") return <Redirect href="/(usta)/(sekmeler)/genel" />;
  if (rol === "Admin") return <Redirect href="/(yonetici)/(sekmeler)/panel" />;
  return <Redirect href="/giris" />;
}
