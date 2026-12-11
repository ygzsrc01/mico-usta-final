import { Tabs } from "expo-router";
import { OrtaSekmeDugmesi } from "@/components/SekmeCubugu";
import { sekmeSecenekleri } from "@/components/sekmeSecenekleri";
import { sekmeSimgesi } from "@/components/sekmeSimgesi";

// Tekne sahibi alt çubuğu: Özet · Hizmetler · İşlerim (orta) · Teknelerim · Profil
export default function MusteriSekmeleri() {
  return (
    <Tabs screenOptions={sekmeSecenekleri}>
      <Tabs.Screen name="kesfet" options={{ title: "Özet", tabBarIcon: sekmeSimgesi("view-dashboard-outline") }} />
      <Tabs.Screen name="hizmetler" options={{ title: "Hizmetler", tabBarIcon: sekmeSimgesi("view-grid-outline") }} />
      <Tabs.Screen name="islerim" options={{ title: "İşlerim", tabBarButton: OrtaSekmeDugmesi }} />
      <Tabs.Screen name="teknelerim" options={{ title: "Teknelerim", tabBarIcon: sekmeSimgesi("sail-boat") }} />
      <Tabs.Screen name="profil" options={{ title: "Profil", tabBarIcon: sekmeSimgesi("account-outline") }} />
    </Tabs>
  );
}
