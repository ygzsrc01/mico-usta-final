import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { AramaKutusu } from "@/components/AramaKutusu";
import { Dugme } from "@/components/Dugme";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { KategoriCipleri } from "@/components/KategoriCipleri";
import { MarinaSecici } from "@/components/MarinaSecici";
import { MetinGirdisi } from "@/components/MetinGirdisi";
import { TarihSecici } from "@/components/TarihSecici";
import { TercihSatiri } from "@/components/TercihSatiri";
import { VeriDurumu } from "@/components/VeriDurumu";
import { kategorileriGetir } from "@/lib/api/katalog";
import { servisEmriOlustur, ustalariGetir, yonetimMusterileri } from "@/lib/api/yonetici";
import { sadelestir } from "@/lib/metin";
import { gunKodu } from "@/lib/tarih";
import { useVeri } from "@/lib/useVeri";
import { Uyari } from "@/lib/uyari";
import { bosluk, renk, yazi } from "@/theme";

// Yeni servis emri (yönetici): müşteri adına talep açar (ör. telefonla gelen istek). Usta seçilirse hemen atanır.
export default function YeniServisEmri() {
  const router = useRouter();
  const musteriler = useVeri(yonetimMusterileri);
  const kategoriler = useVeri(kategorileriGetir);
  const ustalar = useVeri(ustalariGetir);
  const yarin = new Date();
  yarin.setDate(yarin.getDate() + 1);

  const [arama, setArama] = useState("");
  const [musteriId, setMusteriId] = useState<string | null>(null);
  const [tekneId, setTekneId] = useState<string | null>(null);
  const [kategoriId, setKategoriId] = useState<string | null>(null);
  const [marinaId, setMarinaId] = useState<string | null>(null);
  const [gun, setGun] = useState(gunKodu(yarin));
  const [not, setNot] = useState("");
  const [acil, setAcil] = useState(false);
  const [ustaId, setUstaId] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);

  const musteri = (musteriler.veri ?? []).find((m) => m.id === musteriId);
  const bulunan = useMemo(() => {
    const a = sadelestir(arama.trim());
    return (musteriler.veri ?? []).filter((m) => m.boats.length > 0 && (!a || sadelestir(`${m.fullName ?? ""} ${m.phoneNumber ?? ""}`).includes(a))).slice(0, 8);
  }, [musteriler.veri, arama]);

  const olustur = async () => {
    if (!musteriId || !tekneId || !kategoriId || !marinaId) return setHata("Müşteri, tekne, kategori ve marina seçin.");
    setHata(null);
    setYukleniyor(true);
    try {
      const s = await servisEmriOlustur({ customerId: musteriId, boatId: tekneId, serviceCategoryId: kategoriId, marinaId, appointmentDate: gun, note: not.trim() || null, isPriority: acil, technicianId: ustaId });
      Uyari.alert("Servis emri oluşturuldu", `${s.code} · müşteriye bildirim gönderildi${ustaId ? ", usta atandı" : ""}.`, [
        { text: "Tamam", onPress: () => router.replace({ pathname: "/(yonetici)/is/[id]", params: { id: s.serviceRequestId } }) },
      ]);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Oluşturulamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  return (
    <Ekran>
      <GeriBasligi baslik="Yeni servis emri" />
      <VeriDurumu yukleniyor={musteriler.yukleniyor} hata={musteriler.hata} yenile={musteriler.yenile} />

      <Text style={yazi.altBaslik}>1. Müşteri</Text>
      {musteri ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: bosluk.sm }}>
          <Text style={[yazi.govde, { flex: 1, fontWeight: "700" }]}>
            {musteri.fullName} · {musteri.phoneNumber?.replace("+90", "0")}
          </Text>
          <Text style={{ color: renk.birincil, fontWeight: "700" }} onPress={() => (setMusteriId(null), setTekneId(null))}>
            Değiştir
          </Text>
        </View>
      ) : (
        <>
          <AramaKutusu deger={arama} degisti={setArama} ipucu="Müşteri adı veya telefon" />
          <KategoriCipleri cipler={bulunan.map((m) => ({ id: m.id, ad: m.fullName ?? m.phoneNumber ?? "Müşteri" }))} secili={musteriId} sec={(id) => id && setMusteriId(id)} />
        </>
      )}

      {musteri ? (
        <>
          <Text style={yazi.altBaslik}>2. Tekne</Text>
          <KategoriCipleri cipler={musteri.boats.map((b) => ({ id: b.id, ad: b.name }))} secili={tekneId} sec={(id) => setTekneId(id)} />
        </>
      ) : null}

      <Text style={yazi.altBaslik}>3. Hizmet kategorisi</Text>
      <KategoriCipleri cipler={(kategoriler.veri ?? []).map((k) => ({ id: k.id, ad: k.name }))} secili={kategoriId} sec={(id) => setKategoriId(id)} />

      <MarinaSecici etiket="Marina" deger={marinaId} degisti={setMarinaId} zorunlu />
      <Text style={yazi.altBaslik}>Randevu günü</Text>
      <TarihSecici secili={gun} sec={setGun} />
      <MetinGirdisi etiket="Talep açıklaması" value={not} onChangeText={setNot} placeholder="Müşteri telefonda motorun hararet yaptığını söyledi." multiline style={{ height: 90, paddingTop: bosluk.md, textAlignVertical: "top" }} />
      <TercihSatiri baslik="Acil" aciklama="Usta listesinde öne çıkar." deger={acil} degisti={setAcil} />

      <Text style={yazi.altBaslik}>Usta (isteğe bağlı)</Text>
      <KategoriCipleri
        cipler={[{ id: null, ad: "Sonra ata" }, ...(ustalar.veri ?? []).map((u) => ({ id: u.id, ad: `${u.fullName ?? "Usta"} · ${u.openJobCount === 0 ? "müsait" : `${u.openJobCount} iş`}` }))]}
        secili={ustaId}
        sec={setUstaId}
      />

      {hata ? <Text style={{ color: renk.hata, fontWeight: "600" }}>{hata}</Text> : null}
      <Dugme yazi="Servis emrini oluştur" basildi={olustur} yukleniyor={yukleniyor} pasif={!musteriId || !tekneId || !kategoriId || !marinaId} />
    </Ekran>
  );
}
