import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

type Durum<T> = { veri: T | null; yukleniyor: boolean; hata: string | null };

// Küçük veri çekme kancası: yükleniyor / hata / veri durumlarını yönetir, yenile() ile tekrar dener.
export function useVeri<T>(getir: () => Promise<T>) {
  const [durum, setDurum] = useState<Durum<T>>({ veri: null, yukleniyor: true, hata: null });

  const yenile = useCallback(() => {
    setDurum((d) => ({ ...d, yukleniyor: true, hata: null }));
    getir()
      .then((veri) => setDurum({ veri, yukleniyor: false, hata: null }))
      .catch((e: unknown) =>
        setDurum({ veri: null, yukleniyor: false, hata: e instanceof Error ? e.message : "Bağlantı hatası." }),
      );
  }, [getir]);

  // Arka plan yenilemesi: yükleniyor göstergesi çıkmaz, hata olursa ekrandaki veri korunur.
  const sessizYenile = useCallback(() => {
    getir()
      .then((veri) => setDurum({ veri, yukleniyor: false, hata: null }))
      .catch(() => undefined);
  }, [getir]);

  useEffect(yenile, [yenile]);
  return { ...durum, yenile, sessizYenile };
}

// Ekrana geri dönüldüğünde (ör. düzenleme ekranından) veriyi yeniler. İlk açılışta useVeri zaten çektiği için atlar.
export function useOdaktaYenile(yenile: () => void) {
  const ilk = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (ilk.current) {
        ilk.current = false;
        return;
      }
      yenile();
    }, [yenile]),
  );
}

// Ekran açıkken ve "aktif" doğruyken veriyi belirli aralıkla sessizce yeniler (ör. devam eden işte ustanın notları).
// Ekrandan çıkılınca durur, böylece arka planda gereksiz istek atılmaz.
export function useAralikliYenile(yenile: () => void, aralikMs: number, aktif = true) {
  useFocusEffect(
    useCallback(() => {
      if (!aktif) return;
      const zamanlayici = setInterval(yenile, aralikMs);
      return () => clearInterval(zamanlayici);
    }, [yenile, aralikMs, aktif]),
  );
}
