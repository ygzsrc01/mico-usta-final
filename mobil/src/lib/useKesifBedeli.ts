import { DEMO_KESIF_BEDELI } from "./api/config";
import { fiyatiGetir } from "./api/katalog";
import { useVeri } from "./useVeri";

// Ekranların göstereceği keşif bedeli: normalde canlı API'den (GET /api/pricing),
// demo ayarı açıksa o tutar. `demo: true` ise ekran bunu kullanıcıya belli etmelidir.
// `gercek` her zaman API'nin söylediği tutardır: talep akışı ödeme gerekip gerekmediğine bununla karar verir.
export function useKesifBedeli() {
  const fiyat = useVeri(fiyatiGetir);
  const apiTutari = fiyat.veri?.standard.totalAmount ?? null;
  return {
    tutar: DEMO_KESIF_BEDELI ?? apiTutari,
    gercek: apiTutari,
    demo: DEMO_KESIF_BEDELI !== null,
  };
}
