// Uygulamanın renkleri ve ölçüleri. Renk değişikliği yalnız buradan yapılır (devir raporu 16.6).
// Tema (10.12.2026): baskın antrasit + deniz turkuazı, sıcak kum zemin, ikinci vurgu mercan.
// Beyaz yazı taşıyan renkler (birincil, mercan, antrasit) WCAG AA kontrastını (4.5:1) sağlar;
// parlak tonlar (birincilParlak, mercanParlak) yalnız simge ve süslemelerde kullanılır.
export const renk = {
  birincil: "#0A7F8B", // turkuaz: bağlantılar, seçili durumlar, ikincil düğme yazısı (beyaz üstünde 4.75:1)
  birincilParlak: "#0E9AA7", // simgeler, koyu zemindeki vurgular
  birincilAcik: "#E4F2F1", // okunmamış bildirim, seçili kart zemini
  birincilKoyu: "#1E2A30", // antrasit: giriş ekranı, üst alanlar, alt sekme çubuğu
  koyuKart: "#2A3840", // antrasit zemin üstündeki kart / giriş kutusu
  koyuKenarlik: "#3B4B54",
  koyuUzeriSoluk: "#B9C3C7", // antrasit zemin üstündeki ikincil yazı (8:1)
  mercan: "#C2492A", // ana eylem düğmeleri (beyaz yazıyla 4.9:1)
  mercanParlak: "#E8734A", // etiket, süsleme
  mercanAcik: "#FBE9E2",
  arkaplan: "#F6F1E8", // sıcak kum / kırık beyaz
  kart: "#FFFFFF",
  kenarlik: "#E7DED0",
  metin: "#1E2A30",
  metinSoluk: "#6B6458", // kum zeminde 5.3:1
  cipArkaplan: "#E4F2F1",
  vurgu: "#C2492A", // bildirim zili, dikkat etiketleri
  basari: "#2E8B5E",
  hata: "#C93838",
} as const;

// Başlık yazı tipi (Google Fonts: Fraunces). Yüklenemezse sistem yazı tipi kullanılır.
export const baslikYaziTipi = "Fraunces_600SemiBold";

export const bosluk = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const yaricap = { sm: 10, md: 16, lg: 24, tam: 999 } as const;

export const yazi = {
  baslik: { fontSize: 26, fontFamily: baslikYaziTipi, color: renk.metin },
  altBaslik: { fontSize: 17, fontWeight: "700" as const, color: renk.metin },
  govde: { fontSize: 15, color: renk.metin },
  soluk: { fontSize: 13, color: renk.metinSoluk },
  ustEtiket: { fontSize: 11, fontWeight: "700" as const, letterSpacing: 1.2, color: renk.birincil, textTransform: "uppercase" as const },
};
