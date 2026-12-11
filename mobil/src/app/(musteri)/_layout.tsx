import { Redirect, Stack } from "expo-router";
import { OturumBekleniyor } from "@/components/OturumBekleniyor";
import { useOturum } from "@/context/OturumContext";

// Tekne sahibi akışının kökü: yetki kontrolü burada, alt çubuk (sekmeler) ve
// ayrıntı ekranları (hizmet, abonelik) bunun içinde.
export default function MusteriDuzeni() {
  const { hazir, rol } = useOturum();
  if (!hazir) return <OturumBekleniyor />;
  if (rol !== "Customer") return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
