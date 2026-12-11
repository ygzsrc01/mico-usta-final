import { TakvimEkrani } from "@/components/TakvimEkrani";

// Usta takvimi: atanan işler randevu gününe göre.
export default function UstaTakvim() {
  return <TakvimEkrani detayYolu="/(usta)/is/[id]" />;
}
