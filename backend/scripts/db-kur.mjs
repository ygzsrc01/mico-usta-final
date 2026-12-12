// Bulut veritabanını kurar: sql/ klasöründeki dosyaları numara sırasıyla çalıştırır (hepsi tekrar çalıştırılabilir yazılmıştır).
// Kullanım:  DB_HOST=... DB_PORT=5432 DB_NAME=... DB_USER=... DB_PASSWORD=... DB_SSL=true node scripts/db-kur.mjs
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const klasor = path.resolve("sql");
const dosyalar = fs.readdirSync(klasor).filter((d) => /^\d\d_.*\.sql$/.test(d)).sort();
const istemci = new pg.Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
});
await istemci.connect();
for (const d of dosyalar) {
  process.stdout.write(`${d} ... `);
  await istemci.query(fs.readFileSync(path.join(klasor, d), "utf8"));
  console.log("tamam");
}
await istemci.end();
console.log(`${dosyalar.length} dosya çalıştı.`);
