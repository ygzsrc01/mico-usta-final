import { StyleSheet, Text } from "react-native";
import type { TalepDurumu } from "@/lib/api/tipler";
import { durumEtiketi, durumRengi } from "@/lib/talepDurumu";
import { bosluk, yaricap } from "@/theme";

// Talep durumunu renkli küçük etiket olarak gösterir (açık zemin + koyu yazı).
export function DurumRozeti({ durum, yazi }: { durum: TalepDurumu; yazi?: string }) {
  const renk = durumRengi[durum];
  return (
    <Text style={[styles.rozet, { color: renk, borderColor: `${renk}40`, backgroundColor: `${renk}14` }]}>{yazi ?? durumEtiketi[durum]}</Text>
  );
}

// "Acil" (öncelikli talep) etiketi.
export function AcilRozeti() {
  return <Text style={[styles.rozet, { color: "#B42318", borderColor: "#B4231840", backgroundColor: "#B4231814" }]}>Acil</Text>;
}

const styles = StyleSheet.create({
  rozet: {
    alignSelf: "flex-start",
    fontSize: 12,
    fontWeight: "700",
    borderWidth: 1,
    borderRadius: yaricap.tam,
    paddingHorizontal: bosluk.sm + 2,
    paddingVertical: 3,
    overflow: "hidden",
  },
});
