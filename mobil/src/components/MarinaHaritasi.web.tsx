import { createElement, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import type { Marina } from "@/lib/api/tipler";
import { renk, yaricap } from "@/theme";

// Tarayıcıda marina haritası. react-native-maps web'i desteklemediği için burada OpenStreetMap + Leaflet
// kullanılır. Harita, ayrı bir iframe içinde çizilir; uygulamanın geri kalanı etkilenmez.
// İnternet yoksa harita karoları yüklenmez ama marina listesi (Liste görünümü) çalışmaya devam eder.

const kacis = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

function haritaSayfasi(marinalar: Marina[]) {
  const noktalar = marinalar.map((m) => ({
    lat: m.latitude,
    lon: m.longitude,
    ad: kacis(m.name),
    yer: kacis([m.district, m.city].filter(Boolean).join(", ")),
  }));
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<style>html,body,#h{margin:0;height:100%;font-family:system-ui,sans-serif}
#yok{display:none;position:absolute;inset:0;align-items:center;justify-content:center;color:#637381;text-align:center;padding:20px}</style>
</head><body><div id="h"></div><div id="yok">Harita yüklenemedi (internet bağlantısı gerekiyor).<br>Marinaları "Liste" görünümünde görebilirsiniz.</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
var noktalar = ${JSON.stringify(noktalar)};
if (typeof L === "undefined") { document.getElementById("yok").style.display = "flex"; }
else {
  var harita = L.map("h").setView([40.95, 29.1], 8);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18, attribution: "&copy; OpenStreetMap katkıcıları"
  }).addTo(harita);
  var sinir = [];
  noktalar.forEach(function (n) {
    L.circleMarker([n.lat, n.lon], { radius: 9, color: "#ffffff", weight: 2, fillColor: "${renk.birincil}", fillOpacity: 1 })
      .addTo(harita).bindPopup("<b>" + n.ad + "</b><br>" + n.yer);
    sinir.push([n.lat, n.lon]);
  });
  if (sinir.length > 1) harita.fitBounds(sinir, { padding: [40, 40] });
  else if (sinir.length === 1) harita.setView(sinir[0], 13);
}
</script></body></html>`;
}

export function MarinaHaritasi({ marinalar }: { marinalar: Marina[] }) {
  const sayfa = useMemo(() => haritaSayfasi(marinalar), [marinalar]);

  return (
    <View style={styles.kutu}>
      {createElement("iframe", {
        title: "Marina haritası",
        srcDoc: sayfa,
        style: { border: 0, width: "100%", height: "100%" },
        sandbox: "allow-scripts allow-popups",
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: { height: 440, borderRadius: yaricap.md, overflow: "hidden", borderWidth: 1, borderColor: renk.kenarlik },
});
