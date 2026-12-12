
import pg, { Pool } from "pg";
import dotenv from "dotenv";

dotenv.config();

// DATE sütunları (servis tarihi, gider tarihi) "YYYY-MM-DD" metni olarak döner. Aksi halde pg bunları sunucunun
// yerel saatinde gece yarısı Date'e çevirir; İstanbul saatindeki bir bilgisayarda JSON'a bir gün önce olarak yazılır.
pg.types.setTypeParser(1082, (v: string) => v);

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // Randevu günleri İstanbul saatine göre hesaplanır (takvim ve "YYYY-MM-DD" dönüşümleri için).
  options: "-c timezone=Europe/Istanbul",
  // Bulut veritabanları (Neon, Render vb.) SSL ister: DB_SSL=true
  ...(process.env.DB_SSL === "true" ? { ssl: { rejectUnauthorized: false } } : {}),
});

pool.on("connect", () => {
  console.log("PostgreSQL bağlantısı başarılı!");
});

pool.on("error", (err) => {
  console.error("PostgreSQL bağlantı hatası:", err.message);
});
