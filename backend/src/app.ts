
import path from "path";
import express from "express";
import cors from "cors";
import { pool } from "./db.js";
import authRoutes from "./routes/auth.js";
import sifreliGirisRoutes from "./routes/sifreliGiris.js";
import catalogRoutes from "./routes/catalog.js";
import boatsRoutes from "./routes/boats.js";
import usersRoutes from "./routes/users.js";
import notificationsRoutes from "./routes/notifications.js";
import marinasRoutes from "./routes/marinas.js";
import boatyardsRoutes from "./routes/boatyards.js";
import requestsRoutes from "./routes/requests.js";
import assistantRoutes from "./routes/assistant.js";
import assetsRoutes, { YUKLEME_KLASORU } from "./routes/assets.js";
import plansRoutes from "./routes/plans.js";
import adminRoutes from "./routes/admin.js";
import devicesRoutes from "./routes/devices.js";
import paymentsRoutes from "./routes/payments.js";
import { iyzicoBaslatRouter, iyzicoGeriCagriRouter } from "./routes/iyzico.js";
import overviewRoutes from "./routes/overview.js";
import subscriptionsRoutes from "./routes/subscriptions.js";
import yonetimRoutes from "./routes/yonetim.js";
import ustaProfiliRoutes from "./routes/ustaProfili.js";
import { gidenKutusunuBaslat } from "./lib/gidenKutusu.js";
import { ustaTemizliginiBaslat } from "./lib/ustaTemizlik.js";
console.log("BOATS ROUTES DOSYASI YÜKLENDİ");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log("GELEN İSTEK:", req.method, req.url);

  res.on("finish", () => {
    console.log("YANIT DURUMU:", res.statusCode, req.method, req.url);
  });

  next();
});

// Ana sayfa
app.get("/", (req, res) => {
  res.send("Miço Usta Backend çalışıyor!");
});

// Sağlık kontrolü
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Miço Usta API hazır!",
  });
});

// Test rotası
app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "Test rotası çalışıyor!",
  });
});

// Veritabanı bağlantı kontrolü
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      success: true,
      message: "PostgreSQL bağlantısı başarılı!",
      time: result.rows[0].now,
    });
  } catch (error) {
    console.error("VERİTABANI GERÇEK HATASI:", error);

    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

// Veritabanındaki kullanıcı ve tekne sayıları
app.get("/api/boat-count", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        current_database() AS database_name,
        (SELECT COUNT(*) FROM boats) AS boat_count,
        (SELECT COUNT(*) FROM users) AS user_count
    `);

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("KAYIT SAYISI KONTROL HATASI:", error);

    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

// API rotaları

app.use("/api/notifications", notificationsRoutes);
app.use("/api", marinasRoutes);
app.use("/api", catalogRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/auth", sifreliGirisRoutes);
app.use("/api/boats", subscriptionsRoutes);
app.use("/api/boats", boatsRoutes);
app.use("/api/requests", requestsRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/assets", assetsRoutes);
app.use("/api/admin", yonetimRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/devices", devicesRoutes);
app.use("/api/requests", iyzicoBaslatRouter); // iyzico ödemesini başlat (müşteri)
app.use("/api/payments", iyzicoGeriCagriRouter); // iyzico geri çağrısı (herkese açık)
app.use("/api/requests", paymentsRoutes);
app.use("/api/overview", overviewRoutes);
app.use("/api", plansRoutes);
// Operasyon paneli (yönetici): http://localhost:3000/panel
app.use("/panel", express.static(path.resolve("public/panel")));
// Yüklenen fotoğraflar (talep ekleri, iş günlüğü, tekne fotoğrafı)
app.use("/uploads", express.static(YUKLEME_KLASORU, { maxAge: "7d", fallthrough: false }));
app.use("/api/users", ustaProfiliRoutes);
app.use("/api/users", usersRoutes);
app.get("/api/boatyards-test", (req, res) => {
  res.json({ success: true, message: "Boatyards test çalışıyor!" });
});
app.use("/api", boatyardsRoutes);

// Sunucuyu başlat
app.listen(PORT, () => {
  console.log(`Backend http://localhost:${PORT} adresinde çalışıyor`);
  gidenKutusunuBaslat(); // push ve olay SMS'leri
  ustaTemizliginiBaslat(); // formu göndermeyen usta adaylarını 7 gün sonra siler
});
