import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { tekneAboneligiGetir } from "@/lib/api/abonelik";
import { giderler, giderOzeti, motorSaatiGecmisi, servisKayitlari } from "@/lib/api/karne";
import type { Tekne } from "@/lib/api/tipler";
import { tekneTipiAdi } from "@/components/TekneFormu";
import { giderEtiketi } from "@/lib/giderKategorisi";
import { paraYaz } from "@/lib/metin";
import { gunYaz } from "@/lib/tarih";

const k = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Tekne raporu: teknik kimlik, abonelik, servis geçmişi (yapılan işler, parçalar, notlar), motor saati ve giderler.
// Telefonda PDF olarak oluşturulup paylaşılır; web'de tarayıcının yazdır penceresi açılır ("PDF olarak kaydet").
export async function tekneRaporuOlustur(t: Tekne) {
  const [servis, gider, ozet, saat, abonelik] = await Promise.all([
    servisKayitlari(t.id),
    giderler(t.id),
    giderOzeti(t.id),
    motorSaatiGecmisi(t.id),
    tekneAboneligiGetir(t.id),
  ]);
  const tarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const kimlik: [string, string | null | undefined][] = [
    ["Tekne adı", t.name],
    ["Marka / model", [t.manufacturer, t.model].filter(Boolean).join(" ")],
    ["Tekne tipi", tekneTipiAdi(t.boatType)],
    ["Üretim yılı", t.productionYear ? String(t.productionYear) : null],
    ["Boy", t.lengthInMeters ? `${t.lengthInMeters} m` : null],
    ["Motor", [t.engineManufacturer, t.engineModel].filter(Boolean).join(" ")],
    ["Motor saati", t.engineHours ? `${t.engineHours.hours} saat` : null],
    ["Gövde numarası", t.hullNumber],
    ["Kayıt limanı", t.registryPort],
    ["Bağlama yeri", [t.homeMarinaName, t.berthNumber].filter(Boolean).join(" · ")],
  ];
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${k(t.name)} · Tekne raporu</title>
<style>
body{font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1E2A30;margin:32px;font-size:12px}
h1{font-family:Georgia,serif;font-size:28px;margin:0}h2{font-size:15px;margin:24px 0 8px;border-bottom:2px solid #0E9AA7;padding-bottom:4px}
.ust{background:#1E2A30;color:#fff;padding:20px;border-radius:10px}.ust p{margin:4px 0;color:#B9C3C7}
table{width:100%;border-collapse:collapse}td,th{padding:6px 8px;border-bottom:1px solid #E7DED0;text-align:left;vertical-align:top}th{background:#F6F1E8}
.sag{text-align:right}.not{background:#FFF8E6;border:1px solid #F2D48A;padding:6px;border-radius:6px;margin-top:4px}.k{color:#6B6458}
.alt{margin-top:28px;color:#6B6458;font-size:10px}
</style></head><body>
<div class="ust"><h1>${k(t.name)}</h1><p>Miço Usta dijital tekne karnesi · ${k(tarih)}</p>
<p>${k(abonelik ? `Aktif abonelik: ${abonelik.plan.name}` : "Abonelik: İş başı")}</p></div>
<h2>Teknik kimlik</h2><table>${kimlik.map(([a, b]) => `<tr><td class="k">${k(a)}</td><td>${k(b || "—")}</td></tr>`).join("")}</table>
${
  abonelik
    ? `<h2>Abonelik hakları</h2><table><tr><th>Hak</th><th class="sag">Kullanım</th></tr>${abonelik.allowances
        .map((h) => `<tr><td>${k(h.name)}</td><td class="sag">${h.isUnlimited ? "Dahil" : `${h.used} / ${h.quantity} ${k(h.unitLabel)}`}</td></tr>`)
        .join("")}</table>`
    : ""
}
<h2>Bakım ve servis geçmişi (${servis.length} kayıt)</h2>
<table><tr><th>Tarih</th><th>İşlem</th><th class="sag">Tutar</th></tr>${servis
    .map(
      (s) => `<tr><td>${k(gunYaz(s.serviceDate.slice(0, 10)))}</td><td><b>${k(s.title)}</b><br><span class="k">${k(
        [s.providerName, s.engineHours ? `${s.engineHours} sa` : null].filter(Boolean).join(" · "),
      )}</span>${(s.workItems ?? []).map((w) => `<div>✓ ${k(w)}</div>`).join("")}${
        s.parts.length ? `<div class="k">Parçalar: ${k(s.parts.join(", "))}</div>` : ""
      }${s.notes ? `<div class="not">⚠ ${k(s.notes)}</div>` : ""}</td><td class="sag">${s.cost !== null ? k(paraYaz(s.cost)) : "—"}</td></tr>`,
    )
    .join("")}</table>
<h2>Motor saati kayıtları</h2><table>${saat
    .slice(0, 10)
    .map((m) => `<tr><td>${k(new Date(m.recordedAt).toLocaleDateString("tr-TR"))}</td><td class="sag">${m.hours} saat${m.change ? ` (+${m.change})` : ""}</td></tr>`)
    .join("")}</table>
<h2>Giderler · toplam ${k(paraYaz(ozet.totalAmount))}</h2>
<table><tr><th>Tarih</th><th>Kategori</th><th>Açıklama</th><th class="sag">Tutar</th></tr>${gider
    .map(
      (g) =>
        `<tr><td>${k(gunYaz(g.expenseDate.slice(0, 10)))}</td><td>${k(giderEtiketi[g.category] ?? g.category)}</td><td>${k(g.description ?? "")}</td><td class="sag">${k(paraYaz(g.amount))}</td></tr>`,
    )
    .join("")}</table>
<p class="alt">Bu rapor Miço Usta mobil uygulamasından oluşturulmuştur. Ödeme kayıtları demo ortamına aittir.</p>
</body></html>`;

  if (Platform.OS === "web") {
    // expo-print web'de yalnız mevcut sayfayı yazdırır; raporu gizli bir çerçevede açıp onu yazdırıyoruz.
    const eski = document.getElementById("tekne-raporu");
    eski?.remove();
    const cerceve = document.createElement("iframe");
    cerceve.id = "tekne-raporu";
    cerceve.setAttribute("aria-hidden", "true");
    Object.assign(cerceve.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
    document.body.appendChild(cerceve);
    const belge = cerceve.contentWindow?.document;
    if (!belge) throw new Error("Rapor penceresi açılamadı.");
    belge.open();
    belge.write(html);
    belge.close();
    setTimeout(() => cerceve.contentWindow?.print(), 300);
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: `${t.name} tekne raporu`, UTI: "com.adobe.pdf" });
  }
}
