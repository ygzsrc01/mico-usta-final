import { StyleSheet, View } from "react-native";
import { renk } from "@/theme";

type Props = { boyut?: number; halka?: number; renkKodu?: string };

// Koyu alanların köşesine konan ince "sonar / dalga" halkaları (denizcilik dokunuşu).
// Yalnız süsleme: dokunmayı engellemez, ekran okuyucuya görünmez.
export function DalgaDeseni({ boyut = 340, halka = 7, renkKodu = renk.birincilParlak }: Props) {
  const adim = boyut / halka;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <View style={[styles.merkez, { width: boyut, height: boyut, right: -boyut / 2, top: -boyut / 2 }]}>
        {Array.from({ length: halka }, (_, i) => {
          const r = adim * (i + 1);
          return (
            <View
              key={i}
              style={{
                position: "absolute",
                width: r,
                height: r,
                left: (boyut - r) / 2,
                top: (boyut - r) / 2,
                borderRadius: r / 2,
                borderWidth: 1,
                borderColor: renkKodu,
                opacity: 0.22 - i * 0.02,
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  merkez: { position: "absolute" },
});
