import * as SecureStore from "expo-secure-store";

// Yalnızca refresh token telefonun şifreli deposunda (iOS Keychain / Android Keystore) tutulur.
// Access token (15 dk) sadece bellekte durur; uygulama kapanınca refresh token ile yenilenir.
const ANAHTAR = "micousta.refreshToken";

export async function refreshTokenOku(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(ANAHTAR);
  } catch {
    return null;
  }
}

export async function refreshTokenYaz(token: string): Promise<void> {
  await SecureStore.setItemAsync(ANAHTAR, token);
}

export async function refreshTokenSil(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(ANAHTAR);
  } catch {
    // Silinemediyse sonraki açılışta refresh reddedilir ve oturum zaten kapanır.
  }
}
