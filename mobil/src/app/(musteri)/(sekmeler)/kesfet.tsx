import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { DalgaDeseni } from "@/components/DalgaDeseni";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { ZilDugmesi } from "@/components/ZilDugmesi";
import { useOturum } from "@/context/OturumContext";
import { tekneAboneligiGetir } from "@/lib/api/abonelik";
import { giderOzeti, motorSaatiGuncelle, servisKayitlari } from "@/lib/api/karne";
import { talepleriGetir } from "@/lib/api/talepler";
import { tekneleriGetir } from "@/lib/api/tekneler";
import type { ServisKaydi, Tekne } from "@/lib/api/tipler";
import { paraYaz } from "@/lib/metin";
import { durumEtiketi } from "@/lib/talepDurumu";
import { gunYaz } from "@/lib/tarih";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { baslikYaziTipi, bosluk, renk, yaricap, yazi } from "@/theme";

const ONERILEN_BAKIM_AYI = 6; // son bakımdan sonra önerilen periyodik bakım aralığı

function tarihEkleAy(gun: string, ay: number) {
  const d = new Date(`${gun}T12:00:00`);
  d.setMonth(d.getMonth() + ay);
  return d.toISOString().slice(0, 10);
}

// Özet (tekne sahibinin ana sayfası): seçili teknenin kartı, göstergeler, sıradaki bakım/randevu,
// son servis işlemleri ve hızlı işlemler. Veriler tekne, karne ve talep uçlarından derlenir.
export default function Ozet() {
  const router = useRouter();
  const { kullanici } = useOturum();
  const tekneler = useVeri(tekneleriGetir);
  const aktifIsler = useVeri(useCallback(() => talepleriGetir("Active"), []));
  const [seciliId, setSeciliId] = useState<string | null>(null);

  const liste = useMemo(() => (tekneler.veri ?? []).filter((t) => t.isActive !== false), [tekneler.veri]);
  const tekne: Tekne | undefined = liste.find((t) => t.id === seciliId) ?? liste.find((t) => t.isPrimary) ?? liste[0];

  const servisler = useVeri(useCallback(() => (tekne ? servisKayitlari(tekne.id) : Promise.resolve([] as ServisKaydi[])), [tekne?.id]));
  const giderler = useVeri(useCallback(() => (tekne ? giderOzeti(tekne.id) : Promise.resolve(null)), [tekne?.id]));
  const abonelik = useVeri(useCallback(() => (tekne ? tekneAboneligiGetir(tekne.id) : Promise.resolve(null)), [tekne?.id]));

  const t1 = tekneler.sessizYenile, t2 = aktifIsler.sessizYenile, t3 = servisler.sessizYenile, t4 = giderler.sessizYenile, t5 = abonelik.sessizYenile;
  const yenile = useCallback(() => {
    t1();
    t2();
    t3();
    t4();
    t5();
  }, [t1, t2, t3, t4, t5]);
  useOdaktaYenile(yenile);

  const ad = (kullanici?.fullName ?? "").trim().split(/\s+/)[0];
  const buTekneninIsleri = (aktifIsler.veri ?? []).filter((i) => !tekne || i.boatId === tekne.id || (!i.boatId && i.boatNameSnapshot === tekne.name));
  const siradakiIs = [...buTekneninIsleri].sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate))[0];
  const sonServis = (servisler.veri ?? [])[0];
  const onerilenBakim = sonServis ? tarihEkleAy(sonServis.serviceDate.slice(0, 10), ONERILEN_BAKIM_AYI) : null;

  return (
    <Ekran yenile={yenile}>
      <View style={styles.ust}>
        <DalgaDeseni boyut={300} />
        <View style={styles.ustSatir}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ustEtiket}>TEKNE SAHİBİ</Text>
            <Text style={styles.merhaba}>{ad ? `Merhaba ${ad}` : "Hoş geldiniz"}</Text>
          </View>
          <ZilDugmesi />
        </View>

        {liste.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tekneCipleri}>
            {liste.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setSeciliId(t.id)}
                style={[styles.tekneCipi, t.id === tekne?.id && styles.tekneCipiSecili]}
                accessibilityRole="button"
                accessibilityState={{ selected: t.id === tekne?.id }}
              >
                <MaterialCommunityIcons name="sail-boat" size={14} color={t.id === tekne?.id ? renk.birincilKoyu : renk.koyuUzeriSoluk} />
                <Text style={[styles.tekneCipiYazi, t.id === tekne?.id && { color: renk.birincilKoyu }]}>{t.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {tekne ? (
          <Pressable onPress={() => router.push({ pathname: "/(musteri)/tekne/karne/[id]", params: { id: tekne.id } })} style={styles.tekneKarti}>
            {tekne.photoUrl ? (
              <>
                <Image source={{ uri: tekne.photoUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <View style={[StyleSheet.absoluteFill, styles.karartma]} />
              </>
            ) : null}
            <View style={styles.rozetler}>
              <Text style={[styles.rozet, { backgroundColor: renk.birincil }]}>{abonelik.veri ? "Aktif" : tekne.isPrimary ? "Birincil tekne" : "Tekne"}</Text>
              <Text style={[styles.rozet, { backgroundColor: "rgba(255,255,255,0.18)" }]}>{abonelik.veri ? abonelik.veri.plan.name : "İş başı"}</Text>
              {buTekneninIsleri.some((i) => i.status === "Approved" || i.status === "Started") ? (
                <Text style={[styles.rozet, { backgroundColor: renk.mercan }]}>Serviste</Text>
              ) : buTekneninIsleri.length > 0 ? (
                <Text style={[styles.rozet, { backgroundColor: renk.koyuKenarlik }]}>Açık talep</Text>
              ) : null}
            </View>
            <Text style={styles.tekneAdi}>{tekne.name}</Text>
            <Text style={styles.tekneAlt}>
              {[[tekne.manufacturer, tekne.model].filter(Boolean).join(" "), tekne.productionYear, tekne.lengthInMeters ? `${tekne.lengthInMeters} m` : null]
                .filter(Boolean)
                .join(" · ") || "Ayrıntı girilmemiş"}
            </Text>
            <View style={styles.tekneBilgi}>
              {tekne.homeMarinaName ? <Bilgi simge="map-marker-outline" yazi={tekne.homeMarinaName} /> : null}
              {tekne.engineManufacturer ? <Bilgi simge="engine-outline" yazi={tekne.engineManufacturer} /> : null}
            </View>
            <Text style={styles.karneBag}>Dijital karneyi aç ›</Text>
          </Pressable>
        ) : null}
      </View>

      <VeriDurumu yukleniyor={tekneler.yukleniyor} hata={tekneler.hata} yenile={tekneler.yenile} />

      {!tekneler.yukleniyor && !tekneler.hata && !tekne ? (
        <View style={styles.bosKart}>
          <MaterialCommunityIcons name="sail-boat" size={36} color={renk.birincil} />
          <Text style={yazi.altBaslik}>İlk teknenizi ekleyin</Text>
          <Text style={[yazi.soluk, { textAlign: "center" }]}>
            Teknenizi tanımlayın; motor saati, servis geçmişi ve giderleri tek yerde takip edin.
          </Text>
          <Dugme yazi="Tekne ekle" basildi={() => router.push("/(musteri)/tekne/yeni")} />
        </View>
      ) : null}

      {tekne ? (
        <>
          <View style={styles.izgara}>
            <Gosterge simge="clock-outline" deger={tekne.engineHours ? `${tekne.engineHours.hours.toLocaleString("tr-TR")} sa` : "—"} etiket="Motor saati" />
            <Gosterge simge="cash-multiple" deger={giderler.veri ? paraYaz(giderler.veri.totalAmount) : "—"} etiket="Toplam gider" alt={giderler.veri ? `${giderler.veri.totalCount} kayıt` : undefined} />
            <Gosterge simge="wrench-outline" deger={String(servisler.veri?.length ?? "—")} etiket="Servis kaydı" alt={sonServis ? `Son: ${gunYaz(sonServis.serviceDate.slice(0, 10))}` : undefined} />
            <Gosterge simge="progress-wrench" deger={String(buTekneninIsleri.length)} etiket="Aktif iş" vurgu={buTekneninIsleri.length > 0} />
          </View>

          <View style={styles.kart}>
            <Text style={yazi.ustEtiket}>{siradakiIs ? "SIRADAKİ RANDEVU" : "SIRADAKİ BAKIM"}</Text>
            {siradakiIs ? (
              <Pressable onPress={() => router.push({ pathname: "/(musteri)/is/[id]", params: { id: siradakiIs.id } })} style={{ gap: 4 }}>
                <Text style={styles.buyukTarih}>{gunYaz(siradakiIs.appointmentDate)}</Text>
                <Text style={yazi.govde}>
                  {siradakiIs.serviceNameSnapshot} · {durumEtiketi[siradakiIs.status]}
                </Text>
                {siradakiIs.assignedTechnicianName ? <Text style={yazi.soluk}>Usta: {siradakiIs.assignedTechnicianName}</Text> : null}
              </Pressable>
            ) : (
              <>
                <Text style={styles.buyukTarih}>{onerilenBakim ? gunYaz(onerilenBakim) : "Planlanmadı"}</Text>
                <Text style={yazi.soluk}>
                  {onerilenBakim
                    ? `Son bakımdan ${ONERILEN_BAKIM_AYI} ay sonrası öneriliyor. Bakım veya teknik destek için birkaç adımda talep oluşturun.`
                    : "Bakım veya teknik destek için birkaç adımda talep oluşturun."}
                </Text>
              </>
            )}
            <Dugme yazi="Hizmet talebi oluştur" basildi={() => router.push("/(musteri)/(sekmeler)/hizmetler")} />
          </View>

          <View style={styles.kart}>
            <View style={styles.baslikSatiri}>
              <View>
                <Text style={yazi.altBaslik}>Son servis işlemleri</Text>
                <Text style={yazi.soluk}>Teknenizde yapılan son çalışmalar</Text>
              </View>
              <Text style={styles.bag} onPress={() => router.push({ pathname: "/(musteri)/tekne/karne/[id]", params: { id: tekne.id } })}>
                Tümünü gör
              </Text>
            </View>
            {(servisler.veri ?? []).length === 0 ? (
              <Text style={yazi.soluk}>Henüz servis kaydı yok. Tamamlanan işler burada görünür.</Text>
            ) : (
              (servisler.veri ?? []).slice(0, 3).map((s) => (
                <View key={s.id} style={styles.servisSatiri}>
                  <View style={styles.servisSimge}>
                    <MaterialCommunityIcons name="wrench-outline" size={18} color={renk.birincil} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={yazi.govde} numberOfLines={2}>
                      {s.title}
                    </Text>
                    <Text style={yazi.soluk}>
                      {gunYaz(s.serviceDate.slice(0, 10))}
                      {s.providerName ? ` · ${s.providerName}` : ""}
                    </Text>
                  </View>
                  {s.cost !== null ? <Text style={styles.tutar}>{paraYaz(s.cost)}</Text> : null}
                </View>
              ))
            )}
          </View>

          <HizliIslemler tekne={tekne} yenile={tekneler.sessizYenile} />
        </>
      ) : null}
    </Ekran>
  );
}

function Bilgi({ simge, yazi: metin }: { simge: keyof typeof MaterialCommunityIcons.glyphMap; yazi: string }) {
  return (
    <View style={styles.bilgi}>
      <MaterialCommunityIcons name={simge} size={14} color={renk.koyuUzeriSoluk} />
      <Text style={styles.bilgiYazi}>{metin}</Text>
    </View>
  );
}

function Gosterge(p: { simge: keyof typeof MaterialCommunityIcons.glyphMap; deger: string; etiket: string; alt?: string; vurgu?: boolean }) {
  return (
    <View style={styles.gosterge}>
      <View style={[styles.gostergeSimge, p.vurgu && { backgroundColor: renk.mercanAcik }]}>
        <MaterialCommunityIcons name={p.simge} size={18} color={p.vurgu ? renk.mercan : renk.birincil} />
      </View>
      <Text style={styles.gostergeDeger} numberOfLines={1} adjustsFontSizeToFit>
        {p.deger}
      </Text>
      <Text style={yazi.soluk}>{p.etiket}</Text>
      {p.alt ? <Text style={styles.gostergeAlt}>{p.alt}</Text> : null}
    </View>
  );
}

function HizliIslemler({ tekne, yenile }: { tekne: Tekne; yenile: () => void }) {
  const router = useRouter();
  const [saat, setSaat] = useState("");
  const [durum, setDurum] = useState<{ tur: "hata" | "tamam"; yazi: string } | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  useEffect(() => setDurum(null), [tekne.id]);

  const kaydet = async () => {
    const deger = Number(saat.trim());
    if (!Number.isInteger(deger) || deger < 0) return setDurum({ tur: "hata", yazi: "Geçerli bir motor saati girin (tam sayı)." });
    setYukleniyor(true);
    try {
      await motorSaatiGuncelle(tekne.id, deger);
      setSaat("");
      setDurum({ tur: "tamam", yazi: "Motor saati kaydedildi." });
      yenile();
    } catch (e) {
      setDurum({ tur: "hata", yazi: e instanceof Error ? e.message : "Kaydedilemedi." });
    } finally {
      setYukleniyor(false);
    }
  };

  const satirlar: { simge: keyof typeof MaterialCommunityIcons.glyphMap; yazi: string; git: () => void }[] = [
    { simge: "cash-multiple", yazi: "Giderleri görüntüle", git: () => router.push({ pathname: "/(musteri)/tekne/karne/[id]", params: { id: tekne.id } }) },
    { simge: "creation", yazi: "Sorunu tarif edin", git: () => router.push("/(musteri)/tarif-et") },
    { simge: "card-account-details-star-outline", yazi: "Abonelik haklarım", git: () => router.push({ pathname: "/(musteri)/abonelik", params: { tekneId: tekne.id } }) },
    { simge: "map-marker-outline", yazi: "Marinalar ve çekek yerleri", git: () => router.push("/(musteri)/marinalar") },
  ];

  return (
    <View style={styles.kart}>
      <Text style={yazi.altBaslik}>Hızlı işlemler</Text>
      {satirlar.map((s) => (
        <Pressable key={s.yazi} onPress={s.git} style={({ pressed }) => [styles.hizliSatir, pressed && { opacity: 0.7 }]} accessibilityRole="button">
          <MaterialCommunityIcons name={s.simge} size={20} color={renk.birincil} />
          <Text style={[yazi.govde, { flex: 1 }]}>{s.yazi}</Text>
          <MaterialCommunityIcons name="arrow-right" size={18} color={renk.metinSoluk} />
        </Pressable>
      ))}
      <View style={styles.motorSatir}>
        <View style={{ flex: 1 }}>
          <MetinGirdisi
            etiket="Motor saatini güncelle"
            value={saat}
            onChangeText={setSaat}
            placeholder={tekne.engineHours ? `${tekne.engineHours.hours} saat` : "Örn. 1250"}
            keyboardType="number-pad"
          />
        </View>
        <View style={styles.motorDugme}>
          <Dugme yazi="Kaydet" basildi={kaydet} yukleniyor={yukleniyor} pasif={saat.trim().length === 0} />
        </View>
      </View>
      {durum ? <Text style={{ color: durum.tur === "hata" ? renk.hata : renk.basari, fontWeight: "600" }}>{durum.yazi}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ust: {
    backgroundColor: renk.birincilKoyu,
    borderRadius: yaricap.lg,
    padding: bosluk.lg,
    paddingTop: bosluk.xl,
    gap: bosluk.md,
    overflow: "hidden",
  },
  ustSatir: { flexDirection: "row", alignItems: "flex-start" },
  ustEtiket: { color: renk.birincilParlak, fontSize: 11, fontWeight: "700", letterSpacing: 1.4 },
  merhaba: { color: "#fff", fontSize: 26, fontFamily: baslikYaziTipi, marginTop: 2 },
  tekneCipleri: { gap: bosluk.sm },
  tekneCipi: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: bosluk.md,
    paddingVertical: 7,
    borderRadius: yaricap.tam,
    backgroundColor: renk.koyuKart,
    borderWidth: 1,
    borderColor: renk.koyuKenarlik,
  },
  tekneCipiSecili: { backgroundColor: renk.birincilParlak, borderColor: renk.birincilParlak },
  tekneCipiYazi: { color: renk.koyuUzeriSoluk, fontWeight: "700", fontSize: 13 },
  tekneKarti: {
    backgroundColor: renk.koyuKart,
    borderRadius: yaricap.md,
    padding: bosluk.lg,
    paddingTop: bosluk.xl * 2,
    gap: 4,
    overflow: "hidden",
    minHeight: 190,
    justifyContent: "flex-end",
  },
  karartma: { backgroundColor: "rgba(20,28,32,0.55)" },
  rozetler: { flexDirection: "row", gap: bosluk.sm, marginBottom: bosluk.xs },
  rozet: { color: "#fff", fontSize: 11, fontWeight: "700", paddingHorizontal: 9, paddingVertical: 3, borderRadius: yaricap.tam, overflow: "hidden" },
  tekneAdi: { color: "#fff", fontSize: 28, fontFamily: baslikYaziTipi },
  tekneAlt: { color: "#E6ECEE", fontSize: 14 },
  tekneBilgi: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.md, marginTop: bosluk.xs },
  bilgi: { flexDirection: "row", alignItems: "center", gap: 4 },
  bilgiYazi: { color: renk.koyuUzeriSoluk, fontSize: 12 },
  karneBag: { color: renk.birincilParlak, fontWeight: "700", fontSize: 13, marginTop: bosluk.sm },
  bosKart: { backgroundColor: renk.kart, borderRadius: yaricap.md, padding: bosluk.xl, alignItems: "center", gap: bosluk.sm, borderWidth: 1, borderColor: renk.kenarlik },
  izgara: { flexDirection: "row", flexWrap: "wrap", gap: bosluk.md },
  gosterge: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.md,
    gap: 2,
  },
  gostergeSimge: { width: 34, height: 34, borderRadius: 10, backgroundColor: renk.cipArkaplan, alignItems: "center", justifyContent: "center", marginBottom: bosluk.sm },
  gostergeDeger: { fontSize: 22, fontWeight: "800", color: renk.metin },
  gostergeAlt: { fontSize: 12, color: renk.birincil, fontWeight: "600" },
  kart: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.md },
  buyukTarih: { fontSize: 26, fontFamily: baslikYaziTipi, color: renk.metin },
  baslikSatiri: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  bag: { color: renk.birincil, fontWeight: "700" },
  servisSatiri: { flexDirection: "row", alignItems: "center", gap: bosluk.md, borderTopWidth: 1, borderTopColor: renk.kenarlik, paddingTop: bosluk.md },
  servisSimge: { width: 36, height: 36, borderRadius: 10, backgroundColor: renk.cipArkaplan, alignItems: "center", justifyContent: "center" },
  tutar: { fontWeight: "800", color: renk.metin },
  hizliSatir: { flexDirection: "row", alignItems: "center", gap: bosluk.md, backgroundColor: renk.arkaplan, borderRadius: yaricap.sm, padding: bosluk.md },
  motorSatir: { flexDirection: "row", alignItems: "flex-end", gap: bosluk.sm },
  motorDugme: { width: 110 },
});
