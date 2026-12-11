// Telefon girişi: Türkiye cep numarası 05XXXXXXXXX biçiminde, tam 11 hane.

// Yazılanı yalnız rakama indirir ve 11 haneyle sınırlar; "+90 5.." (otomatik doldurma) "05.." yapılır.
export function telefonSade(girdi: string): string {
  let rakamlar = girdi.replace(/\D/g, "");
  if (rakamlar.startsWith("905") && rakamlar.length >= 12) rakamlar = `0${rakamlar.slice(2)}`;
  return rakamlar.slice(0, 11);
}

export const telefonGecerliMi = (telefon: string) => /^05\d{9}$/.test(telefon);

// Yazarken gösterilecek uyarı; boşsa ya da numara tamamsa null.
export function telefonUyarisi(telefon: string): string | null {
  if (telefon.length === 0 || telefonGecerliMi(telefon)) return null;
  if (!"05".startsWith(telefon.slice(0, 2))) return "Numara 05 ile başlamalı.";
  return `Numara 11 haneli olmalı (${telefon.length}/11).`;
}
