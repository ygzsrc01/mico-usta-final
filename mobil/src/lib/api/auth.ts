import { istek } from "./client";
import type { OtpSonucu, Tokenlar } from "./tipler";

export type GirisRolu = "Customer" | "Technician" | "Admin";

const govde = (nesne: object): RequestInit => ({ method: "POST", body: JSON.stringify(nesne) });

// Giriş uçları anonimdir: token eklenmez.
export const otpIste = (phone: string) =>
  istek<OtpSonucu>("/api/auth/otp/request", govde({ phone }), true);

// expectedRole: giriş ekranında seçilen rol; sunucu numaranın o rolde bir hesabı olduğunu doğrular (usta/yönetici hesabı yeni açılmaz).
export const otpDogrula = (phone: string, code: string, expectedRole?: GirisRolu) =>
  istek<Tokenlar>("/api/auth/otp/verify", govde({ phone, code, expectedRole }), true);

export const googleIleGiris = (idToken: string) =>
  istek<Tokenlar>("/api/auth/google", govde({ idToken }), true);

export const tokenYenile = (refreshToken: string) =>
  istek<Tokenlar>("/api/auth/refresh", govde({ refreshToken }), true);

export const oturumuKapat = (refreshToken: string) =>
  istek<null>("/api/auth/logout", govde({ refreshToken }), true);

export type KayitBilgisi = { role: "Customer" | "Technician"; fullName: string; phone: string; email: string; password: string };

// Kayıt: form kaydedilir ve numaraya SMS kodu gider; hesap kod doğrulanınca açılır.
export const kayitOl = (b: KayitBilgisi) => istek<OtpSonucu>("/api/auth/register", govde(b), true);
export const kayitDogrula = (phone: string, code: string) => istek<Tokenlar>("/api/auth/register/verify", govde({ phone, code }), true);
export const sifreyleGiris = (phone: string, password: string, expectedRole?: GirisRolu) =>
  istek<Tokenlar>("/api/auth/login", govde({ phone, password, expectedRole }), true);
export const sifreSifirla = (phone: string, code: string, newPassword: string) =>
  istek<Tokenlar>("/api/auth/password/reset", govde({ phone, code, newPassword }), true);
