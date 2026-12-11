import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useOturum } from "@/context/OturumContext";
import { takvimiGetir } from "@/lib/api/talepler";
import type { TakvimIsi } from "@/lib/api/tipler";
import { gunYaz } from "@/lib/tarih";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { BosDurum } from "./BosDurum";
import { DurumRozeti } from "./DurumRozeti";
import { Ekran } from "./Ekran";
import { EkranBasligi } from "./EkranBasligi";
import { GeriBasligi } from "./GeriBasligi";
import { VeriDurumu } from "./VeriDurumu";

type Props = {
  detayYolu: string; // karta basınca açılacak iş detayı rotası (rol akışına göre)
  geriDugmesi?: boolean; // sekme değil ayrı ekran olarak açıldıysa geri oku gösterilir
};

// Aylık takvim: seçili ayın işleri günlere göre gruplu liste (GET /api/requests/calendar).
// Rol, backend'de daraltılır: müşteri kendi taleplerini, usta atanmış işlerini görür.
export function TakvimEkrani({ detayYolu, geriDugmesi }: Props) {
  const router = useRouter();
  const { kullanici } = useOturum();
  const onizleme = kullanici?.id === "onizleme";
  const [ay, setAy] = useState(() => {
    const simdi = new Date();
    return { yil: simdi.getFullYear(), ay: simdi.getMonth() + 1 };
  });

  const getir = useCallback(
    () => (onizleme ? Promise.reject(new Error("Önizleme modunda takvim yüklenmez, gerçek girişle deneyin.")) : takvimiGetir(ay.yil, ay.ay)),
    [onizleme, ay],
  );
  const takvim = useVeri(getir);

  const { yenile } = takvim;
  useFocusEffect(
    useCallback(() => {
      yenile();
    }, [yenile]),
  );

  const gunler = useMemo(() => {
    const harita = new Map<string, TakvimIsi[]>();
    for (const is of takvim.veri ?? []) harita.set(is.appointmentDate, [...(harita.get(is.appointmentDate) ?? []), is]);
    return [...harita.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [takvim.veri]);

  const kaydir = (yon: number) =>
    setAy((m) => {
      const d = new Date(m.yil, m.ay - 1 + yon, 1);
      return { yil: d.getFullYear(), ay: d.getMonth() + 1 };
    });

  const baslik = new Date(ay.yil, ay.ay - 1, 1).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });

  return (
    <Ekran yenile={takvim.yenile}>
      {geriDugmesi ? <GeriBasligi baslik="Takvim" /> : <EkranBasligi baslik="Takvim" />}
      <View style={styles.ayCubugu}>
        <Pressable onPress={() => kaydir(-1)} hitSlop={12} accessibilityLabel="Önceki ay">
          <MaterialCommunityIcons name="chevron-left" size={28} color={renk.metin} />
        </Pressable>
        <Text style={yazi.altBaslik}>{baslik}</Text>
        <Pressable onPress={() => kaydir(1)} hitSlop={12} accessibilityLabel="Sonraki ay">
          <MaterialCommunityIcons name="chevron-right" size={28} color={renk.metin} />
        </Pressable>
      </View>

      <VeriDurumu yukleniyor={takvim.yukleniyor && !takvim.veri} hata={takvim.hata} yenile={takvim.yenile} />

      {takvim.veri && gunler.length === 0 ? (
        <BosDurum simge="calendar-blank-outline" baslik="Bu ayda iş yok" aciklama="Randevular gününe göre burada görünür." />
      ) : (
        gunler.map(([gun, isler]) => (
          <View key={gun} style={{ gap: bosluk.sm }}>
            <Text style={styles.gunBasligi}>{gunYaz(gun)}</Text>
            {isler.map((i) => (
              <Pressable
                key={i.id}
                onPress={() => router.push({ pathname: detayYolu as never, params: { id: i.id } })}
                style={({ pressed }) => [styles.kart, pressed && { opacity: 0.7 }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={yazi.altBaslik}>{i.serviceNameSnapshot}</Text>
                  <Text style={yazi.soluk}>{[i.boatNameSnapshot, i.marinaNameSnapshot].filter(Boolean).join(" · ") || i.code}</Text>
                </View>
                <DurumRozeti durum={i.status} />
              </Pressable>
            ))}
          </View>
        ))
      )}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  ayCubugu: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  gunBasligi: { fontSize: 13, fontWeight: "800", letterSpacing: 0.5, color: renk.metinSoluk, textTransform: "uppercase" },
  kart: {
    flexDirection: "row",
    alignItems: "center",
    gap: bosluk.md,
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
  },
});
