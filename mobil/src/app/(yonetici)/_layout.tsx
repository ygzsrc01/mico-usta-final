import { Redirect, Stack } from "expo-router";
import { OturumBekleniyor } from "@/components/OturumBekleniyor";
import { useOturum } from "@/context/OturumContext";

// Yönetici (operasyon) akışının kökü: yalnız Admin rolü girer.
export default function YoneticiDuzeni() {
  const { hazir, rol } = useOturum();
  if (!hazir) return <OturumBekleniyor />;
  if (rol !== "Admin") return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
