import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { bosluk, renk, yaricap } from "@/theme";

type Props = {
  yazi: string;
  basildi: () => void;
  ikincil?: boolean;
  koyu?: boolean; // antrasit zemin üstündeki ikincil düğme
  pasif?: boolean;
  yukleniyor?: boolean;
};

// Ortak düğme: birincil (mercan, ana eylem) ya da ikincil (açık turkuaz); pasifken ve yüklenirken basılamaz.
export function Dugme({ yazi, basildi, ikincil, koyu, pasif, yukleniyor }: Props) {
  const kapali = pasif || yukleniyor;
  return (
    <Pressable
      onPress={basildi}
      disabled={kapali}
      style={({ pressed }) => [styles.dugme, ikincil && styles.ikincil, ikincil && koyu && styles.koyuIkincil, kapali && styles.kapali, pressed && { opacity: 0.8 }]}
    >
      {yukleniyor ? (
        <ActivityIndicator color={ikincil ? renk.birincil : "#fff"} />
      ) : (
        <Text style={[styles.yazi, ikincil && { color: koyu ? renk.birincilParlak : renk.birincil }]}>{yazi}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dugme: {
    backgroundColor: renk.mercan,
    borderRadius: yaricap.md,
    paddingVertical: bosluk.lg,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 54,
  },
  ikincil: { backgroundColor: renk.cipArkaplan },
  koyuIkincil: { backgroundColor: renk.koyuKart, borderWidth: 1, borderColor: renk.koyuKenarlik },
  kapali: { opacity: 0.5 },
  yazi: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
