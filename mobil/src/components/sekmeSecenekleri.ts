import { renk } from "@/theme";

// Müşteri ve usta alt çubuklarının ortak görünümü: antrasit çubuk, turkuaz seçili sekme.
export const sekmeSecenekleri = {
  headerShown: false,
  tabBarActiveTintColor: renk.birincilParlak,
  tabBarInactiveTintColor: renk.koyuUzeriSoluk,
  tabBarStyle: { backgroundColor: renk.birincilKoyu, borderTopColor: renk.birincilKoyu, height: 72, paddingTop: 6 },
  tabBarLabelStyle: { fontSize: 11, fontWeight: "600" as const },
};
