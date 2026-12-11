import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DalgaDeseni } from "@/components/DalgaDeseni";
import { Ekran } from "@/components/Ekran";
import { VeriDurumu } from "@/components/VeriDurumu";
import { ZilDugmesi } from "@/components/ZilDugmesi";
import type { TalepDurumu } from "@/lib/api/tipler";
import { yoneticiPaneli } from "@/lib/api/yonetici";
import { paraYaz, zamanYaz } from "@/lib/metin";
import { durumEtiketi, durumRengi } from "@/lib/talepDurumu";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

const DURUM_SIRASI: TalepDurumu[] = ["Requested", "Quoted", "Approved", "Started", "Completed", "Cancelled"];
const RAPORLAR: { tur: string; ad: string; aciklama: string; simge: keyof typeof MaterialCommunityIcons.glyphMap }[] = [
  { tur: "aylik", ad: "Aylık operasyon raporu", aciklama: "Servisler, gelir ve usta performansı", simge: "chart-bar" },
  { tur: "bakim", ad: "Bakım önceliklendirme", aciklama: "Hangi teknelerin bakımı gecikmiş?", simge: "wrench-clock" },
  { tur: "segment", ad: "Müşteri segmentasyonu", aciklama: "Abonelik ve aktivite bazlı", simge: "account-group-outline" },
  { tur: "gelir", ad: "Gelir tahmini", aciklama: "Önümüzdeki 3 aylık projeksiyon", simge: "chart-line" },
];
const PAKET_RENGI = [renk.birincil, renk.mercanParlak, "#5B6CC9", "#E0A100", renk.metinSoluk];

// Yönetici Gösterge Paneli: dikkat isteyenler, filo/müşteri/usta/gelir göstergeleri, servis durumu ve
// abonelik dağılımı, son servis hareketleri (GET /api/overview/admin).
export default function YoneticiPaneli() {
  const router = useRouter();
  const panel = useVeri(yoneticiPaneli);
  useOdaktaYenile(panel.sessizYenile);
  const p = panel.veri;
  const tarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "Europe/Istanbul" }).format(new Date());

  const durumlar = DURUM_SIRASI.map((d) => ({ d, n: p?.statusDistribution.find((x) => x.status === d)?.count ?? 0 }));
  const enCok = Math.max(1, ...durumlar.map((x) => x.n));
  const paketToplam = Math.max(1, ...(p?.subscriptionDistribution ?? []).map((x) => x.count));

  return (
    <Ekran yenile={panel.yenile}>
      <View style={styles.ust}>
        <DalgaDeseni boyut={300} />
        <View style={styles.ustSatir}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ustEtiket}>OPERASYON KONTROL MERKEZİ</Text>
            <Text style={styles.baslik}>Miço Usta CRM</Text>
            <Text style={styles.tarih}>{tarih}</Text>
          </View>
          <ZilDugmesi />
        </View>
      </View>

      <VeriDurumu yukleniyor={panel.yukleniyor && !p} hata={panel.hata} yenile={panel.yenile} />

      {p ? (
        <>
          {p.unassignedCount > 0 || p.appointmentChangeCount > 0 ? (
            <View style={{ gap: bosluk.sm }}>
              {p.unassignedCount > 0 ? (
                <Dikkat
                  simge="account-alert-outline"
                  yazi={`${p.unassignedCount} talep usta ataması bekliyor`}
                  git={() => router.push({ pathname: "/(yonetici)/(sekmeler)/talepler", params: { suzgec: "atanmamis" } })}
                />
              ) : null}
              {p.appointmentChangeCount > 0 ? (
                <Dikkat
                  simge="calendar-alert"
                  yazi={`${p.appointmentChangeCount} randevu değişikliği isteği`}
                  git={() => router.push({ pathname: "/(yonetici)/(sekmeler)/talepler", params: { suzgec: "randevu" } })}
                />
              ) : null}
            </View>
          ) : null}

          <View style={styles.izgara}>
            <Gosterge etiket="Toplam tekne" deger={String(p.boatCount)} alt={p.boatsAddedThisMonth > 0 ? `+${p.boatsAddedThisMonth} bu ay` : undefined} />
            <Gosterge etiket="Serviste" deger={String(p.boatsInService)} renkKodu={renk.mercan} />
            <Gosterge etiket="Bekleyen işler" deger={String(p.pendingCount)} renkKodu={p.pendingCount > 0 ? renk.hata : renk.metin} />
            <Gosterge etiket="Toplam müşteri" deger={String(p.customerCount)} />
            <Gosterge etiket="Aktif ustalar" deger={String(p.technicianCount)} />
            <Gosterge etiket="Bu yıl tamamlanan" deger={String(p.completedThisYear)} renkKodu={renk.basari} />
            <View style={[styles.gosterge, styles.genis]}>
              <Text style={styles.gostergeEtiket}>BU AY GELİR (DEMO ÖDEMELER)</Text>
              <Text style={[styles.gostergeDeger, { color: renk.birincil }]}>{paraYaz(p.revenueThisMonth)}</Text>
              {p.revenueChangePercent !== null ? (
                <Text style={{ color: p.revenueChangePercent >= 0 ? renk.basari : renk.hata, fontSize: 12, fontWeight: "600" }}>
                  {p.revenueChangePercent >= 0 ? "+" : ""}
                  {p.revenueChangePercent}% geçen aya göre
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.kart}>
            <Text style={yazi.altBaslik}>Raporlama ve analiz</Text>
            <Text style={yazi.soluk}>Filonuz için otomatik raporlar ve bakım öncelikleri</Text>
            <View style={styles.raporlar}>
              {RAPORLAR.map((r) => (
                <Pressable key={r.tur} style={styles.rapor} onPress={() => router.push({ pathname: "/(yonetici)/rapor/[tur]", params: { tur: r.tur } })}>
                  <MaterialCommunityIcons name={r.simge} size={22} color={renk.birincil} />
                  <Text style={[yazi.govde, { fontWeight: "700" }]}>{r.ad}</Text>
                  <Text style={[yazi.soluk, { fontSize: 12 }]}>{r.aciklama}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.kart}>
            <Text style={yazi.altBaslik}>Servis durum dağılımı</Text>
            {durumlar.map(({ d, n }) => (
              <Cubuk key={d} etiket={durumEtiketi[d]} sayi={n} oran={n / enCok} renkKodu={durumRengi[d]} />
            ))}
          </View>

          {p.subscriptionDistribution.length > 0 ? (
            <View style={styles.kart}>
              <Text style={yazi.altBaslik}>Abonelik dağılımı</Text>
              {p.subscriptionDistribution.map((a, i) => (
                <Cubuk key={a.plan} etiket={a.plan} sayi={a.count} birim="tekne" oran={a.count / paketToplam} renkKodu={PAKET_RENGI[i % PAKET_RENGI.length]} />
              ))}
            </View>
          ) : null}

          <View style={styles.kart}>
            <Text style={yazi.altBaslik}>Son servis hareketleri</Text>
            {p.recentActivity.length === 0 ? <Text style={yazi.soluk}>Henüz hareket yok.</Text> : null}
            {p.recentActivity.map((h, i) => (
              <Pressable
                key={`${h.serviceRequestId}-${i}`}
                onPress={() => router.push({ pathname: "/(yonetici)/is/[id]", params: { id: h.serviceRequestId } })}
                style={styles.hareket}
              >
                <View style={[styles.nokta, { backgroundColor: durumRengi[h.status] }]} />
                <View style={{ flex: 1 }}>
                  <Text style={yazi.govde} numberOfLines={1}>
                    {h.serviceName}
                    {h.boatName ? ` — ${h.boatName}` : ""}
                  </Text>
                  <Text style={yazi.soluk}>
                    {durumEtiketi[h.status]} · {zamanYaz(h.at)}
                    {h.technicianName ? ` · ${h.technicianName}` : ""}
                  </Text>
                </View>
                {h.amount !== null ? <Text style={styles.tutar}>{paraYaz(h.amount)}</Text> : null}
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </Ekran>
  );
}

function Dikkat({ simge, yazi: metin, git }: { simge: keyof typeof MaterialCommunityIcons.glyphMap; yazi: string; git: () => void }) {
  return (
    <Pressable onPress={git} style={styles.dikkat} accessibilityRole="button">
      <MaterialCommunityIcons name={simge} size={22} color={renk.mercan} />
      <Text style={styles.dikkatYazi}>{metin}</Text>
      <MaterialCommunityIcons name="chevron-right" size={22} color={renk.mercan} />
    </Pressable>
  );
}

function Gosterge({ etiket, deger, alt, renkKodu }: { etiket: string; deger: string; alt?: string; renkKodu?: string }) {
  return (
    <View style={styles.gosterge}>
      <Text style={styles.gostergeEtiket}>{etiket.toLocaleUpperCase("tr")}</Text>
      <Text style={[styles.gostergeDeger, renkKodu ? { color: renkKodu } : null]}>{deger}</Text>
      {alt ? <Text style={{ color: renk.basari, fontSize: 12, fontWeight: "600" }}>{alt}</Text> : null}
    </View>
  );
}

function Cubuk({ etiket, sayi, oran, renkKodu, birim }: { etiket: string; sayi: number; oran: number; renkKodu: string; birim?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={yazi.govde}>{etiket}</Text>
        <Text style={styles.sayi}>
          {sayi}
          {birim ? ` ${birim}` : ""}
        </Text>
      </View>
      <View style={styles.cubukZemin}>
        <View style={[styles.cubuk, { width: `${Math.max(sayi > 0 ? 4 : 0, oran * 100)}%`, backgroundColor: renkKodu }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ust: { backgroundColor: renk.birincilKoyu, borderRadius: yaricap.lg, padding: bosluk.lg, paddingTop: bosluk.xl, overflow: "hidden" },
  ustSatir: { flexDirection: "row", alignItems: "flex-start" },
  ustEtiket: { color: renk.birincilParlak, fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  baslik: { color: "#fff", fontSize: 26, fontFamily: baslikYaziTipi, marginTop: 2 },
  tarih: { color: renk.koyuUzeriSoluk, fontSize: 13, marginTop: 4 },
  dikkat: {
    flexDirection: "row",
    alignItems: "center",
    gap: bosluk.md,
    backgroundColor: renk.mercanAcik,
    borderRadius: yaricap.md,
    padding: bosluk.md,
    borderWidth: 1,
    borderColor: "#F2C7B8",
  },
  dikkatYazi: { flex: 1, color: renk.mercan, fontWeight: "700" },
  izgara: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.md },
  gosterge: { flexBasis: "47%", flexGrow: 1, backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.md, gap: 2 },
  genis: { flexBasis: "100%" },
  gostergeEtiket: { fontSize: 11, fontWeight: "700", color: renk.metinSoluk, letterSpacing: 0.6 },
  gostergeDeger: { fontSize: 26, fontWeight: "800", color: renk.metin },
  kart: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.md },
  sayi: { fontWeight: "700", color: renk.metin, fontFamily: "monospace" },
  cubukZemin: { height: 8, borderRadius: 4, backgroundColor: renk.arkaplan, overflow: "hidden" },
  cubuk: { height: 8, borderRadius: 4 },
  hareket: { flexDirection: "row", alignItems: "center", gap: bosluk.md, borderTopWidth: 1, borderTopColor: renk.kenarlik, paddingTop: bosluk.md },
  nokta: { width: 10, height: 10, borderRadius: 5 },
  tutar: { fontWeight: "800", color: renk.metin },
  raporlar: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.sm },
  rapor: { flexBasis: "47%", flexGrow: 1, backgroundColor: renk.arkaplan, borderRadius: yaricap.sm, padding: bosluk.md, gap: 4 },
});
