// Canlı API adresi tek yerde tutulur. Adres netleşince .env içinde
// EXPO_PUBLIC_API_URL olarak verilir (örn. https://.../api değil, sadece taban adres).
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

// YALNIZ DEMO İÇİN: dolu ise ekranlarda keşif bedeli API'dekinin yerine bu tutarla gösterilir.
// Gerçek tahsilat tutarını DEĞİŞTİRMEZ (o backend'dedir). Yayın sürümünde boş bırakılmalıdır.
const demoTutar = Number(process.env.EXPO_PUBLIC_DEMO_KESIF_BEDELI);
export const DEMO_KESIF_BEDELI: number | null = Number.isFinite(demoTutar) && demoTutar > 0 ? demoTutar : null;