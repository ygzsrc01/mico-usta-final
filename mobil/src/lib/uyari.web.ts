import type { AlertButton } from "react-native";

// Tarayıcıda Alert.alert eşdeğeri. react-native-web'in Alert'i boş bir işlev olduğu için onay ve bilgi pencereleri
// tarayıcının kendi pencereleriyle gösterilir:
//   - buton yok / tek buton     → bilgi penceresi (alert), sonra butonun işlevi
//   - "Vazgeç" + tek eylem      → onay penceresi (confirm); Tamam'da eylem çalışır
//   - birden çok eylem          → kullanıcı numara yazarak seçer (ör. Kamera / Galeri)
function alert(baslik: string, mesaj?: string, butonlar?: AlertButton[]) {
  const metin = [baslik, mesaj].filter(Boolean).join("\n\n");
  const eylemler = (butonlar ?? []).filter((b) => b.style !== "cancel");
  const vazgec = (butonlar ?? []).find((b) => b.style === "cancel");

  if (!butonlar || butonlar.length <= 1) {
    window.alert(metin);
    butonlar?.[0]?.onPress?.();
    return;
  }

  if (eylemler.length === 1) {
    if (window.confirm(`${metin}\n\n(${eylemler[0]!.text ?? "Tamam"})`)) eylemler[0]!.onPress?.();
    else vazgec?.onPress?.();
    return;
  }

  const secenekler = eylemler.map((b, i) => `${i + 1}) ${b.text}`).join("\n");
  const cevap = window.prompt(`${metin}\n\n${secenekler}\n\nNumara yazın:`, "1");
  const secilen = eylemler[Number(cevap) - 1];
  if (secilen) secilen.onPress?.();
  else vazgec?.onPress?.();
}

export const Uyari = { alert };
