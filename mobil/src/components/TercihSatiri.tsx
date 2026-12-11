import { StyleSheet, Switch, Text, View } from "react-native";
import { bosluk, renk, yazi } from "@/theme";

type Props = {
  baslik: string;
  aciklama: string;
  not?: string;
  deger: boolean;
  degisti: (v: boolean) => void;
};

// Başlık + açıklama solda, açma/kapama anahtarı sağda.
export function TercihSatiri({ baslik, aciklama, not, deger, degisti }: Props) {
  return (
    <View style={styles.satir}>
      <View style={styles.metin}>
        <Text style={styles.baslik}>{baslik}</Text>
        <Text style={yazi.soluk}>{aciklama}</Text>
        {not ? <Text style={styles.not}>{not}</Text> : null}
      </View>
      <Switch
        value={deger}
        onValueChange={degisti}
        trackColor={{ true: renk.birincil, false: renk.kenarlik }}
        ios_backgroundColor={renk.kenarlik}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: "row", alignItems: "flex-start", gap: bosluk.md },
  metin: { flex: 1, gap: 2 },
  baslik: { fontSize: 15, fontWeight: "700", color: renk.metin },
  not: { fontSize: 13, fontWeight: "600", color: renk.metin },
});
