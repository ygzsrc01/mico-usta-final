import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { randevuDegisikligiGeriCek, randevuDegisikligiIste } from "@/lib/api/talepler";
import type { TalepDetayi } from "@/lib/api/tipler";
import { gunKodu, gunYaz } from "@/lib/tarih";
import { bosluk, renk, yaricap, yazi } from "@/theme";
import { Dugme } from "./Dugme";
import { MetinGirdisi } from "./MetinGirdisi";
import { TarihSecici } from "./TarihSecici";

// Randevu değişikliği: müşteri yeni gün ister (randevu hemen değişmez, yönetici karar verir);
// bekleyen istek varsa gösterilir ve geri çekilebilir. Yalnız usta işe başlamadan önce sunulur.
export function RandevuDegisikligi({ talep, yenile }: { talep: TalepDetayi; yenile: () => void }) {
  const [acik, setAcik] = useState(false);
  const [gun, setGun] = useState<string | null>(null);
  const [neden, setNeden] = useState("");
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  if (!["Requested", "Quoted", "Approved"].includes(talep.status)) return null;
  const bekleyen = talep.pendingAppointmentChange;

  const calistir = async (is: () => Promise<unknown>) => {
    setHata(null);
    setYukleniyor(true);
    try {
      await is();
      setAcik(false);
      setGun(null);
      setNeden("");
      yenile();
    } catch (e) {
      setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");
    } finally {
      setYukleniyor(false);
    }
  };

  const hataYazisi = hata ? <Text style={styles.hata}>{hata}</Text> : null;

  if (bekleyen) {
    return (
      <View style={styles.kutu}>
        <Text style={styles.baslik}>Randevu değişikliği isteğiniz bekliyor</Text>
        <Text style={yazi.govde}>İstenen gün: {gunYaz(bekleyen.requestedAppointmentDate)}</Text>
        {bekleyen.reason ? <Text style={yazi.soluk}>{bekleyen.reason}</Text> : null}
        <Text style={yazi.soluk}>Randevunuz yönetici karar verene kadar değişmez.</Text>
        {hataYazisi}
        <Dugme ikincil yazi="İsteği geri çek" yukleniyor={yukleniyor} basildi={() => void calistir(() => randevuDegisikligiGeriCek(talep.id))} />
      </View>
    );
  }

  return (
    <View style={styles.kutu}>
      <Text style={styles.baslik}>Randevu</Text>
      {acik ? (
        <>
          <Text style={yazi.soluk}>Yeni günü seçin. Yönetici isteğinizi değerlendirip randevuyu günceller.</Text>
          <TarihSecici secili={gun} sec={setGun} />
          <MetinGirdisi etiket="Neden (isteğe bağlı)" value={neden} onChangeText={setNeden} placeholder="O gün teknede olamayacağım" maxLength={500} />
          {hataYazisi}
          <Dugme
            yazi="Değişiklik iste"
            yukleniyor={yukleniyor}
            pasif={!gun || gun === gunKodu(new Date(`${talep.appointmentDate}T00:00:00`))}
            basildi={() => gun && void calistir(() => randevuDegisikligiIste(talep.id, gun, neden.trim() || null))}
          />
          <Dugme ikincil yazi="Vazgeç" basildi={() => setAcik(false)} />
        </>
      ) : (
        <>
          <Text style={yazi.soluk}>Randevu günü size uymuyorsa değişiklik isteyebilirsiniz.</Text>
          <Dugme ikincil yazi="Randevu değişikliği iste" basildi={() => setAcik(true)} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: {
    backgroundColor: renk.kart,
    borderRadius: yaricap.md,
    borderWidth: 1,
    borderColor: renk.kenarlik,
    padding: bosluk.lg,
    gap: bosluk.md,
  },
  baslik: { fontSize: 17, fontWeight: "800", color: renk.metin },
  hata: { color: renk.hata, fontWeight: "600" },
});
