import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { motorSaatiGecmisi, motorSaatiGuncelle } from "@/lib/api/karne";
import type { Tekne } from "@/lib/api/tipler";
import { zamanYaz } from "@/lib/metin";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Motor saati: güncel sayaç, yeni değer girme (POST /api/boats/{id}/engine-hours) ve son kayıtlar.
export function MotorSaatiBolumu({ tekne, yenile }: { tekne: Tekne; yenile: () => void }) {
  const getir = useCallback(() => motorSaatiGecmisi(tekne.id), [tekne.id]);
  const gecmis = useVeri(getir);
  const [deger, setDeger] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const kaydet = async () => {
    const saat = Number(deger.trim());
    if (!Number.isInteger(saat) || saat < 0) return setHata("Geçerli bir motor saati girin (tam sayı).");
    setHata(null);
    setYukleniyor(true);
    try {
      await motorSaatiGuncelle(tekne.id, saat);
      setDeger("");
      yenile();
      gecmis.yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Motor saati kaydedilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <View style={styles.kutu}>
      <Text style={styles.bolum}>MOTOR SAATİ</Text>
      <Text style={styles.sayac}>{tekne.engineHours ? `${tekne.engineHours.hours} saat` : "Henüz girilmedi"}</Text>
      <MetinGirdisi etiket="Yeni değer" value={deger} onChangeText={setDeger} placeholder="1250" keyboardType="number-pad" />
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      <Dugme yazi="Motor saatini güncelle" basildi={kaydet} yukleniyor={yukleniyor} pasif={deger.trim().length === 0} />

      {(gecmis.veri ?? []).length > 0 ? (
        <View style={{ gap: bosluk.sm }}>
          <Text style={styles.bolum}>SON KAYITLAR</Text>
          {(gecmis.veri ?? []).slice(0, 5).map((k) => (
            <View key={k.id} style={styles.satir}>
              <Text style={yazi.govde}>
                {k.hours} saat{k.change ? ` (+${k.change})` : ""}
              </Text>
              <Text style={yazi.soluk}>
                {zamanYaz(k.recordedAt)}
                {k.serviceRequestCode ? ` · ${k.serviceRequestCode}` : k.recordedByOwner ? " · siz" : ""}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  bolum: { fontSize: 12, fontWeight: "700", letterSpacing: 1.2, color: renk.metinSoluk },
  sayac: { fontSize: 28, fontWeight: "800", color: renk.metin },
  hata: { color: renk.hata, fontWeight: "600" },
  satir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
});
