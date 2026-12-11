
import { API_URL } from "./config";
import { jetonYonetici } from "./jetonYonetici";

type Zarf<T> = {
  success: boolean;
  data: T | null;
  error: { message: string; retryAfterSeconds?: number; attemptsLeft?: number; code?: string } | null;
};

export class ApiHatasi extends Error {
  // ek: sunucunun gönderdiği ayrıntılar (ör. şifre kilidinde kalan saniye).
  constructor(mesaj: string, public durum: number, public ek: { retryAfterSeconds?: number; attemptsLeft?: number; code?: string } = {}) {
    super(mesaj);
  }
}

// İstek bu süreden uzun sürerse kesilir; aksi hâlde yanlış adres veya kapalı sunucuda ekran dakikalarca bekler.
const ZAMAN_ASIMI_MS = 20_000;

// Sunucu düzgün bir hata mesajı göndermediğinde HTTP durumuna göre anlaşılır Türkçe mesaj.
export function durumMesaji(durum: number): string {
  if (durum === 401) return "Oturumunuzun süresi doldu, lütfen tekrar giriş yapın.";
  if (durum === 403) return "Bu işlem için yetkiniz yok.";
  if (durum === 404) return "İstenen kayıt veya özellik sunucuda bulunamadı.";
  if (durum === 429) return "Çok fazla istek gönderildi, biraz bekleyip tekrar deneyin.";
  if (durum >= 500) return "Sunucuda bir sorun oluştu, biraz sonra tekrar deneyin.";
  return "Beklenmeyen bir hata oluştu.";
}

async function gonder(
  yol: string,
  secenekler: RequestInit,
  token: string | null
): Promise<Response> {
  const adres = `${API_URL}${yol}`;

  console.log("[Miço API] İstek adresi:", adres);

  const kesici = new AbortController();
  const zamanlayici = setTimeout(() => kesici.abort(), ZAMAN_ASIMI_MS);

  try {
    return await fetch(adres, {
      ...secenekler,
      signal: secenekler.signal ?? kesici.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...secenekler.headers,
      },
    });
  } catch (error) {
    // Kullanıcıya Türkçe mesaj gösteriliyor; burada yalnız geliştirici için not düşülür (console.error
    // geliştirme modunda ekrana kırmızı hata kutusu çıkarır, gösterimde kafa karıştırır).
    console.log("[Miço API] Bağlantı hatası:", adres, String(error));
    // "Network request failed" gibi İngilizce sistem mesajı yerine kullanıcının anlayacağı açıklama.
    const zamanAsimi = kesici.signal.aborted;
    throw new ApiHatasi(
      zamanAsimi
        ? "Sunucu yanıt vermedi. İnternet bağlantınızı kontrol edip tekrar deneyin."
        : "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin; sorun sürerse uygulamanın sunucu adresi (EXPO_PUBLIC_API_URL) yanlış olabilir.",
      0
    );
  } finally {
    clearTimeout(zamanlayici);
  }
}

export async function istek<T>(
  yol: string,
  secenekler: RequestInit = {},
  anonim = false
): Promise<T> {
  if (!API_URL) {
    throw new ApiHatasi("API adresi ayarlanmadı. .env dosyasına EXPO_PUBLIC_API_URL yazıp Expo'yu yeniden başlatın.", 0);
  }

  let token = anonim ? null : jetonYonetici.erisimOku();
  let yanit = await gonder(yol, secenekler, token);

  if (yanit.status === 401 && token) {
    token = await jetonYonetici.yenile();

    if (token) {
      yanit = await gonder(yol, secenekler, token);
    } else {
      jetonYonetici.oturumuKapat();
    }
  }

  let govde: Zarf<T> | null = null;

  try {
    govde = (await yanit.json()) as Zarf<T>;
  } catch {}

  if (!yanit.ok || !govde?.success) {
    throw new ApiHatasi(
      govde?.error?.message ?? durumMesaji(yanit.status),
      yanit.status,
      { retryAfterSeconds: govde?.error?.retryAfterSeconds, attemptsLeft: govde?.error?.attemptsLeft, code: govde?.error?.code }
    );
  }

  return govde.data as T;
}
