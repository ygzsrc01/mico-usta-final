import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Ek, TalepDetayi } from "@/lib/api/tipler";
import { paraYaz, zamanYaz } from "@/lib/metin";
import { gunYaz } from "@/lib/tarih";
import { durumEtiketi, durumRengi } from "@/lib/talepDurumu";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { IsAkisi } from "./IsAkisi";
import { DurumRozeti } from "./DurumRozeti";

function Foto({ ek }: { ek: Ek }) {
  return (
    <Pressable onPress={() => Linking.openURL(ek.url)} accessibilityLabel="Fotoğrafı büyüt">
      <Image source={{ uri: ek.thumbnailUrl ?? ek.url }} style={styles.foto} contentFit="cover" />
    </Pressable>
  );
}

function Fotolar({ ekler }: { ekler: Ek[] }) {
  if (ekler.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: bosluk.sm }}>
      {ekler.map((e) => (
        <Foto key={e.mediaAssetId} ek={e} />
      ))}
    </ScrollView>
  );
}

function Satir({ simge, metin }: { simge: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; metin: string }) {
  return (
    <View style={styles.satir}>
      <MaterialCommunityIcons name={simge} size={20} color={renk.birincil} />
      <Text style={[yazi.govde, { flex: 1 }]}>{metin}</Text>
    </View>
  );
}

// Müşteri ve usta iş detayının ortak gövdesi: durum, yer, randevu, usta, açıklama, fotoğraflar,
// teklif ve fotoğraflı süreç (zaman çizelgesi + iş günlükleri). Role özel eylemler ekranlarda eklenir.
export function IsOzeti({ talep: t, yapilanlariGizle }: { talep: TalepDetayi; yapilanlariGizle?: boolean }) {
  return (
    <>
      <View style={styles.ust}>
        <Text style={yazi.baslik}>{t.serviceNameSnapshot}</Text>
        <DurumRozeti durum={t.status} />
      </View>

      <IsAkisi durum={t.status} />

      <View style={styles.kutu}>
        <Satir simge="sail-boat" metin={[t.boatNameSnapshot, t.marinaNameSnapshot].filter(Boolean).join(" · ") || "—"} />
        <Satir simge="calendar-outline" metin={gunYaz(t.appointmentDate)} />
        <Satir simge="account-outline" metin={t.assignedTechnicianName ?? "Usta henüz atanmadı"} />
        {t.locationNote ? <Satir simge="map-marker-outline" metin={t.locationNote} /> : null}
      </View>

      {!yapilanlariGizle && (t.workItems ?? []).length > 0 ? (
        <View style={styles.kutu}>
          <Text style={styles.bolum}>YAPILAN İŞLER</Text>
          {(t.workItems ?? []).map((w) => (
            <View key={w.id} style={{ flexDirection: "row", gap: bosluk.sm, alignItems: "flex-start" }}>
              <MaterialCommunityIcons name="check-circle" size={18} color={renk.basari} />
              <Text style={[yazi.govde, { flex: 1 }]}>{w.text}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {t.customerNote || t.attachments.length > 0 ? (
        <View style={styles.kutu}>
          <Text style={styles.bolum}>MÜŞTERİ AÇIKLAMASI</Text>
          {t.customerNote ? <Text style={yazi.govde}>{t.customerNote}</Text> : null}
          <Fotolar ekler={t.attachments} />
        </View>
      ) : null}

      {t.quotedTotalAmount !== null ? (
        <View style={styles.kutu}>
          <Text style={styles.bolum}>USTA TEKLİFİ</Text>
          <Text style={styles.tutar}>{t.quotedTotalAmount === 0 && t.subscriptionAllowanceName ? "Paket kapsamında" : paraYaz(t.quotedTotalAmount)}</Text>
          <Text style={yazi.soluk}>{t.subscriptionAllowanceName ? `Paket hakkı: ${t.subscriptionAllowanceName}` : "KDV dahil"}</Text>
          {t.quoteNote ? <Text style={yazi.govde}>{t.quoteNote}</Text> : null}
          {"payment" in t && t.payment ? (
            <Text style={styles.odendi}>
              ✓ Ödendi · {t.payment.cardBrand} •••• {t.payment.cardLast4}
              {t.payment.isDemo ? " (demo)" : ""}
            </Text>
          ) : null}
        </View>
      ) : null}

      {t.status === "Cancelled" && t.cancellationReason ? (
        <View style={styles.kutu}>
          <Text style={styles.bolum}>İPTAL NEDENİ</Text>
          <Text style={yazi.govde}>{t.cancellationReason}</Text>
        </View>
      ) : null}

      <View style={styles.kutu}>
        <Text style={styles.bolum}>SÜREÇ</Text>
        {[...t.timeline].reverse().map((k, i) => (
          <View key={`${k.changedAt}-${i}`} style={styles.adim}>
            <View style={[styles.nokta, { backgroundColor: durumRengi[k.status] }]} />
            <View style={{ flex: 1, gap: bosluk.xs }}>
              <Text style={styles.adimBaslik}>{durumEtiketi[k.status]}</Text>
              {k.note ? <Text style={yazi.govde}>{k.note}</Text> : null}
              {k.logs
                .filter((g) => !g.isSystemGenerated)
                .map((g) => (
                  <View key={g.id} style={styles.gunluk}>
                    <Text style={yazi.govde}>{g.description}</Text>
                    <Fotolar ekler={g.assets} />
                    <Text style={yazi.soluk}>
                      {zamanYaz(g.loggedAt)}
                      {g.authorName ? ` · ${g.authorName}` : ""}
                    </Text>
                  </View>
                ))}
              <Text style={yazi.soluk}>
                {zamanYaz(k.changedAt)}
                {k.changedByName ? ` · ${k.changedByName}` : ""}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  odendi: { color: renk.basari, fontWeight: "700" },
  ust: { gap: bosluk.sm },
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  satir: { flexDirection: "row", alignItems: "center", gap: bosluk.md },
  bolum: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, color: renk.metinSoluk },
  tutar: { fontSize: 28, fontWeight: "800", color: renk.metin },
  adim: { flexDirection: "row", gap: bosluk.md, alignItems: "flex-start" },
  nokta: { width: 12, height: 12, borderRadius: 6, marginTop: 5 },
  adimBaslik: { fontSize: 15, fontWeight: "800", color: renk.metin },
  gunluk: {
    gap: bosluk.xs + 2,
    backgroundColor: renk.arkaplan,
    borderRadius: yaricap.sm,
    padding: bosluk.md,
  },
  foto: { width: 96, height: 96, borderRadius: yaricap.sm },
});
