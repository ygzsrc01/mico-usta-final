import { Redirect, Stack } from "expo-router";
import { OturumBekleniyor } from "@/components/OturumBekleniyor";
import { useOturum } from "@/context/OturumContext";

// Usta akışının kökü: yetki kontrolü burada, alt çubuk (sekmeler) ve iş detayı bunun içinde.
export default function UstaDuzeni() {
  const { hazir, rol } = useOturum();
  if (!hazir) return <OturumBekleniyor />;
  if (rol !== "Technician") return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
