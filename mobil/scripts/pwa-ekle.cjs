// Web derlemesini (dist/) iPhone/Android'de "Ana ekrana ekle" ile uygulama gibi açılacak hale getirir.
const fs = require("fs"), path = require("path");
const dist = path.resolve(__dirname, "../dist");
fs.copyFileSync(path.resolve(__dirname, "../assets/images/icon.png"), path.join(dist, "apple-touch-icon.png"));
fs.writeFileSync(path.join(dist, "manifest.json"), JSON.stringify({
  name: "Miço Usta", short_name: "Miço Usta", start_url: "/", display: "standalone",
  background_color: "#1F2A37", theme_color: "#1F2A37", lang: "tr",
  icons: [{ src: "/apple-touch-icon.png", sizes: "1024x1024", type: "image/png" }],
}));
const f = path.join(dist, "index.html");
let h = fs.readFileSync(f, "utf8");
const etiket = `<link rel="manifest" href="/manifest.json"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Miço Usta"><meta name="theme-color" content="#1F2A37">`;
h = h.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1">');
h = h.replace("</head>", etiket + "</head>");
fs.writeFileSync(f, h);
console.log("PWA etiketleri eklendi");
