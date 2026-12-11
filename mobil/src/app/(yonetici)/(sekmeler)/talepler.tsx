import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AramaKutusu } from "@/components/AramaKutusu";
import { BosDurum } from "@/components/BosDurum";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { EkranBasligi } from "@/components/EkranBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { TalepKarti } from "@/components/TalepKarti";
import { VeriDurumu } from "@/components/VeriDurumu";
import { randevuIstekleri, randevuKarari, yoneticiTalepleri } from "@/lib/api/yonetici";
import { sadelestir } from "@/lib/metin";
import { gunYaz } from "@/lib/tarih";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { Uyari } from "@/lib/uyari";
import { bosluk, renk, yaricap, yazi } from "@/theme";

const SUZGECLER = [
  { id: "tumu", ad: "Tümü" },
  { id: "atanmamis", ad: "Ustası yok" },
  { id: "kabul", ad: "Usta kabulü bekliyor" },
  { id: "Quoted", ad: "Teklif verildi" },
  { id: "devam", ad: "Devam eden" },
  { id: "Completed", ad: "Tamamlanan" },
  { id: "Cancelled", ad: "İptal" },
  { id: "randevu", ad: "Randevu istekleri" },
];

// Servis emirleri: tüm talepler, süzgeçler, arama ve bekleyen randevu değişikliği istekleri.
export default function ServisEmirleri() {
  const router = useRouter();
  const p = useLocalSearchParams<{ suzgec?: string }>();
  const [suzgec, setSuzgec] = useState<string>(p.suzgec ?? "tumu");
  useEffect(() => {
    if (p.suzgec) setSuzgec(p.suzgec);
  }, [p.suzgec]);
  const [arama, setArama] = useState("");

  const talepler = useVeri(useCallback(() => yoneticiTalepleri(), []));
  const randevular = useVeri(randevuIstekleri);
  const t1 = talepler.sessizYenile, t2 = randevular.sessizYenile;
  const yenile = useCallback(() => {
    t1();
    t2();
  }, [t1, t2]);
  useOdaktaYenile(yenile);

  const liste = useMemo(() => {
    const a = sadelestir(arama.trim());
    return (talepler.veri ?? []).filter((t) => {
      const uyar =
        suzgec === "tumu" ||
        (suzgec === "atanmamis" && t.status === "Requested" && !t.technicianId) ||
        (suzgec === "kabul" && t.status === "Requested" && !!t.technicianId && !t.assignmentAccepted) ||
        (suzgec === "devam" && (t.status === "Approved" || t.status === "Started")) ||
        t.status === suzgec;
      if (!uyar) return false;
      if (!a) return true;
      return [t.serviceNameSnapshot, t.boatNameSnapshot, t.customerName, t.assignedTechnicianName, t.code]
        .filter(Boolean)
        .some((x) => sadelestir(String(x)).includes(a));
    });
  }, [talepler.veri, suzgec, arama]);

  const karar = (id: string, k: "approve" | "reject") =>
    Uyari.alert(k === "approve" ? "Randevuyu onayla" : "Randevu isteğini reddet", "Müşteri ve usta bilgilendirilecek.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: k === "approve" ? "Onayla" : "Reddet",
        style: k === "approve" ? "default" : "destructive",
        onPress: async () => {
          try {
            await randevuKarari(id, k);
            yenile();
          } catch (e) {
            Uyari.alert("İşlem yapılamadı", e instanceof Error ? e.message : "Hata");
          }
        },
      },
    ]);

  return (
    <Ekran yenile={yenile}>
      <EkranBasligi baslik="Servis emirleri" altBaslik={talepler.veri ? `${talepler.veri.length} talep` : undefined} />
      <Dugme yazi="+ Yeni servis emri" basildi={() => router.push("/(yonetici)/yeni-emir")} />
      <AramaKutusu deger={arama} degisti={setArama} ipucu="Müşteri, tekne, usta veya kod ara" />
      <KategoriCipleri cipler={SUZGECLER} secili={suzgec} sec={(id) => setSuzgec(id ?? "tumu")} />

      {suzgec === "randevu" ? (
        <>
          <VeriDurumu yukleniyor={randevular.yukleniyor && !randevular.veri} hata={randevular.hata} yenile={randevular.yenile} />
          {randevular.veri && randevular.veri.length === 0 ? (
            <BosDurum simge="calendar-check" baslik="Bekleyen istek yok" aciklama="Müşteriler randevu değişikliği istediğinde burada görünür." />
          ) : null}
          {(randevular.veri ?? []).map((r) => (
            <View key={r.id} style={styles.kart}>
              <Text style={yazi.altBaslik}>
                {r.code} · {r.customerName ?? "Müşteri"}
              </Text>
              <Text style={yazi.govde}>
                {gunYaz(r.currentAppointmentDate)} → <Text style={{ fontWeight: "800" }}>{gunYaz(r.requestedAppointmentDate)}</Text>
              </Text>
              {r.reason ? <Text style={yazi.soluk}>Neden: {r.reason}</Text> : null}
              <View style={styles.cift}>
                <View style={{ flex: 1 }}>
                  <Dugme yazi="Onayla" basildi={() => karar(r.id, "approve")} />
                </View>
                <View style={{ flex: 1 }}>
                  <Dugme ikincil yazi="Reddet" basildi={() => karar(r.id, "reject")} />
                </View>
              </View>
              <Text style={styles.bag} onPress={() => router.push({ pathname: "/(yonetici)/is/[id]", params: { id: r.serviceRequestId } })}>
                Talebi aç
              </Text>
            </View>
          ))}
        </>
      ) : (
        <>
          <VeriDurumu yukleniyor={talepler.yukleniyor && !talepler.veri} hata={talepler.hata} yenile={talepler.yenile} />
          {talepler.veri && liste.length === 0 ? <BosDurum simge="clipboard-check-outline" baslik="Bu süzgeçte talep yok" aciklama="Başka bir süzgeç seçin." /> : null}
          {liste.map((t) => (
            <TalepKarti
              yonetici
              key={t.id}
              talep={t}
              uyari={
                t.status === "Requested" && !t.technicianId
                  ? "Usta atanmadı"
                  : t.status === "Requested" && !t.assignmentAccepted
                    ? "Usta kabulü bekleniyor"
                    : null
              }
              basildi={() => router.push({ pathname: "/(yonetici)/is/[id]", params: { id: t.id } })}
            />
          ))}
        </>
      )}
    </Ekran>
  );
}

const styles = StyleSheet.create({
  kart: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.sm },
  cift: { flexDirection: "row", gap: bosluk.sm, marginTop: bosluk.xs },
  bag: { color: renk.birincil, fontWeight: "700" },
});
