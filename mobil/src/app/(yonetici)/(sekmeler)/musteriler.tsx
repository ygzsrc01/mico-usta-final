import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AramaKutusu } from "@/components/AramaKutusu";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { EkranBasligi } from "@/components/EkranBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { VeriDurumu } from "@/components/VeriDurumu";
import { musteriEkle, yonetimMusterileri } from "@/lib/api/yonetici";
import { sadelestir } from "@/lib/metin";
import { gunYaz } from "@/lib/tarih";
import { useOdaktaYenile, useVeri } from "@/lib/useVeri";
import { bosluk, renk, yaricap, yazi } from "@/theme";

const SUZGEC = [
  { id: "tumu", ad: "Tümü" },
  { id: "Active", ad: "Aktif" },
  { id: "InService", ad: "Serviste" },
  { id: "Passive", ad: "Pasif" },
];
const DURUM: Record<string, { ad: string; renk: string; zemin: string }> = {
  InService: { ad: "Serviste", renk: renk.mercan, zemin: renk.mercanAcik },
  Active: { ad: "Aktif", renk: renk.basari, zemin: "#E7F5EE" },
  Passive: { ad: "Pasif", renk: renk.metinSoluk, zemin: renk.arkaplan },
};

// Tekneler ve müşteriler: müşteri başına tekneler, son/sonraki bakım, paket ve durum; arama, süzgeç ve müşteri ekleme.
export default function Musteriler() {
  const liste = useVeri(yonetimMusterileri);
  useOdaktaYenile(liste.sessizYenile);
  const [arama, setArama] = useState("");
  const [suzgec, setSuzgec] = useState("tumu");
  const [form, setForm] = useState(false);

  const veri = liste.veri ?? [];
  const tekneSayisi = veri.reduce((t, m) => t + m.boats.length, 0);
  const goster = useMemo(() => {
    const a = sadelestir(arama.trim());
    return veri
      .map((m) => ({ ...m, boats: m.boats.filter((b) => suzgec === "tumu" || b.status === suzgec) }))
      .filter((m) => suzgec === "tumu" || m.boats.length > 0)
      .filter((m) => !a || [m.fullName, m.phoneNumber, ...m.boats.map((b) => b.name)].filter(Boolean).some((x) => sadelestir(String(x)).includes(a)));
  }, [veri, arama, suzgec]);

  return (
    <Ekran yenile={liste.yenile}>
      <EkranBasligi baslik="Tekneler ve müşteriler" altBaslik={liste.veri ? `${veri.length} müşteri · ${tekneSayisi} kayıtlı tekne` : undefined} />
      {form ? <YeniMusteri kapat={() => setForm(false)} eklendi={() => (setForm(false), liste.yenile())} /> : <Dugme ikincil yazi="+ Yeni müşteri" basildi={() => setForm(true)} />}
      <AramaKutusu deger={arama} degisti={setArama} ipucu="Müşteri, tekne veya telefon ara" />
      <KategoriCipleri cipler={SUZGEC} secili={suzgec} sec={(id) => setSuzgec(id ?? "tumu")} />
      <VeriDurumu yukleniyor={liste.yukleniyor && !liste.veri} hata={liste.hata} yenile={liste.yenile} />

      {goster.map((m) => (
        <View key={m.id} style={styles.kart}>
          <View style={styles.musteri}>
            <View style={styles.avatar}>
              <Text style={styles.avatarYazi}>
                {(m.fullName ?? "?")
                  .split(/\s+/)
                  .map((x) => x[0])
                  .slice(0, 2)
                  .join("")}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={yazi.altBaslik}>{m.fullName ?? "Adsız müşteri"}</Text>
              <Text style={yazi.soluk}>{[m.phoneNumber?.replace("+90", "0"), m.email].filter(Boolean).join(" · ")}</Text>
              <Text style={yazi.soluk}>
                {m.city ? `${m.city} · ` : ""}Üye: {gunYaz(m.memberSince.slice(0, 10))}
              </Text>
            </View>
            <Text style={styles.sayi}>{m.boats.length} tekne</Text>
          </View>
          {m.boats.map((b) => {
            const d = DURUM[b.status];
            return (
              <View key={b.id} style={styles.tekne}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: bosluk.sm }}>
                  <Text style={[yazi.govde, { fontWeight: "800", flex: 1 }]}>{b.name}</Text>
                  <Text style={[styles.rozet, { color: d.renk, backgroundColor: d.zemin }]}>{d.ad}</Text>
                </View>
                <Text style={yazi.soluk}>
                  {[b.model, b.year, b.engineHours !== null ? `${b.engineHours} sa` : null].filter(Boolean).join(" · ")}
                </Text>
                <View style={styles.bakim}>
                  <Bilgi etiket="Son bakım" deger={b.lastServiceDate ? gunYaz(b.lastServiceDate) : "—"} />
                  <Bilgi etiket="Sonraki bakım" deger={b.nextServiceDate ? gunYaz(b.nextServiceDate) : "—"} />
                  <Bilgi etiket="Paket" deger={b.planName} />
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </Ekran>
  );
}

function Bilgi({ etiket, deger }: { etiket: string; deger: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 10, color: renk.metinSoluk, fontWeight: "700" }}>{etiket.toLocaleUpperCase("tr")}</Text>
      <Text style={{ fontSize: 13, color: renk.metin, fontWeight: "600" }} numberOfLines={1}>
        {deger}
      </Text>
    </View>
  );
}

function YeniMusteri({ kapat, eklendi }: { kapat: () => void; eklendi: () => void }) {
  const [ad, setAd] = useState("");
  const [tel, setTel] = useState("");
  const [eposta, setEposta] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const kaydet = async () => {
    setYukleniyor(true);
    setHata(null);
    try {
      await musteriEkle({ fullName: ad.trim(), phoneNumber: tel.trim(), email: eposta.trim() || null });
      eklendi();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Eklenemedi.");
    } finally {
      setYukleniyor(false);
    }
  };
  return (
    <View style={styles.kart}>
      <Text style={yazi.altBaslik}>Yeni müşteri</Text>
      <Text style={yazi.soluk}>Müşteri bu numarayla SMS koduyla giriş yapıp teknesini ekleyebilir.</Text>
      <MetinGirdisi etiket="Ad soyad" value={ad} onChangeText={setAd} placeholder="Ayşe Demir" />
      <MetinGirdisi etiket="Telefon" value={tel} onChangeText={setTel} placeholder="05xx xxx xx xx" keyboardType="phone-pad" />
      <MetinGirdisi etiket="E-posta (isteğe bağlı)" value={eposta} onChangeText={setEposta} keyboardType="email-address" autoCapitalize="none" />
      {hata ? <Text style={{ color: renk.hata, fontWeight: "600" }}>{hata}</Text> : null}
      <Dugme yazi="Müşteriyi ekle" basildi={kaydet} yukleniyor={yukleniyor} pasif={ad.trim().length < 3 || tel.trim().length < 10} />
      <Dugme ikincil yazi="Vazgeç" basildi={kapat} />
    </View>
  );
}

const styles = StyleSheet.create({
  kart: { backgroundColor: renk.kart, borderRadius: yaricap.md, borderWidth: 1, borderColor: renk.kenarlik, padding: bosluk.lg, gap: bosluk.md },
  musteri: { flexDirection: "row", gap: bosluk.md, alignItems: "flex-start" },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: renk.cipArkaplan, alignItems: "center", justifyContent: "center" },
  avatarYazi: { color: renk.birincil, fontWeight: "800" },
  sayi: { fontSize: 12, fontWeight: "700", color: renk.metin, backgroundColor: renk.arkaplan, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  tekne: { borderTopWidth: 1, borderTopColor: renk.kenarlik, paddingTop: bosluk.md, gap: 4 },
  rozet: { fontSize: 11, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  bakim: { flexDirection: "row", gap: bosluk.sm, marginTop: 4 },
});
