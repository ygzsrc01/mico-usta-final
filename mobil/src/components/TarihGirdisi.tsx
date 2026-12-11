import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { bosluk, renk, yaricap, yazi } from "@/theme";

type Props = {
  etiket: string;
  deger: Date;
  degisti: (tarih: Date) => void;
  enGec?: Date; // seçilebilecek son gün (geçmiş kayıtlarda bugün)
};

// Tarih seçici: iOS'ta satır içi küçük seçici, Android'de dokununca açılan pencere.
export function TarihGirdisi({ etiket, deger, degisti, enGec }: Props) {
  const [acik, setAcik] = useState(false);
  const degis = (_: DateTimePickerEvent, secilen?: Date) => {
    setAcik(false);
    if (secilen) degisti(secilen);
  };

  return (
    <View style={styles.kap}>
      <Text style={styles.etiket}>{etiket}</Text>
      {Platform.OS === "ios" ? (
        <View style={styles.alan}>
          <DateTimePicker value={deger} mode="date" display="compact" locale="tr-TR" maximumDate={enGec} onChange={degis} />
        </View>
      ) : (
        <>
          <Pressable style={styles.alan} onPress={() => setAcik(true)}>
            <Text style={yazi.govde}>{deger.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</Text>
          </Pressable>
          {acik ? <DateTimePicker value={deger} mode="date" maximumDate={enGec} onChange={degis} /> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { gap: bosluk.xs + 2 },
  etiket: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.metinSoluk, textTransform: "uppercase" },
  alan: {
    alignItems: "flex-start",
    justifyContent: "center",
    backgroundColor: renk.kart,
    borderColor: renk.kenarlik,
    borderWidth: 1,
    borderRadius: yaricap.md,
    paddingHorizontal: bosluk.md,
    minHeight: 52,
  },
});
