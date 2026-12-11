import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { ustaProfiliGetir, ustaProfiliGuncelle } from "@/lib/api/ozet";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { Dugme } from "./Dugme";
import { MetinGirdisi } from "./MetinGirdisi";

const liste = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

// Usta profili: istatistikler (tamamlanan iş, puan, Miço Usta'daki süre), "Yeni işlere açık", uzmanlık, bölge,
// hakkımda, uzmanlık alanları ve sertifikalar. "Düzenle" ile aynı kartta güncellenir.
export function UstaProfilKarti() {
  const p = useVeri(ustaProfiliGetir);
  const [duzen, setDuzen] = useState(false);
  const [f, setF] = useState({ email: "", specialty: "", city: "", bio: "", alanlar: "", sertifikalar: "" });
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const u = p.veri;

  useEffect(() => {
    if (u && !duzen)
      setF({
        email: u.email ?? "",
        specialty: u.specialty ?? "",
        city: u.city ?? "",
        bio: u.bio ?? "",
        alanlar: u.expertiseAreas.join(", "),
        sertifikalar: u.certifications.join(", "),
      });
  }, [u, duzen]);

  if (!u) return null;
  const yil = Math.max(0, Math.floor((Date.now() - new Date(u.memberSince).getTime()) / 31557600000));

  const kaydet = async (musait?: boolean) => {
    setYukleniyor(true);
    setHata(null);
    try {
      await ustaProfiliGuncelle({
        email: f.email.trim() || null,
        specialty: f.specialty.trim() || null,
        city: f.city.trim() || null,
        bio: f.bio.trim() || null,
        expertiseAreas: liste(f.alanlar),
        certifications: liste(f.sertifikalar),
        isAvailable: musait,
      });
      setDuzen(false);
      p.sessizYenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Kaydedilemedi.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <View style={styles.kutu}>
      <View style={styles.istatlar}>
        <Istat deger={String(u.completedJobCount)} etiket="Tamamlanan iş" />
        <Istat deger={u.rating !== null ? u.rating.toFixed(1).replace(".", ",") : "—"} etiket={`Usta puanı${u.ratingCount ? ` (${u.ratingCount})` : ""}`} yildiz={u.rating !== null} />
        <Istat deger={yil > 0 ? `${yil} yıl` : "Yeni"} etiket="Miço Usta'da" />
      </View>

      <View style={styles.musait}>
        <View style={[styles.nokta, { backgroundColor: u.isAvailable ? renk.basari : renk.metinSoluk }]} />
        <Text style={[yazi.govde, { flex: 1, fontWeight: "700" }]}>{u.isAvailable ? "Yeni işlere açık" : "Şu an yeni iş almıyor"}</Text>
        <Switch value={u.isAvailable} onValueChange={(v) => void kaydet(v)} trackColor={{ true: renk.basari, false: renk.kenarlik }} />
      </View>

      {duzen ? (
        <>
          <MetinGirdisi etiket="Uzmanlık" value={f.specialty} onChangeText={(v) => setF({ ...f, specialty: v })} placeholder="Motor sistemleri" />
          <MetinGirdisi etiket="Hizmet bölgesi" value={f.city} onChangeText={(v) => setF({ ...f, city: v })} placeholder="İstanbul" />
          <MetinGirdisi etiket="E-posta" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" />
          <MetinGirdisi etiket="Uzmanlık alanları (virgülle)" value={f.alanlar} onChangeText={(v) => setF({ ...f, alanlar: v })} />
          <MetinGirdisi etiket="Sertifikalar (virgülle)" value={f.sertifikalar} onChangeText={(v) => setF({ ...f, sertifikalar: v })} />
          <MetinGirdisi etiket="Hakkımda" value={f.bio} onChangeText={(v) => setF({ ...f, bio: v })} multiline style={{ height: 90, paddingTop: bosluk.md, textAlignVertical: "top" }} />
          {hata ? <Text style={{ color: renk.hata, fontWeight: "600" }}>{hata}</Text> : null}
          <Dugme yazi="Değişiklikleri kaydet" basildi={() => void kaydet()} yukleniyor={yukleniyor} />
          <Dugme ikincil yazi="Vazgeç" basildi={() => setDuzen(false)} />
        </>
      ) : (
        <>
          <Bilgi simge="briefcase-outline" etiket="Uzmanlık" deger={u.specialty} />
          <Bilgi simge="map-marker-outline" etiket="Hizmet bölgesi" deger={u.city} />
          <Bilgi simge="email-outline" etiket="E-posta" deger={u.email} />
          {u.bio ? <Text style={[yazi.govde, styles.bio]}>{u.bio}</Text> : null}
          {u.expertiseAreas.length ? (
            <View style={styles.cipler}>
              {u.expertiseAreas.map((a) => (
                <Text key={a} style={styles.cip}>
                  {a}
                </Text>
              ))}
            </View>
          ) : null}
          {u.certifications.map((c) => (
            <View key={c} style={styles.sertifika}>
              <MaterialCommunityIcons name="check-decagram" size={18} color={renk.basari} />
              <Text style={yazi.govde}>{c}</Text>
            </View>
          ))}
          {(u.recentRatings ?? []).map((r, i) => (
            <View key={i} style={styles.yorum}>
              <Text style={{ color: "#E0A100" }}>{"★".repeat(r.rating)}</Text>
              {r.comment ? <Text style={yazi.govde}>"{r.comment}"</Text> : null}
              <Text style={yazi.soluk}>{r.customerName ?? "Müşteri"}</Text>
            </View>
          ))}
          <Pressable onPress={() => setDuzen(true)} style={styles.duzenle} accessibilityRole="button">
            <MaterialCommunityIcons name="pencil-outline" size={18} color={renk.birincil} />
            <Text style={{ color: renk.birincil, fontWeight: "700" }}>Profili düzenle</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function Istat({ deger, etiket, yildiz }: { deger: string; etiket: string; yildiz?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={styles.istatDeger}>
        {deger}
        {yildiz ? <Text style={{ color: "#E0A100" }}> ★</Text> : null}
      </Text>
      <Text style={[yazi.soluk, { fontSize: 12, textAlign: "center" }]}>{etiket}</Text>
    </View>
  );
}

function Bilgi({ simge, etiket, deger }: { simge: keyof typeof MaterialCommunityIcons.glyphMap; etiket: string; deger: string | null }) {
  return (
    <View style={styles.bilgi}>
      <MaterialCommunityIcons name={simge} size={18} color={renk.metinSoluk} />
      <Text style={yazi.soluk}>{etiket}</Text>
      <Text style={[yazi.govde, { flex: 1, textAlign: "right" }]}>{deger || "—"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.md },
  istatlar: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: renk.kenarlik, paddingBottom: bosluk.md },
  istatDeger: { fontSize: 22, fontWeight: "800", color: renk.metin },
  musait: { flexDirection: "row", alignItems: "center", gap: bosluk.sm, backgroundColor: renk.arkaplan, padding: bosluk.md, borderRadius: yaricap.sm },
  nokta: { width: 10, height: 10, borderRadius: 5 },
  bilgi: { flexDirection: "row", alignItems: "center", gap: bosluk.sm },
  bio: { backgroundColor: renk.arkaplan, padding: bosluk.md, borderRadius: yaricap.sm },
  cipler: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cip: { fontSize: 13, color: renk.birincil, backgroundColor: renk.cipArkaplan, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: "hidden", fontWeight: "600" },
  sertifika: { flexDirection: "row", alignItems: "center", gap: bosluk.sm },
  yorum: { borderTopWidth: 1, borderTopColor: renk.kenarlik, paddingTop: bosluk.sm, gap: 2 },
  duzenle: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
});
