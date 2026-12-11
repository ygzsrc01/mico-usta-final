import { Tabs } from "expo-router";
import { OrtaSekmeDugmesi } from "@/components/SekmeCubugu";
import { sekmeSecenekleri } from "@/components/sekmeSecenekleri";
import { sekmeSimgesi } from "@/components/sekmeSimgesi";

// Usta alt çubuğu: Genel Bakış · Takvim · İşlerim (orta) · Tekneler · Profil
export default function UstaSekmeleri() {
  return (
    <Tabs screenOptions={sekmeSecenekleri}>
      <Tabs.Screen name="genel" options={{ title: "Genel", tabBarIcon: sekmeSimgesi("view-dashboard-outline") }} />
      <Tabs.Screen name="takvim" options={{ title: "Takvim", tabBarIcon: sekmeSimgesi("calendar-month-outline") }} />
      <Tabs.Screen name="islerim" options={{ title: "İşlerim", tabBarButton: OrtaSekmeDugmesi }} />
      <Tabs.Screen name="tekneler" options={{ title: "Tekneler", tabBarIcon: sekmeSimgesi("sail-boat") }} />
      <Tabs.Screen name="profil" options={{ title: "Profil", tabBarIcon: sekmeSimgesi("account-outline") }} />
    </Tabs>
  );
}
