import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";
import { BosDurum } from "@/components/BosDurum";
import { Ekran } from "@/components/Ekran";
import { GeriBasligi } from "@/components/GeriBasligi";
import { TalepKarti } from "@/components/TalepKarti";
import { VeriDurumu } from "@/components/VeriDurumu";
import { ustaAta, yoneticiTalepleri } from "@/lib/api/yonetici";
import { useVeri } from "@/lib/useVeri";
import { Uyari } from "@/lib/uyari";
import { renk, yazi } from "@/theme";

// Ustalar listesinden "İş ata": teklif verilmemiş (usta atanabilir) talepler listelenir, dokununca bu ustaya atanır.
export default function IsAta() {
  const { ustaId, ad } = useLocalSearchParams<{ ustaId: string; ad?: string }>();
  const router = useRouter();
  const talepler = useVeri(useCallback(() => yoneticiTalepleri({ durum: "Requested" }), []));
  const [hata, setHata] = useState<string | null>(null);
  const liste = (talepler.veri ?? []).filter((t) => t.technicianId !== ustaId);

  const ata = (id: string, kod: string) =>
    Uyari.alert("İş ata", `${kod} ${ad ?? "ustaya"} atansın mı? Usta bildirim alır ve kabul etmesi beklenir.`, [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Ata",
        onPress: async () => {
          try {
            await ustaAta(id, ustaId);
            router.back();
          } catch (e) {
            setHata(e instanceof Error ? e.message : "Atanamadı.");
          }
        },
      },
    ]);

  return (
    <Ekran yenile={talepler.yenile}>
      <GeriBasligi baslik={`İş ata${ad ? ` · ${ad}` : ""}`} />
      <Text style={yazi.soluk}>Teklif verilmemiş talepler. Ustası olmayanlar ve başka ustada kabul bekleyenler listelenir.</Text>
      {hata ? <Text style={{ color: renk.hata, fontWeight: "600" }}>{hata}</Text> : null}
      <VeriDurumu yukleniyor={talepler.yukleniyor} hata={talepler.hata} yenile={talepler.yenile} />
      {talepler.veri && liste.length === 0 ? <BosDurum simge="clipboard-check-outline" baslik="Atanacak iş yok" aciklama="Yeni talepler geldiğinde burada görünür." /> : null}
      {liste.map((t) => (
        <TalepKarti
          yonetici
          key={t.id}
          talep={t}
          uyari={!t.technicianId ? "Usta atanmadı" : `Şu an: ${t.assignedTechnicianName ?? "başka usta"}`}
          basildi={() => ata(t.id, t.code)}
        />
      ))}
    </Ekran>
  );
}
