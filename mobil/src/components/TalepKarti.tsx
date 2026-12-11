import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { TalepOzeti } from "@/lib/api/tipler";
import { paraYaz } from "@/lib/metin";
import { gunYaz } from "@/lib/tarih";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { AcilRozeti, DurumRozeti } from "./DurumRozeti";

const saatYaz = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(new Date(iso));

// İşlerim listesindeki talep kartı: durum ve acil etiketi, hizmet, tekne · marina, motor saati / başlangıç / bitiş
// şeridi, randevu günü ve talep kodu. Usta görünümünde müşteri adı, müşteri görünümünde usta ve teklif gösterilir.
export function TalepKarti({ talep, basildi, usta, yonetici, uyari }: { talep: TalepOzeti; basildi: () => void; usta?: boolean; yonetici?: boolean; uyari?: string | null }) {
  const yer = [talep.boatNameSnapshot, talep.marinaNameSnapshot].filter(Boolean).join(" · ");
  const kabulBekliyor = !!talep.assignmentPendingUntil;
  const seritGoster = talep.boatEngineHours != null || talep.startedAt || talep.completedAt;
  return (
    <Pressable onPress={basildi} style={({ pressed }) => [styles.kart, pressed && { opacity: 0.75 }]} accessibilityRole="button">
      <View style={styles.rozetler}>
        <DurumRozeti durum={talep.status} yazi={kabulBekliyor ? "Yeni atandı" : undefined} />
        {talep.isPriority ? <AcilRozeti /> : null}
        <View style={{ flex: 1 }} />
        <MaterialCommunityIcons name="chevron-right" size={22} color={renk.metinSoluk} />
      </View>
      <Text style={yazi.altBaslik}>{talep.serviceNameSnapshot}</Text>
      {yer ? <Text style={yazi.soluk}>{yer}</Text> : null}
      {(usta || yonetici) && talep.customerName ? <Text style={yazi.soluk}>Müşteri: {talep.customerName}</Text> : null}
      {uyari ? <Text style={styles.bekliyor}>{uyari}</Text> : null}
      {kabulBekliyor && !yonetici ? <Text style={styles.bekliyor}>Kabulünüzü bekliyor</Text> : null}

      {seritGoster ? (
        <View style={styles.serit}>
          <Bilgi etiket="Motor" deger={talep.boatEngineHours != null ? `${talep.boatEngineHours.toLocaleString("tr-TR")} sa` : "—"} />
          <Bilgi etiket="Başlangıç" deger={talep.startedAt ? saatYaz(talep.startedAt) : "Başlamadı"} />
          <Bilgi etiket="Bitiş" deger={talep.completedAt ? saatYaz(talep.completedAt) : "—"} />
        </View>
      ) : null}

      <View style={styles.alt}>
        <View style={styles.satir}>
          <MaterialCommunityIcons name="calendar-outline" size={15} color={renk.metinSoluk} />
          <Text style={yazi.soluk}>{gunYaz(talep.appointmentDate)}</Text>
        </View>
        {!usta && talep.assignedTechnicianName ? (
          <View style={styles.satir}>
            <MaterialCommunityIcons name="account-hard-hat-outline" size={15} color={renk.metinSoluk} />
            <Text style={yazi.soluk}>{talep.assignedTechnicianName}</Text>
          </View>
        ) : null}
        <View style={{ flex: 1 }} />
        <Text style={styles.kod}>{talep.code}</Text>
      </View>
      {!usta && talep.quotedTotalAmount !== null ? <Text style={styles.teklif}>Teklif: {paraYaz(talep.quotedTotalAmount)}</Text> : null}
    </Pressable>
  );
}

function Bilgi({ etiket, deger }: { etiket: string; deger: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.seritEtiket}>{etiket}</Text>
      <Text style={styles.seritDeger} numberOfLines={1}>
        {deger}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  kart: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.xs + 2,
  },
  rozetler: { flexDirection: "row", alignItems: "center", gap: bosluk.sm },
  serit: { flexDirection: "row", gap: bosluk.sm, backgroundColor: renk.arkaplan, borderRadius: yaricap.sm, padding: bosluk.md, marginTop: bosluk.xs },
  seritEtiket: { fontSize: 11, color: renk.metinSoluk },
  seritDeger: { fontSize: 13, fontWeight: "700", color: renk.metin },
  alt: { flexDirection: "row", alignItems: "center", gap: bosluk.md, borderTopWidth: 1, borderTopColor: renk.kenarlik, paddingTop: bosluk.sm, marginTop: bosluk.xs },
  satir: { flexDirection: "row", alignItems: "center", gap: 5 },
  kod: { fontSize: 12, color: renk.metinSoluk, fontFamily: "monospace" },
  teklif: { fontSize: 16, fontWeight: "800", color: renk.metin },
  bekliyor: { fontSize: 13, fontWeight: "700", color: renk.vurgu },
});
