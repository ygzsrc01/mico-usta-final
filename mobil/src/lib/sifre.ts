// Şifre kuralı (sunucudaki kuralla aynı): en az 8 karakter, en az bir harf ve bir rakam.
export const SIFRE_KURALI = "Şifre en az 8 karakter olmalı; en az bir harf ve bir rakam içermeli.";

export const sifreGecerliMi = (s: string) => s.length >= 8 && s.length <= 72 && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s) && /\d/.test(s);

export const epostaGecerliMi = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// 125 sn → "2:05"
export const kalanSure = (sn: number) => `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}`;
