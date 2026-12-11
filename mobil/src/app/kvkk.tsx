import { StyleSheet, Text, View } from "react-native";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { KVKK_BASLIK, KVKK_BOLUMLER, KVKK_GUNCELLEME_TARIHI } from "@/lib/kvkk";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// KVKK aydınlatma metni. Girişten önce (giriş ekranındaki bağlantı) ve sonra (Profil) açılabilir.
export default function KvkkEkrani() {
  return (
    <Ekran>
      <GeriBasligi baslik="Aydınlatma metni" />
      <Text style={yazi.baslik}>{KVKK_BASLIK}</Text>
        <Text style={yazi.soluk}>Son güncelleme: {KVKK_GUNCELLEME_TARIHI}</Text>

        {KVKK_BOLUMLER.map((b) => (
          <View key={b.baslik} style={styles.bolum}>
            <Text style={yazi.altBaslik}>{b.baslik}</Text>
            {b.maddeler && b.paragraflar && b.baslik.startsWith("7") ? (
              <Text style={[yazi.govde, styles.paragraf]}>{b.paragraflar[0]}</Text>
            ) : null}
            {b.maddeler?.map((m) => (
              <View key={m} style={styles.madde}>
                <Text style={styles.nokta}>•</Text>
                <Text style={[yazi.govde, styles.maddeYazi]}>{m}</Text>
              </View>
            ))}
            {b.paragraflar
              ?.filter((_, i) => !(b.maddeler && b.baslik.startsWith("7") && i === 0))
              .map((p) => (
                <Text key={p} style={[yazi.govde, styles.paragraf]}>
                  {p}
                </Text>
              ))}
          </View>
        ))}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  bolum: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.lg,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.sm,
  },
  paragraf: { lineHeight: 22 },
  madde: { flexDirection: "row", gap: bosluk.sm },
  nokta: { color: renk.birincil, fontSize: 15, lineHeight: 22 },
  maddeYazi: { flex: 1, lineHeight: 22 },
});
