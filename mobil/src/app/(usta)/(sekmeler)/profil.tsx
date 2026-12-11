import { ProfilEkrani } from "@/components/ProfilEkrani";
import { UstaProfilKarti } from "@/components/UstaProfilKarti";

// Usta profili: ortak profil ekranı + usta kartı (istatistik, müsaitlik, uzmanlık, sertifikalar).
export default function UstaProfil() {
  return <ProfilEkrani ek={<UstaProfilKarti />} />;
}
