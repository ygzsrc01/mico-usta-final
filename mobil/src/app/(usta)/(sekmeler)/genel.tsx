import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BosDurum } from "@/components/BosDurum";
import { DalgaDeseni } from "@/components/DalgaDeseni";
import { Ekran } from "@/components/Ekran";
import { TalepKarti } from "@/components/TalepKarti";
import { VeriDurumu } from "@/components/VeriDurumu";
import { ZilDugmesi } from "@/components/ZilDugmesi";
import { useOturum } from "@/context/OturumContext";
import { ustaGenelBakis } from "@/lib/api/ozet";
import { talepleriGetir } from "@/lib/api/talepler";
import { gunKodu } from "@/lib/tarih";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

function selam() {
  const saat = Number(new Intl.DateTimeFormat("tr-TR", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Istanbul" }).format(new Date()));
  if (saat < 11) return "Günaydın";
  if (saat < 18) return "İyi günler";
  return "İyi akşamlar";
}

// Usta Genel Bakış: selamlama, bugünün özeti, göstergeler (açık, bugün, bu ay biten, puan) ve sıradaki işler.
export default function UstaGenelBakis() {
  const router = useRouter();
  const { kullanici } = useOturum();
  const onizleme = kullanici?.id === "onizleme";
  const ozet = useVeri(useCallback(() => (onizleme ? Promise.reject(new Error("Önizleme modunda veri yüklenmez.")) : ustaGenelBakis()), [onizleme]));
  const isler = useVeri(useCallback(() => (onizleme ? Promise.resolve([]) : talepleriGetir("Active")), [onizleme]));

  const o1 = ozet.sessizYenile, o2 = isler.sessizYenile;
  const yenile = useCallback(() => {
    o1();
    o2();
  }, [o1, o2]);
  useOdaktaYenile(yenile);

  const ad = (kullanici?.fullName ?? "").trim().split(/\s+/)[0];
  const bugun = gunKodu(new Date());
  const tarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "Europe/Istanbul" }).format(new Date());
  // Sıra: acil ve kabul bekleyenler önce, sonra randevu günü.
  const sirali = [...(isler.veri ?? [])].sort(
    (a, b) =>
      Number(!!b.isPriority) - Number(!!a.isPriority) ||
      Number(!!b.assignmentPendingUntil) - Number(!!a.assignmentPendingUntil) ||
      a.appointmentDate.localeCompare(b.appointmentDate),
  );
  const bugunku = sirali.filter((i) => i.appointmentDate === bugun).length;
  const o = ozet.veri;

  const ozetCumlesi = o
    ? [
        bugunku > 0 ? `Bugün ${bugunku} planlı işin var` : "Bugün planlı işin yok",
        o.awaitingAcceptanceCount > 0 ? `${o.awaitingAcceptanceCount} iş kabulünü bekliyor` : null,
      ]
        .filter(Boolean)
        .join(", ") + "."
    : "";

  return (
    <Ekran yenile={yenile}>
      <View style={styles.ust}>
        <DalgaDeseni boyut={300} />
        <View style={styles.ustSatir}>
          <View style={styles.avatar}>
            <Text style={styles.avatarYazi}>
              {(kullanici?.fullName ?? "U")
                .split(/\s+/)
                .map((p) => p[0])
                .slice(0, 2)
                .join("")
                .toLocaleUpperCase("tr")}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.tarih}>{tarih.toLocaleUpperCase("tr")}</Text>
          </View>
          <ZilDugmesi />
        </View>
        <Text style={styles.baslik}>
          {selam()}
          {ad ? ` ${ad}` : ""}, sahaya hazırsın.
        </Text>
        {ozetCumlesi ? <Text style={styles.ozet}>{ozetCumlesi}</Text> : null}
        <Pressable onPress={() => router.push("/(usta)/(sekmeler)/takvim")} style={styles.takvimDugme} accessibilityRole="button">
          <MaterialCommunityIcons name="calendar-month-outline" size={18} color={renk.birincilKoyu} />
          <Text style={styles.takvimYazi}>Takvimi gör</Text>
        </Pressable>
      </View>

      <VeriDurumu yukleniyor={ozet.yukleniyor && !o} hata={ozet.hata} yenile={ozet.yenile} />

      {o ? (
        <View style={styles.izgara}>
          <Gosterge deger={String(o.openCount)} etiket="Açık iş" renkKodu={renk.mercan} />
          <Gosterge deger={String(o.todayCount)} etiket="Bugünkü iş" renkKodu={renk.birincil} />
          <Gosterge deger={String(o.completedThisMonth)} etiket="Bu ay biten" renkKodu={renk.basari} />
          <Gosterge
            deger={o.rating !== null ? o.rating.toFixed(1).replace(".", ",") : "—"}
            etiket={o.ratingCount > 0 ? `Usta puanı (${o.ratingCount})` : "Usta puanı"}
            renkKodu={renk.metin}
            simge={o.rating !== null ? "star" : undefined}
          />
        </View>
      ) : null}

      <View style={styles.bolumSatir}>
        <View>
          <Text style={yazi.altBaslik}>Sıradaki işler</Text>
          <Text style={yazi.soluk}>Öncelik ve randevu gününe göre</Text>
        </View>
        <Text style={styles.bag} onPress={() => router.push("/(usta)/(sekmeler)/islerim")}>
          Tümünü gör
        </Text>
      </View>

      {isler.veri && sirali.length === 0 ? (
        <BosDurum simge="anchor" baslik="Açık işin yok" aciklama="Size bir iş atandığında burada görünecek." />
      ) : (
        sirali.slice(0, 5).map((t) => (
          <TalepKarti usta key={t.id} talep={t} basildi={() => router.push({ pathname: "/(usta)/is/[id]", params: { id: t.id } })} />
        ))
      )}
    </Ekran>
  );
}

function Gosterge({ deger, etiket, renkKodu, simge }: { deger: string; etiket: string; renkKodu: string; simge?: "star" }) {
  return (
    <View style={styles.gosterge}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Text style={[styles.gostergeDeger, { color: renkKodu }]}>{deger}</Text>
        {simge ? <MaterialCommunityIcons name="star" size={20} color="#E0A100" /> : null}
      </View>
      <Text style={yazi.soluk}>{etiket}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ust: { backgroundColor: renk.birincilKoyu, borderRadius: yaricap.lg, padding: bosluk.lg, gap: bosluk.sm, overflow: "hidden" },
  ustSatir: { flexDirection: "row", alignItems: "center", gap: bosluk.md },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: renk.birincilParlak, alignItems: "center", justifyContent: "center" },
  avatarYazi: { color: renk.birincilKoyu, fontWeight: "800" },
  tarih: { color: renk.birincilParlak, fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  baslik: { color: "#fff", fontSize: 25, fontFamily: baslikYaziTipi, marginTop: bosluk.sm, lineHeight: 32 },
  ozet: { color: renk.koyuUzeriSoluk, fontSize: 14 },
  takvimDugme: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff",
    borderRadius: yaricap.sm,
    paddingHorizontal: bosluk.md,
    paddingVertical: bosluk.sm,
    marginTop: bosluk.sm,
  },
  takvimYazi: { color: renk.birincilKoyu, fontWeight: "700" },
  izgara: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.md },
  gosterge: { flexBasis: "47%", flexGrow: 1, backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.md },
  gostergeDeger: { fontSize: 28, fontWeight: "800" },
  bolumSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  bag: { color: renk.birincil, fontWeight: "700" },
});
