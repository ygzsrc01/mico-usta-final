// Cihazın yerel gününe göre "YYYY-MM-DD" üretir (backend randevuyu yerel takvim günü olarak bekler).
const iki = (n: number) => String(n).padStart(2, "0");
export const gunKodu = (d: Date) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;

// Bugünden başlayan `adet` gün: çipte "Bugün", "Yarın", "Cmt 21 Kas" gibi görünür.
export function gunler(adet: number): { id: string; ad: string }[] {
  const bugun = new Date();
  return Array.from({ length: adet }, (_, i) => {
    const d = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() + i);
    const ad =
      i === 0 ? "Bugün" : i === 1 ? "Yarın" : d.toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "short" });
    return { id: gunKodu(d), ad };
  });
}

// "2026-03-18" → "18 Mart 2026"
export function gunYaz(kod: string): string {
  const [y, a, g] = kod.split("-").map(Number);
  return new Date(y, a - 1, g).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}
