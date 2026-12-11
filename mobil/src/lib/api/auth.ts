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
