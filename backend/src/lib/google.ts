import { OAuth2Client } from "google-auth-library";

export type GoogleKimlik = { sub: string; email: string; emailDogrulandi: boolean; ad: string | null };

// Google kimlik jetonunu (ID token) doğrular. Kabul edilen istemci kimlikleri GOOGLE_CLIENT_IDS içindedir
// (virgülle ayrılmış: web, Android, iOS). Jeton bu kimliklerden biri için üretilmiş olmalıdır.
async function gercekDogrula(idToken: string): Promise<GoogleKimlik> {
  const kimlikler = (process.env["GOOGLE_CLIENT_IDS"] ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  if (kimlikler.length === 0) throw new Error("Google ile giriş yapılandırılmamış (GOOGLE_CLIENT_IDS).");
  const bilet = await new OAuth2Client().verifyIdToken({ idToken, audience: kimlikler });
  const yuk = bilet.getPayload();
  if (!yuk?.sub || !yuk.email) throw new Error("Google jetonu geçersiz.");
  return { sub: yuk.sub, email: yuk.email.toLowerCase(), emailDogrulandi: yuk.email_verified === true, ad: yuk.name ?? null };
}

let dogrulayici = gercekDogrula;
export const googleDogrula = (idToken: string) => dogrulayici(idToken);
export const googleYapilandirildiMi = () => Boolean(process.env["GOOGLE_CLIENT_IDS"]?.trim());
// Yalnız testler için: gerçek Google'a gitmeden sahte doğrulayıcı koyar.
export function googleDogrulayiciAyarla(f: typeof gercekDogrula | null) {
  dogrulayici = f ?? gercekDogrula;
}
