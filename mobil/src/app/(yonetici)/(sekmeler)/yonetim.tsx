import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { EkranBasligi } from "@/components/EkranBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { VeriDurumu } from "@/components/VeriDurumu";
import { hizmetDurumu, paketDurumu, ustaDurumu, ustaOnayi, yonetimHizmetleri, yonetimPaketleri, yonetimUstalari } from "@/lib/api/yonetici";
import { paraYaz } from "@/lib/metin";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { Uyari } from "@/lib/uyari";
import { bosluk, renk, yaricap, yazi } from "@/theme";

const BOLUMLER = [
  { id: "hizmet", ad: "Hizmetler" },
  { id: "paket", ad: "Abonelik paketleri" },
  { id: "usta", ad: "Ustalar" },
];

// Sistem yönetimi: hizmetler (ekle, düzenle, pasif yap), abonelik paketleri (fiyat ve haklar), ustalar (ekle, düzenle, pasif yap).
export default function Yonetim() {
  const router = useRouter();
  const [bolum, setBolum] = useState("hizmet");
  const hizmetler = useVeri(yonetimHizmetleri);
  const paketler = useVeri(yonetimPaketleri);
  const ustalar = useVeri(yonetimUstalari);
  const [retId, setRetId] = useState<string | null>(null);
  const [retNotu, setRetNotu] = useState("");
  const h = hizmetler.sessizYenile, p = paketler.sessizYenile, u = ustalar.sessizYenile;
  const yenile = useCallback(() => (h(), p(), u()), [h, p, u]);
  useOdaktaYenile(yenile);

  const durum = (ad: string, aktif: boolean, is: () => Promise<unknown>) =>
    Uyari.alert(aktif ? "Aktif yap" : "Pasif yap", aktif ? `${ad} yeniden yayına alınsın mı?` : `${ad} pasif yapılsın mı? Tekne sahipleri artık göremez.`, [
      { text: "Vazgeç", style: "cancel" },
      {
        text: aktif ? "Aktif yap" : "Pasif yap",
        style: aktif ? "default" : "destructive",
        onPress: async () => {
          try {
            await is();
            yenile();
          } catch (e) {
            Uyari.alert("Yapılamadı", e instanceof Error ? e.message : "Hata");
          }
        },
      },
    ]);

  const aktifSayi = (l: { isActive: boolean }[] | null) => (l ? `${l.filter((x) => x.isActive).length} aktif, ${l.filter((x) => !x.isActive).length} pasif` : "");

  return (
    <Ekran yenile={yenile}>
      <EkranBasligi baslik="Sistem yönetimi" altBaslik="Hizmet, paket ve usta yönetimi" />
      <KategoriCipleri cipler={BOLUMLER} secili={bolum} sec={(id) => id && setBolum(id)} />

      {bolum === "hizmet" ? (
        <>
          <View style={styles.ustSatir}>
            <Text style={yazi.soluk}>{aktifSayi(hizmetler.veri)}</Text>
            <Text style={styles.ekle} onPress={() => router.push("/(yonetici)/hizmet")}>
              + Hizmet ekle
            </Text>
          </View>
          <VeriDurumu yukleniyor={hizmetler.yukleniyor && !hizmetler.veri} hata={hizmetler.hata} yenile={hizmetler.yenile} />
          {(hizmetler.veri ?? []).map((s) => (
            <Satir
              key={s.id}
              aktif={s.isActive}
              baslik={s.name}
              alt={[s.categoryName, s.durationLabel].filter(Boolean).join(" · ")}
              deger={s.basePrice !== null ? `Baz: ${paraYaz(s.basePrice)}` : "Fiyat yok"}
              duzenle={() => router.push({ pathname: "/(yonetici)/hizmet", params: { id: s.id } })}
              durum={() => durum(s.name, !s.isActive, () => hizmetDurumu(s.id, !s.isActive))}
            />
          ))}
        </>
      ) : null}

      {bolum === "paket" ? (
        <>
          <Text style={yazi.soluk}>{aktifSayi(paketler.veri)}</Text>
          <VeriDurumu yukleniyor={paketler.yukleniyor && !paketler.veri} hata={paketler.hata} yenile={paketler.yenile} />
          {(paketler.veri ?? []).map((pk) => (
            <View key={pk.id} style={[styles.kart, !pk.isActive && styles.pasif]}>
              <View style={styles.ustSatir}>
                <View style={{ flex: 1 }}>
                  <Text style={yazi.altBaslik}>{pk.name}</Text>
                  <Text style={yazi.soluk}>{pk.summary}</Text>
                </View>
                <Text style={styles.fiyat}>{pk.monthlyPrice !== null ? `${paraYaz(pk.monthlyPrice)}/ay` : "—"}</Text>
              </View>
              {pk.allowances.map((a) => (
                <Text key={a.id} style={yazi.govde}>
                  ✓ {a.name}: <Text style={{ fontWeight: "700" }}>{a.isUnlimited ? "Sınırsız" : `${a.quantity} ${a.unitLabel}`}</Text>
                </Text>
              ))}
              <Text style={yazi.soluk}>{pk.subscriberCount} aktif abone tekne</Text>
              <Eylemler
                aktif={pk.isActive}
                duzenle={() => router.push({ pathname: "/(yonetici)/paket/[id]", params: { id: pk.id } })}
                durum={() => durum(pk.name, !pk.isActive, () => paketDurumu(pk.id, !pk.isActive))}
              />
            </View>
          ))}
        </>
      ) : null}

      {bolum === "usta" ? (
        <>
          <View style={styles.ustSatir}>
            <Text style={yazi.soluk}>{aktifSayi(ustalar.veri)}</Text>
            <Text style={styles.ekle} onPress={() => router.push("/(yonetici)/usta")}>
              + Usta ekle
            </Text>
          </View>
          <VeriDurumu yukleniyor={ustalar.yukleniyor && !ustalar.veri} hata={ustalar.hata} yenile={ustalar.yenile} />
          {(ustalar.veri ?? []).map((us) => (
            <View key={us.id} style={[styles.kart, !us.isActive && styles.pasif]}>
              <View style={styles.ustSatir}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarYazi}>
                    {(us.fullName ?? "U")
                      .split(/\s+/)
                      .map((x) => x[0])
                      .slice(0, 2)
                      .join("")}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={yazi.altBaslik}>
                    {us.fullName}
                    {!us.isActive ? <Text style={yazi.soluk}> · Pasif</Text> : null}
                  </Text>
                  <Text style={yazi.soluk}>{[us.specialty, us.city].filter(Boolean).join(" · ") || "Uzmanlık girilmedi"}</Text>
                  <Text style={yazi.soluk}>{us.phoneNumber?.replace("+90", "0")}</Text>
                </View>
              </View>
              <View style={styles.istat}>
                <Text style={styles.istatYazi}>
                  <MaterialCommunityIcons name="star" size={14} color="#E0A100" /> {us.rating !== null ? us.rating.toFixed(1).replace(".", ",") : "—"}
                </Text>
                <Text style={styles.istatYazi}>{us.completedJobCount} tamamlanan iş</Text>
                <Text style={[styles.istatYazi, { color: us.openJobCount > 0 ? renk.mercan : renk.basari }]}>
                  {us.openJobCount > 0 ? `${us.openJobCount} aktif iş` : "Müsait"}
                </Text>
              </View>
              {us.approvalStatus !== "Approved" ? (
                <View style={styles.basvuru}>
                  <Text style={{ fontWeight: "800", color: us.approvalStatus === "Pending" ? renk.birincil : renk.mercan }}>
                    {us.approvalStatus === "Pending" ? "Onay bekliyor" : "Reddedildi"}
                    {us.experienceYears !== null ? ` · ${us.experienceYears} yıl deneyim` : ""}
                  </Text>
                  {us.expertiseAreas.length ? <Text style={yazi.soluk}>Alanlar: {us.expertiseAreas.join(", ")}</Text> : null}
                  {us.bio ? <Text style={yazi.soluk}>{us.bio}</Text> : null}
                  {us.approvalNote ? <Text style={yazi.soluk}>Ret gerekçesi: {us.approvalNote}</Text> : null}
                  {us.cvUrl ? (
                    <Pressable onPress={() => Linking.openURL(us.cvUrl!)} accessibilityRole="link">
                      <Text style={{ color: renk.birincil, fontWeight: "700", textDecorationLine: "underline" }}>Özgeçmişi aç</Text>
                    </Pressable>
                  ) : (
                    <Text style={yazi.soluk}>Özgeçmiş yüklenmemiş.</Text>
                  )}
                  {us.appliedAt ? (
                    <View style={styles.eylemler}>
                      <Pressable
                        onPress={async () => {
                          try {
                            await ustaOnayi(us.id, true);
                            yenile();
                          } catch (e) {
                            Uyari.alert("Yapılamadı", e instanceof Error ? e.message : "Hata");
                          }
                        }}
                        style={[styles.kucukDugme, { backgroundColor: "#E7F5EE" }]}
                        accessibilityRole="button"
                      >
                        <Text style={{ color: renk.basari, fontWeight: "700" }}>Onayla</Text>
                      </Pressable>
                      {us.approvalStatus === "Pending" ? (
                        <Pressable onPress={() => (setRetId(retId === us.id ? null : us.id), setRetNotu(""))} style={[styles.kucukDugme, { backgroundColor: renk.mercanAcik }]} accessibilityRole="button">
                          <Text style={{ color: renk.mercan, fontWeight: "700" }}>Reddet</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : (
                    <Text style={yazi.soluk}>Henüz başvuru formunu doldurmadı.</Text>
                  )}
                  {retId === us.id ? (
                    <View style={{ gap: bosluk.sm }}>
                      <TextInput
                        value={retNotu}
                        onChangeText={setRetNotu}
                        placeholder="Gerekçe (usta görecek)"
                        placeholderTextColor={renk.metinSoluk}
                        style={styles.retGirdi}
                      />
                      <Dugme
                        yazi="Reddi gönder"
                        pasif={retNotu.trim().length < 3}
                        basildi={async () => {
                          try {
                            await ustaOnayi(us.id, false, retNotu.trim());
                            setRetId(null);
                            yenile();
                          } catch (e) {
                            Uyari.alert("Yapılamadı", e instanceof Error ? e.message : "Hata");
                          }
                        }}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}
              {us.isActive && us.approvalStatus === "Approved" ? (
                <Pressable
                  onPress={() => router.push({ pathname: "/(yonetici)/is-ata", params: { ustaId: us.id, ad: us.fullName ?? "" } })}
                  style={[styles.kucukDugme, { backgroundColor: renk.birincilKoyu, alignSelf: "flex-start" }]}
                  accessibilityRole="button"
                >
                  <Text style={{ color: "#fff", fontWeight: "700" }}>İş ata</Text>
                </Pressable>
              ) : null}
              <Eylemler
                aktif={us.isActive}
                duzenle={() => router.push({ pathname: "/(yonetici)/usta", params: { id: us.id } })}
                durum={() => durum(us.fullName ?? "Usta", !us.isActive, () => ustaDurumu(us.id, !us.isActive))}
              />
            </View>
          ))}
        </>
      ) : null}
    </Ekran>
  );
}

function Satir(p: { aktif: boolean; baslik: string; alt: string; deger: string; duzenle: () => void; durum: () => void }) {
  return (
    <View style={[styles.kart, !p.aktif && styles.pasif]}>
      <View style={styles.ustSatir}>
        <View style={{ flex: 1 }}>
          <Text style={yazi.altBaslik}>
            {p.baslik}
            {!p.aktif ? <Text style={yazi.soluk}> · Pasif</Text> : null}
          </Text>
          {p.alt ? <Text style={yazi.soluk}>{p.alt}</Text> : null}
        </View>
        <Text style={styles.fiyat}>{p.deger}</Text>
      </View>
      <Eylemler aktif={p.aktif} duzenle={p.duzenle} durum={p.durum} />
    </View>
  );
}

function Eylemler({ aktif, duzenle, durum }: { aktif: boolean; duzenle: () => void; durum: () => void }) {
  return (
    <View style={styles.eylemler}>
      <Pressable onPress={duzenle} style={styles.kucukDugme} accessibilityRole="button">
        <Text style={{ color: renk.birincil, fontWeight: "700" }}>Düzenle</Text>
      </Pressable>
      <Pressable onPress={durum} style={[styles.kucukDugme, { backgroundColor: aktif ? renk.mercanAcik : "#E7F5EE" }]} accessibilityRole="button">
        <Text style={{ color: aktif ? renk.mercan : renk.basari, fontWeight: "700" }}>{aktif ? "Pasif yap" : "Aktif yap"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  basvuru: { gap: bosluk.xs, padding: bosluk.md, borderRadius: yaricap.md, backgroundColor: renk.arkaplan, borderWidth: 1, borderColor: renk.kenarlik },
  retGirdi: { height: 46, borderWidth: 1, borderColor: renk.kenarlik, borderRadius: yaricap.md, paddingHorizontal: bosluk.md, backgroundColor: renk.kart, color: renk.metin },
  ustSatir: { flexDirection: "row", alignItems: "center", gap: bosluk.md, justifyContent: "space-between" },
  ekle: { color: renk.mercan, fontWeight: "800" },
  kart: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.sm },
  pasif: { opacity: 0.55 },
  fiyat: { fontWeight: "800", color: renk.metin, fontFamily: "monospace" },
  eylemler: { flexDirection: "row", gap: bosluk.sm, justifyContent: "flex-end", marginTop: bosluk.xs },
  kucukDugme: { paddingHorizontal: bosluk.md, paddingVertical: 7, borderRadius: yaricap.sm, backgroundColor: renk.cipArkaplan },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: renk.cipArkaplan, alignItems: "center", justifyContent: "center" },
  avatarYazi: { color: renk.birincil, fontWeight: "800" },
  istat: { flexDirection: "row", gap: bosluk.md, flexWrap: "wrap" },
  istatYazi: { fontSize: 13, color: renk.metin, fontWeight: "600" },
});
