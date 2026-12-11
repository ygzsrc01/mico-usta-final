import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import type { Marina } from "@/lib/api/tipler";
import { renk, yaricap } from "@/theme";

// Telefonda marina haritası (react-native-maps). Tarayıcı sürümü: MarinaHaritasi.web.tsx
// Expo, web derlemesinde .web.tsx dosyasını otomatik seçer; bu dosya yalnız iOS/Android'de kullanılır.
export function MarinaHaritasi({ marinalar }: { marinalar: Marina[] }) {
  const harita = useRef<MapView>(null);

  // Liste değişince (şehir filtresi) haritayı görünen marinalara odakla.
  useEffect(() => {
    if (marinalar.length === 0) return;
    const zamanlayici = setTimeout(() => {
      harita.current?.fitToCoordinates(
        marinalar.map((m) => ({ latitude: m.latitude as number, longitude: m.longitude as number })),
        { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true },
      );
    }, 300);
    return () => clearTimeout(zamanlayici);
  }, [marinalar]);

  return (
    <View style={styles.kutu}>
      <MapView
        ref={harita}
        style={styles.harita}
        initialRegion={{ latitude: 40.95, longitude: 29.1, latitudeDelta: 0.7, longitudeDelta: 0.9 }}
      >
        {marinalar.map((m) => (
          <Marker
            key={m.id}
            coordinate={{ latitude: m.latitude as number, longitude: m.longitude as number }}
            title={m.name}
            description={[m.district, m.city].filter(Boolean).join(", ")}
            pinColor={renk.birincil}
          />
        ))}
      </MapView>
    </View>
  );
}

export const haritaStilleri = StyleSheet.create({
  kutu: { height: 440, borderRadius: yaricap.md, overflow: "hidden", borderWidth: 1, borderColor: renk.kenarlik },
});

const styles = StyleSheet.create({
  kutu: haritaStilleri.kutu,
  harita: { flex: 1 },
});
