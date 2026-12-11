import { TakvimEkrani } from "@/components/TakvimEkrani";

// Müşteri takvimi: keşif randevuları ve işler gününe göre.
export default function MusteriTakvim() {
  return <TakvimEkrani detayYolu="/(musteri)/is/[id]" geriDugmesi />;
}
