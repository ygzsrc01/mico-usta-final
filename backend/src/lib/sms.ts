// SMS gönderim katmanı. Hangi sağlayıcının kullanılacağı .env'deki SMS_SAGLAYICI ile seçilir:
//   konsol (varsayılan) → SMS gönderilmez, kod backend terminaline yazılır (geliştirme/test)
//   netgsm              → NetGSM REST v2 API ile gerçek SMS gönderilir
//
// NetGSM için gerekenler (NetGSM panelinden alınır):
//   NETGSM_KULLANICI   API kullanıcı kodu (genelde 850xxxxxxx)
//   NETGSM_SIFRE       API şifresi (alt kullanıcı oluşturup API yetkisi verin)
//   NETGSM_BASLIK      Onaylı gönderici adı (msgheader), ör. MICOUSTA
// Not: OTP gibi işlem mesajları için NetGSM'de ayrıca "OTP SMS" paketi de var; o pakete geçilirse
// yalnız netgsmIleGonder fonksiyonu değişir, uygulamanın geri kalanı etkilenmez.

export type SmsSonucu = { gonderildi: boolean; saglayici: string; referans?: string };

// "+90 532 123 45 67" → "905321234567"
export function telefonuUluslararasiYap(telefon: string) {
  const rakamlar = telefon.replace(/\D/g, "");
  if (rakamlar.startsWith("90") && rakamlar.length === 12) return rakamlar;
  if (rakamlar.startsWith("0") && rakamlar.length === 11) return `9${rakamlar}`;
  if (rakamlar.length === 10) return `90${rakamlar}`;
  return rakamlar;
}

async function netgsmIleGonder(telefon: string, mesaj: string): Promise<SmsSonucu> {
  const kullanici = process.env.NETGSM_KULLANICI;
  const sifre = process.env.NETGSM_SIFRE;
  const baslik = process.env.NETGSM_BASLIK;
  if (!kullanici || !sifre || !baslik) {
    throw new Error("NETGSM_KULLANICI, NETGSM_SIFRE ve NETGSM_BASLIK .env dosyasında tanımlı olmalı.");
  }

  const yanit = await fetch("https://api.netgsm.com.tr/sms/rest/v2/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${kullanici}:${sifre}`).toString("base64")}`,
    },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      msgheader: baslik,
      encoding: "TR",
      messages: [{ msg: mesaj, no: telefonuUluslararasiYap(telefon) }],
    }),
  });

  const govde: any = await yanit.json().catch(() => null);
  // NetGSM başarılı gönderimde "00" kodu ve bir jobid döndürür; diğer kodlar hatadır (20, 30, 40, 50, 70...).
  if (!yanit.ok || govde?.code !== "00") {
    throw new Error(`NetGSM gönderim hatası: HTTP ${yanit.status}, kod ${govde?.code ?? "?"} ${govde?.description ?? ""}`.trim());
  }
  return { gonderildi: true, saglayici: "netgsm", referans: String(govde.jobid ?? "") };
}

export async function smsGonder(telefon: string, mesaj: string): Promise<SmsSonucu> {
  const saglayici = (process.env.SMS_SAGLAYICI || "konsol").toLowerCase();

  if (saglayici === "netgsm") return netgsmIleGonder(telefon, mesaj);

  console.log(`[SMS · konsol] ${telefon}: ${mesaj}`);
  return { gonderildi: false, saglayici: "konsol" };
}

export const otpMesaji = (kod: string) =>
  `Miço Usta doğrulama kodunuz: ${kod}. Kod 5 dakika geçerlidir, kimseyle paylaşmayın.`;
