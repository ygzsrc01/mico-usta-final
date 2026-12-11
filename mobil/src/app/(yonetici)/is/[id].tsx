import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { IsOzeti } from "@/components/IsOzeti";
import { VeriDurumu } from "@/components/VeriDurumu";
import { talepGetir } from "@/lib/api/talepler";
import { ustaAta, ustalariGetir } from "@/lib/api/yonetici";
import { useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

// Yönetici iş detayı: ortak iş özeti (süreç, fotoğraflar, ekip içi notlar dahil) ve teklif öncesi usta atama.
export default function YoneticiIsDetayi() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const is = useVeri(useCallback(() => talepGetir(id), [id]));
  const t = is.veri;

  return (
    <Ekran yenile={is.yenile}>
      <GeriBasligi baslik={t?.code ?? "Servis emri"} />
      <VeriDurumu yukleniyor={is.yukleniyor && !t} hata={is.hata} yenile={is.yenile} />
      {t ? (
        <>
          {t.status === "Requested" ? <UstaAtama talepId={t.id} kategori={t.categoryName ?? null} mevcut={t.assignedTechnicianName} yenile={is.yenile} /> : null}
          <IsOzeti talep={t} />
        </>
      ) : null}
    </Ekran>
  );
}

const uzmanMi = (u: { expertiseAreas: string[] }, kategori: string | null) => !!kategori && u.expertiseAreas.includes(kategori);

function UstaAtama({ talepId, kategori, mevcut, yenile }: { talepId: string; kategori: string | null; mevcut: string | null; yenile: () => void }) {
  const ustalar = useVeri(ustalariGetir);
  const [secili, setSecili] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tur: "hata" | "tamam"; yazi: string } | null>(null);

  const ata = async () => {
    if (!secili) return;
    setYukleniyor(true);
    setMesaj(null);
    try {
      await ustaAta(talepId, secili);
      setMesaj({ tur: "tamam", yazi: "Usta atandı; ustaya bildirim gönderildi." });
      setSecili(null);
      yenile();
      ustalar.sessizYenile();
    } catch (e) {
      setMesaj({ tur: "hata", yazi: e instanceof Error ? e.message : "Atanamadı." });
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <View style={styles.kart}>
      <Text style={yazi.altBaslik}>{mevcut ? "Ustayı değiştir" : "Usta ata"}</Text>
      <Text style={yazi.soluk}>
        {mevcut ? `Şu an: ${mevcut}. ` : ""}Teklif verilene kadar usta atanabilir ya da değiştirilebilir. Talebin hizmet alanında uzman ustalar önce, sonra açık işi az olanlar gelir.
      </Text>
      <VeriDurumu yukleniyor={ustalar.yukleniyor && !ustalar.veri} hata={ustalar.hata} yenile={ustalar.yenile} />
      {[...(ustalar.veri ?? [])]
        .sort((a, b) => Number(uzmanMi(b, kategori)) - Number(uzmanMi(a, kategori)) || a.openJobCount - b.openJobCount)
        .map((u) => (
          <Pressable
            key={u.id}
            onPress={() => setSecili(u.id)}
            style={[styles.usta, secili === u.id && styles.secili]}
            accessibilityRole="radio"
            accessibilityState={{ checked: secili === u.id }}
          >
            <MaterialCommunityIcons name={secili === u.id ? "radiobox-marked" : "radiobox-blank"} size={20} color={renk.birincil} />
            <View style={{ flex: 1 }}>
              <Text style={yazi.govde}>{u.fullName ?? u.phoneNumber}</Text>
              <Text style={yazi.soluk}>
                {uzmanMi(u, kategori) ? "★ Uzman · " : ""}
                {u.openJobCount === 0 ? "Müsait" : `${u.openJobCount} açık iş`}
                {u.experienceYears !== null ? ` · ${u.experienceYears} yıl` : ""}
              </Text>
              {u.expertiseAreas.length ? <Text style={yazi.soluk} numberOfLines={1}>{u.expertiseAreas.join(", ")}</Text> : null}
            </View>
          </Pressable>
        ))}
      {mesaj ? <Text style={{ color: mesaj.tur === "hata" ? renk.hata : renk.basari, fontWeight: "600" }}>{mesaj.yazi}</Text> : null}
      <Dugme yazi={mevcut ? "Ustayı değiştir" : "Ustayı ata"} basildi={ata} pasif={!secili} yukleniyor={yukleniyor} />
    </View>
  );
}

const styles = StyleSheet.create({
  kart: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.sm },
  usta: { flexDirection: "row", alignItems: "center", gap: bosluk.md, padding: bosluk.md, borderRadius: yaricap.sm, borderWidth: 1, borderColor: renk.kenarlik },
  secili: { borderColor: renk.birincil, backgroundColor: renk.birincilAcik },
});
