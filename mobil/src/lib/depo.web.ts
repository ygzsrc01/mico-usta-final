// Tarayıcı sürümü (localhost:8081): expo-secure-store web'de çalışmadığı için refresh token tarayıcının
// oturum deposunda (sessionStorage) tutulur. Telefonda depo.ts (Keychain / Keystore) kullanılır.
//
// sessionStorage seçildi: sekme kapanınca oturum da kapanır. Ortak bilgisayarda (ör. sunum salonu) açık kalan
// oturum riski böylece azalır. Sayfa yenilense de oturum sürer.
const ANAHTAR = "micousta.refreshToken";

function depo(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export async function refreshTokenOku(): Promise<string | null> {
  return depo()?.getItem(ANAHTAR) ?? null;
}

export async function refreshTokenYaz(token: string): Promise<void> {
  depo()?.setItem(ANAHTAR, token);
}

export async function refreshTokenSil(): Promise<void> {
  depo()?.removeItem(ANAHTAR);
}
