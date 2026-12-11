import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { aboneligeHizmetEkle, tekneAboneligiGetir } from "@/lib/api/abonelik";
import { tekneleriGetir } from "@/lib/api/tekneler";
import { useOturum } from "@/context/OturumContext";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { hizmetDetayiGetir } from "@/lib/api/katalog";
import { paraYaz } from "@/lib/metin";
import { useKesifBedeli } from "@/lib/useKesifBedeli";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Hizmet detayı: açıklama, kapsam maddeleri, süre, keşif bedeli (GET /api/services/{slug}).
export default function HizmetDetayi() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const getir = useCallback(() => hizmetDetayiGetir(slug), [slug]);
  const hizmet = useVeri(getir);
  const { tutar: kesifTutari, demo } = useKesifBedeli();
  const h = hizmet.veri;
  const kesifUcretsiz = kesifTutari === 0;

  return (
    <Ekran>
      <GeriBasligi baslik={h?.name ?? "Hizmet"} />
      <VeriDurumu yukleniyor={hizmet.yukleniyor} hata={hizmet.hata} yenile={hizmet.yenile} />

      {h ? (
        <>
          <View style={styles.ust}>
            <Text style={styles.kategori}>{h.categoryName}</Text>
            <Text style={yazi.baslik}>{h.name}</Text>
            <View style={styles.sure}>
              <MaterialCommunityIcons name="clock-outline" size={16} color={renk.metinSoluk} />
              <Text style={yazi.soluk}>Tahmini süre: {h.estimatedDurationLabel}</Text>
            </View>
          </View>

          <Text style={yazi.govde}>{h.description}</Text>

          {h.scopeItems.length > 0 ? (
            <View style={styles.kutu}>
              <Text style={yazi.altBaslik}>Kapsam</Text>
              {h.scopeItems.map((madde) => (
                <View key={madde} style={styles.madde}>
                  <MaterialCommunityIcons name="check-circle-outline" size={20} color={renk.basari} />
                  <Text style={[yazi.govde, styles.maddeYazi]}>{madde}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {h.sampleQuestions.length > 0 ? (
            <View style={styles.kutu}>
              <Text style={yazi.altBaslik}>Sık sorulanlar</Text>
              {h.sampleQuestions.map((s) => (
                <Text key={s} style={yazi.soluk}>
                  “{s}”
                </Text>
              ))}
            </View>
          ) : null}

          {/* Keşif bedeli sıfırsa web gibi "ücretsiz" bilgisi gösterilir. */}
          <View style={styles.kutu}>
            <Text style={yazi.altBaslik}>{kesifUcretsiz ? "Keşif" : "Keşif bedeli"}</Text>
            <Text style={styles.tutar}>
              {kesifTutari === null ? "—" : kesifUcretsiz ? "Ücretsiz" : paraYaz(kesifTutari)}
            </Text>
            {demo ? <Text style={styles.demoNotu}>Demo fiyatı: gerçek tahsilat tutarı değildir.</Text> : null}
            <Text style={yazi.soluk}>
              {kesifUcretsiz
                ? "Keşif ücretsizdir. Usta gelip yerinde inceler; yapılacak işlemler için size ayrıca teklif oluşturulur."
                : "KDV dahil, tüm hizmetlerde aynıdır. Usta yerinde inceleyip kesin fiyatı bildirir; onaylarsanız hizmet bedelini ödersiniz. Keşif bedeli hizmet bedelinden düşülmez."}
            </Text>
          </View>

          <AbonelikSecenegi hizmetId={h.id} kategoriId={h.serviceCategoryId} aylik={h.subscriptionAddOnMonthlyPrice ?? null} />

          <Pressable
            style={styles.dugme}
            onPress={() =>
              router.push({
                pathname: "/(musteri)/talep/[kategoriId]",
                params: { kategoriId: h.serviceCategoryId, ad: h.categoryName },
              })
            }
          >
            <Text style={styles.dugmeYazi}>{h.requiresInspection === false ? "Hizmet talebi oluştur" : "Keşif talebi oluştur"}</Text>
          </Pressable>
        </>
      ) : null}
    </Ekran>
  );
}

// Abonelikli tekne için: hizmet pakette varsa bilgi; yoksa "Aboneliğime ekle (+₺/ay)" ya da iş başı seçeneği.
function AbonelikSecenegi({ hizmetId, kategoriId, aylik }: { hizmetId: string; kategoriId: string; aylik: number | null }) {
  const { kullanici } = useOturum();
  const girisli = !!kullanici && kullanici.id !== "onizleme" && kullanici.role === "Customer";
  const tekneler = useVeri(useCallback(() => (girisli ? tekneleriGetir() : Promise.resolve([])), [girisli]));
  const tekne = (tekneler.veri ?? []).find((t) => t.isPrimary) ?? (tekneler.veri ?? [])[0];
  const abonelik = useVeri(useCallback(() => (tekne ? tekneAboneligiGetir(tekne.id) : Promise.resolve(null)), [tekne?.id]));
  const [yukleniyor, setYukleniyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tur: "hata" | "tamam"; yazi: string } | null>(null);
  const ab = abonelik.veri;
  if (!tekne || !ab) return null;
  const hak = ab.allowances.find((x) => x.serviceCategoryId === kategoriId && (x.isUnlimited || (x.remaining ?? 0) > 0));

  const ekle = async () => {
    setYukleniyor(true);
    setMesaj(null);
    try {
      await aboneligeHizmetEkle(tekne.id, hizmetId);
      setMesaj({ tur: "tamam", yazi: "Hizmet aboneliğinize eklendi (yılda 2 hak). Talep oluştururken \"Paket hakkımdan kullan\" seçebilirsiniz." });
      abonelik.sessizYenile();
    } catch (e) {
      setMesaj({ tur: "hata", yazi: e instanceof Error ? e.message : "Eklenemedi." });
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <View style={styles.kutu}>
      <Text style={yazi.altBaslik}>Nasıl almak istersiniz?</Text>
      <Text style={yazi.soluk}>
        {tekne.name} · {ab.plan.name}
      </Text>
      {hak ? (
        <View style={[styles.secenek, styles.secili]}>
          <Text style={[yazi.govde, { fontWeight: "800" }]}>Paket hakkınızla</Text>
          <Text style={yazi.soluk}>
            {hak.name}: {hak.isUnlimited ? "sınırsız" : `${hak.remaining} hak kaldı`}. Talep formunda "Paket hakkımdan kullan" açık gelir.
          </Text>
        </View>
      ) : (
        <>
          <Pressable style={[styles.secenek, styles.secili]} onPress={ekle} disabled={yukleniyor} accessibilityRole="button">
            <Text style={[yazi.govde, { fontWeight: "800" }]}>{yukleniyor ? "Ekleniyor…" : "Aboneliğime ekle"}</Text>
            <Text style={yazi.soluk}>Mevcut paketinize ek hak olarak tanımlanır (yılda 2 kez).</Text>
            {aylik !== null ? <Text style={styles.ekFiyat}>+{paraYaz(aylik)} / ay</Text> : null}
          </Pressable>
          <View style={styles.secenek}>
            <Text style={[yazi.govde, { fontWeight: "800" }]}>İş başı hizmet al</Text>
            <Text style={yazi.soluk}>Aboneliğinizden bağımsız, yalnızca bu iş için talep açılır (aşağıdaki düğme).</Text>
          </View>
        </>
      )}
      {mesaj ? <Text style={{ color: mesaj.tur === "hata" ? renk.hata : renk.basari, fontWeight: "600" }}>{mesaj.yazi}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  secenek: { borderWidth: 1, borderColor: renk.kenarlik, borderRadius: yaricap.sm, padding: bosluk.md, gap: 2 },
  secili: { borderColor: renk.birincil, backgroundColor: renk.birincilAcik },
  ekFiyat: { fontWeight: "800", color: renk.metin, marginTop: 4 },
  ust: { gap: bosluk.xs },
  kategori: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: renk.birincil, textTransform: "uppercase" },
  sure: { flexDirection: "row", alignItems: "center", gap: bosluk.xs, marginTop: bosluk.xs },
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  madde: { flexDirection: "row", gap: bosluk.sm, alignItems: "flex-start" },
  maddeYazi: { flex: 1 },
  tutar: { fontSize: 28, fontWeight: "800", color: renk.metin },
  demoNotu: { fontSize: 12, fontWeight: "700", color: renk.vurgu },
  dugme: {
    backgroundColor: renk.mercan,
    borderRadius: yaricap.md,
    paddingVertical: bosluk.lg,
    alignItems: "center",
  },
  dugmeYazi: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
