import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { tekneRaporuOlustur } from "@/lib/tekneRaporu";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { GiderBolumu } from "@/components/karne/GiderBolumu";
import { MotorSaatiBolumu } from "@/components/karne/MotorSaatiBolumu";
import { ServisBolumu } from "@/components/karne/ServisBolumu";
import { VeriDurumu } from "@/components/VeriDurumu";
import { tekneGetir } from "@/lib/api/tekneler";
import { tekneAboneligiGetir } from "@/lib/api/abonelik";
import { DalgaDeseni } from "@/components/DalgaDeseni";
import { tekneTipiAdi } from "@/components/TekneFormu";
import { Image } from "expo-image";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

// Tekne karnesi: tekne özeti, motor saati, servis geçmişi ve giderler.
export default function TekneKarnesi() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const getir = useCallback(() => tekneGetir(id), [id]);
  const tekne = useVeri(getir);
  useOdaktaYenile(tekne.yenile); // düzenleme / tekne ekleme ekranından dönünce güncel veri
  const t = tekne.veri;
  const abonelik = useVeri(useCallback(() => tekneAboneligiGetir(id), [id]));
  const [raporHazirlaniyor, setRaporHazirlaniyor] = useState(false);
  const [raporHata, setRaporHata] = useState<string | null>(null);
  const raporOlustur = async () => {
    if (!t) return;
    setRaporHazirlaniyor(true);
    setRaporHata(null);
    try {
      await tekneRaporuOlustur(t);
    } catch (e) {
      setRaporHata(e instanceof Error ? e.message : "Rapor oluşturulamadı.");
    } finally {
      setRaporHazirlaniyor(false);
    }
  };

  return (
    <Ekran>
      <GeriBasligi baslik={t?.name ?? "Tekne karnesi"} />
      <VeriDurumu yukleniyor={tekne.yukleniyor && !t} hata={tekne.hata} yenile={tekne.yenile} />

      {t ? (
        <>
          <View style={styles.ust}>
            {t.photoUrl ? (
              <>
                <Image source={{ uri: t.photoUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(20,28,32,0.55)" }]} />
              </>
            ) : (
              <DalgaDeseni boyut={280} />
            )}
            <View style={styles.rozetler}>
              <Text style={styles.rozet}>Dijital tekne karnesi</Text>
              <Text style={[styles.rozet, { backgroundColor: renk.mercan }]}>{abonelik.veri ? abonelik.veri.plan.name : "İş başı"}</Text>
            </View>
            <Text style={styles.ad}>{t.name}</Text>
            <Text style={styles.alt}>
              {[[t.manufacturer, t.model].filter(Boolean).join(" "), tekneTipiAdi(t.boatType), t.productionYear].filter(Boolean).join(" · ") || "Ayrıntı girilmemiş"}
            </Text>
            <Text style={styles.alt}>{[t.homeMarinaName, t.registryPort ? `${t.registryPort} kayıtlı` : null, t.lengthInMeters ? `${t.lengthInMeters} metre` : null].filter(Boolean).join(" · ")}</Text>
          </View>

          <View style={styles.kimlik}>
            <Text style={yazi.altBaslik}>Teknik kimlik</Text>
            <Text style={yazi.soluk}>Teknenizin kayıtlı temel bilgileri</Text>
            {[
              ["Tekne adı", t.name],
              ["Marka / model", [t.manufacturer, t.model].filter(Boolean).join(" ")],
              ["Tekne tipi", tekneTipiAdi(t.boatType)],
              ["Üretim yılı", t.productionYear ? String(t.productionYear) : null],
              ["Boy", t.lengthInMeters ? `${t.lengthInMeters} metre` : null],
              ["Motor", [t.engineManufacturer, t.engineModel].filter(Boolean).join(" ")],
              ["Gövde numarası", t.hullNumber],
              ["Kayıt limanı", t.registryPort],
              ["Bağlama yeri", [t.homeMarinaName, t.berthNumber].filter(Boolean).join(" · ")],
            ].map(([e, d]) => (
              <View key={e as string} style={styles.kimlikSatir}>
                <Text style={yazi.soluk}>{e}</Text>
                <Text style={[yazi.govde, { fontWeight: "700", flexShrink: 1, textAlign: "right" }]}>{d || "—"}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.kimlik, { backgroundColor: renk.birincilKoyu, borderColor: renk.birincilKoyu }]}>
            <Text style={[yazi.ustEtiket, { color: renk.birincilParlak }]}>TEKNE RAPORU</Text>
            <Text style={{ color: "#fff", fontSize: 18, fontFamily: baslikYaziTipi }}>Tüm kayıtları tek belgede alın</Text>
            <Text style={{ color: renk.koyuUzeriSoluk, fontSize: 13 }}>Teknik kimlik, abonelik, servis işlemleri, parçalar, motor saati ve giderler PDF raporuna dahil edilir.</Text>
            {raporHata ? <Text style={{ color: "#FF9B85", fontWeight: "600" }}>{raporHata}</Text> : null}
            <Dugme ikincil koyu yazi={raporHazirlaniyor ? "Hazırlanıyor…" : "PDF raporunu oluştur"} pasif={raporHazirlaniyor} basildi={raporOlustur} />
          </View>

          {abonelik.veri ? (
            <Pressable style={styles.kimlik} onPress={() => router.push({ pathname: "/(musteri)/abonelik", params: { tekneId: t.id } })}>
              <Text style={yazi.ustEtiket}>AKTİF ABONELİK</Text>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text style={[yazi.altBaslik, { fontSize: 20 }]}>{abonelik.veri.plan.name}</Text>
                  <Text style={yazi.soluk}>{abonelik.veri.plan.summary}</Text>
                </View>
                <Text style={{ color: renk.birincil, fontWeight: "700" }}>Hakları gör ›</Text>
              </View>
            </Pressable>
          ) : null}

          <MotorSaatiBolumu tekne={t} yenile={tekne.yenile} />
          <ServisBolumu tekneId={t.id} />
          <GiderBolumu tekneId={t.id} />

          <Dugme ikincil yazi="Tekne bilgilerini düzenle" basildi={() => router.push({ pathname: "/(musteri)/tekne/[id]", params: { id: t.id } })} />
        </>
      ) : null}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  ust: { gap: 4, backgroundColor: renk.birincilKoyu, borderRadius: yaricap.lg, padding: bosluk.xl, paddingTop: bosluk.xxl * 2, overflow: "hidden" },
  ad: { color: "#fff", fontSize: 30, fontFamily: baslikYaziTipi },
  rozetler: { flexDirection: "row", gap: bosluk.sm, marginBottom: bosluk.xs },
  rozet: { color: "#fff", fontSize: 11, fontWeight: "700", backgroundColor: "rgba(255,255,255,0.18)", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  kimlik: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.sm },
  kimlikSatir: { flexDirection: "row", justifyContent: "space-between", gap: bosluk.md, borderTopWidth: 1, borderTopColor: renk.kenarlik, paddingTop: bosluk.sm },
  alt: { color: renk.koyuUzeriSoluk, fontSize: 14 },
});
