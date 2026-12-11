import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DalgaDeseni } from "@/components/DalgaDeseni";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { VeriDurumu } from "@/components/VeriDurumu";
import { useOturum } from "@/context/OturumContext";
import { aboneligiIptalEt, tekneAboneligiGetir } from "@/lib/api/abonelik";
import { paketleriGetir } from "@/lib/api/katalog";
import { tekneleriGetir } from "@/lib/api/tekneler";
import type { AbonelikPaketi, TekneAboneligi } from "@/lib/api/tipler";
import { paraYaz } from "@/lib/metin";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { Uyari } from "@/lib/uyari";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

const PAKET_ZEMINI: Record<string, string> = { "mico-baslangic": renk.birincilKoyu, "mico-standart": "#2F5D6B", "mico-vip": "#B8661E" };

// Abonelik: seçili teknenin aktif paketi ve hak kullanımı, paketlerin karşılaştırması, pakete geçiş (demo ödeme).
export default function Abonelik() {
  const router = useRouter();
  const p = useLocalSearchParams<{ tekneId?: string }>();
  const { kullanici } = useOturum();
  const girisli = !!kullanici && kullanici.id !== "onizleme";
  const paketler = useVeri(paketleriGetir);
  const tekneler = useVeri(useCallback(() => (girisli ? tekneleriGetir() : Promise.resolve([])), [girisli]));
  const [seciliId, setSeciliId] = useState<string | null>(p.tekneId ?? null);
  const liste = tekneler.veri ?? [];
  const tekne = liste.find((t) => t.id === seciliId) ?? liste.find((t) => t.isPrimary) ?? liste[0];

  const abonelik = useVeri(useCallback(() => (tekne ? tekneAboneligiGetir(tekne.id) : Promise.resolve(null)), [tekne?.id]));
  const a1 = abonelik.sessizYenile, a2 = paketler.sessizYenile;
  useOdaktaYenile(useCallback(() => (a1(), a2()), [a1, a2]));
  const ab = abonelik.veri;

  const cipler = useMemo(() => liste.map((t) => ({ id: t.id, ad: t.name })), [liste]);

  const iptal = () =>
    tekne &&
    Uyari.alert("Aboneliği iptal et", `${tekne.name} için ${ab?.plan.name} aboneliği sonlandırılsın mı? Kalan haklarınız kullanılamaz.`, [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "İptal et",
        style: "destructive",
        onPress: async () => {
          try {
            await aboneligiIptalEt(tekne.id);
            abonelik.yenile();
          } catch (e) {
            Uyari.alert("İptal edilemedi", e instanceof Error ? e.message : "Hata");
          }
        },
      },
    ]);

  return (
    <Ekran yenile={() => (abonelik.yenile(), paketler.yenile())}>
      <GeriBasligi baslik="Abonelik" />
      {cipler.length > 1 ? <KategoriCipleri cipler={cipler} secili={tekne?.id ?? null} sec={(id) => id && setSeciliId(id)} /> : null}

      {tekne ? (
        ab ? (
          <AktifAbonelik ab={ab} tekneAdi={tekne.name} hizmetler={() => router.push("/(musteri)/(sekmeler)/hizmetler")} />
        ) : abonelik.yukleniyor ? null : (
          <View style={styles.isBasi}>
            <DalgaDeseni boyut={260} />
            <Text style={styles.ustEtiket}>{tekne.name.toLocaleUpperCase("tr")} · İŞ BAŞI</Text>
            <Text style={styles.paketAdi}>Abonelik yok</Text>
            <Text style={styles.koyuSoluk}>Her hizmet ayrı talep edilir. Bir pakete geçerseniz düzenli bakımlar paket hakkınızdan karşılanır.</Text>
          </View>
        )
      ) : null}
      <VeriDurumu yukleniyor={abonelik.yukleniyor && !!tekne} hata={abonelik.hata} yenile={abonelik.yenile} />

      <Text style={[yazi.altBaslik, { marginTop: bosluk.sm }]}>Abonelik paketleri</Text>
      <Text style={yazi.soluk}>Teknenizin ihtiyaçlarına uygun paketi karşılaştırın. Paket hizmetlerinde keşif bedeli alınmaz.</Text>
      <VeriDurumu yukleniyor={paketler.yukleniyor} hata={paketler.hata} yenile={paketler.yenile} />
      {(paketler.veri ?? []).map((pk) => (
        <PaketKarti
          key={pk.id}
          paket={pk}
          mevcut={ab?.plan.slug === pk.slug}
          gec={
            tekne
              ? () => router.push({ pathname: "/(musteri)/abonelik/odeme", params: { slug: pk.slug, tekneId: tekne.id } })
              : girisli
                ? () => router.push("/(musteri)/tekne/yeni")
                : null
          }
          detay={() => router.push({ pathname: "/(musteri)/abonelik/[slug]", params: { slug: pk.slug } })}
        />
      ))}

      <View style={styles.kart}>
        <Text style={yazi.altBaslik}>Abonelik dışında hizmet mi gerekiyor?</Text>
        <Text style={yazi.soluk}>Paketinizde olmayan hizmetleri iş başı olarak da alabilirsiniz.</Text>
        <Dugme ikincil yazi="İş başı hizmetleri gör" basildi={() => router.push("/(musteri)/(sekmeler)/hizmetler")} />
      </View>
      {ab ? <Text style={styles.iptal} onPress={iptal}>Aboneliği iptal et</Text> : null}
    </Ekran>
  );
}

function AktifAbonelik({ ab, tekneAdi, hizmetler }: { ab: TekneAboneligi; tekneAdi: string; hizmetler: () => void }) {
  const bitis = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(ab.periodEnd));
  return (
    <>
      <View style={[styles.isBasi, { backgroundColor: PAKET_ZEMINI[ab.plan.slug] ?? renk.birincilKoyu }]}>
        <DalgaDeseni boyut={260} />
        <Text style={styles.ustEtiket}>AKTİF ABONELİK · {tekneAdi.toLocaleUpperCase("tr")}</Text>
        <Text style={styles.paketAdi}>{ab.plan.name}</Text>
        <Text style={styles.koyuSoluk}>{ab.plan.summary}</Text>
        <View style={styles.fiyatSatir}>
          <View>
            <Text style={styles.fiyat}>{paraYaz(ab.monthlyPrice)}</Text>
            <Text style={styles.koyuSoluk}>aylık üyelik bedeli</Text>
          </View>
          <Pressable onPress={hizmetler} style={styles.beyazDugme} accessibilityRole="button">
            <Text style={styles.beyazDugmeYazi}>Hizmetleri gör</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ gap: 2 }}>
        <Text style={yazi.altBaslik}>Paket haklarım</Text>
        <Text style={yazi.soluk}>Yıllık kullanım durumunuz · dönem sonu {bitis}</Text>
      </View>
      {ab.allowances.map((h) => {
        const oran = h.isUnlimited || h.quantity === 0 ? 0 : h.used / h.quantity;
        return (
          <View key={h.id} style={styles.hak}>
            <View style={styles.hakUst}>
              <View style={styles.tik}>
                <MaterialCommunityIcons name="check" size={16} color={renk.birincil} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={yazi.govde}>{h.name}</Text>
                <Text style={yazi.soluk}>
                  {h.unitLabel}
                  {h.isExtra && h.extraMonthlyPrice ? ` · ek hizmet +${paraYaz(h.extraMonthlyPrice)}/ay` : ""}
                </Text>
              </View>
              {h.isUnlimited ? (
                <Text style={styles.dahil}>Dahil</Text>
              ) : (
                <Text style={styles.kaldi}>{h.remaining} kaldı</Text>
              )}
            </View>
            {!h.isUnlimited ? (
              <>
                <View style={styles.cubukZemin}>
                  <View style={[styles.cubuk, { width: `${Math.min(100, oran * 100)}%`, backgroundColor: oran >= 0.75 ? "#E0A100" : renk.birincil }]} />
                </View>
                <Text style={[yazi.soluk, { textAlign: "right", fontSize: 12 }]}>
                  {h.used} / {h.quantity} kullanıldı
                </Text>
              </>
            ) : null}
          </View>
        );
      })}
    </>
  );
}

function PaketKarti({ paket, mevcut, gec, detay }: { paket: AbonelikPaketi; mevcut: boolean; gec: (() => void) | null; detay: () => void }) {
  return (
    <View style={[styles.paket, mevcut && { borderColor: renk.birincil, borderWidth: 2 }]}>
      <Pressable onPress={detay} style={[styles.paketUst, { backgroundColor: PAKET_ZEMINI[paket.slug] ?? renk.birincilKoyu }]}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={[styles.paketAdi, { fontSize: 22, flex: 1 }]}>{paket.name}</Text>
          {mevcut ? <Text style={styles.mevcutRozet}>MEVCUT PAKET</Text> : null}
        </View>
        <Text style={styles.koyuSoluk}>{paket.summary}</Text>
        {paket.monthlyPrice !== null ? (
          <Text style={styles.paketFiyat}>
            {paraYaz(paket.monthlyPrice)}
            <Text style={styles.koyuSoluk}> / ay</Text>
          </Text>
        ) : null}
      </Pressable>
      <View style={{ padding: bosluk.lg, gap: bosluk.sm }}>
        {(paket.allowances ?? []).map((h) => (
          <View key={h.id} style={styles.ozellik}>
            <MaterialCommunityIcons name="check" size={16} color={renk.basari} />
            <Text style={[yazi.govde, { flex: 1 }]}>
              {h.name}
              <Text style={yazi.soluk}>{h.isUnlimited ? ` · ${h.unitLabel}` : ` · ${h.quantity} ${h.unitLabel}`}</Text>
            </Text>
          </View>
        ))}
        {mevcut ? (
          <View style={styles.mevcutDugme}>
            <Text style={{ color: renk.metinSoluk, fontWeight: "700" }}>Mevcut paketiniz</Text>
          </View>
        ) : gec ? (
          <Dugme yazi="Bu pakete geç" basildi={gec} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  isBasi: { backgroundColor: renk.birincilKoyu, borderRadius: yaricap.lg, padding: bosluk.lg, gap: bosluk.xs, overflow: "hidden" },
  ustEtiket: { color: "#DDEFF0", fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  paketAdi: { color: "#fff", fontSize: 28, fontFamily: baslikYaziTipi },
  koyuSoluk: { color: "#DCE4E6", fontSize: 13 },
  fiyatSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: bosluk.md },
  fiyat: { color: "#fff", fontSize: 28, fontWeight: "800" },
  beyazDugme: { backgroundColor: "#fff", borderRadius: yaricap.sm, paddingHorizontal: bosluk.md, paddingVertical: bosluk.sm },
  beyazDugmeYazi: { color: renk.birincilKoyu, fontWeight: "700" },
  hak: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.md, gap: bosluk.sm },
  hakUst: { flexDirection: "row", alignItems: "center", gap: bosluk.md },
  tik: { width: 32, height: 32, borderRadius: 9, backgroundColor: renk.cipArkaplan, alignItems: "center", justifyContent: "center" },
  kaldi: { color: renk.birincil, fontWeight: "800", fontFamily: "monospace" },
  dahil: { color: renk.basari, fontWeight: "700", backgroundColor: "#E7F5EE", paddingHorizontal: 8, paddingVertical: 3, borderRadius: yaricap.tam, overflow: "hidden" },
  cubukZemin: { height: 8, borderRadius: 4, backgroundColor: renk.arkaplan, overflow: "hidden" },
  cubuk: { height: 8, borderRadius: 4 },
  paket: { backgroundColor: renk.kart, borderRadius: yaricap.lg, borderWidth: 1, borderColor: renk.kenarlik, overflow: "hidden" },
  paketUst: { padding: bosluk.lg, gap: 4 },
  paketFiyat: { color: "#fff", fontSize: 26, fontWeight: "800", marginTop: bosluk.sm },
  mevcutRozet: { color: renk.birincilKoyu, backgroundColor: "#DDEFF0", fontSize: 10, fontWeight: "800", paddingHorizontal: 8, paddingVertical: 3, borderRadius: yaricap.tam, overflow: "hidden" },
  mevcutDugme: { alignItems: "center", padding: bosluk.md, borderRadius: yaricap.md, backgroundColor: renk.arkaplan },
  ozellik: { flexDirection: "row", gap: bosluk.sm, alignItems: "flex-start" },
  kart: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.sm },
  iptal: { color: renk.hata, fontWeight: "700", textAlign: "center", marginTop: bosluk.sm },
});
