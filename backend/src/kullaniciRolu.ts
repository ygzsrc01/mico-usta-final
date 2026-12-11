import { pool } from "./db.js";
import { kullaniciyiTelefonlaBul, telefonuStandartYap } from "./lib/telefon.js";

// Bir telefon numarasına rol verir; numara kayıtlı değilse kullanıcıyı oluşturur.
// Uygulamada OTP ile giriş yapan herkes "Customer" olarak açılır. Usta ve yönetici hesapları bununla hazırlanır.
//
// Kullanım:
//   npm run kullanici-rolu -- +905321234567 Technician "Ahmet Usta"
//   npm run kullanici-rolu -- +905321234567 Admin
//   npm run kullanici-rolu -- +905321234567 Customer

const [telefonGirdisi, rol, ...adParcalari] = process.argv.slice(2);
const ad = adParcalari.join(" ").trim() || null;
const ROLLER = ["Customer", "Technician", "Admin"];

async function calistir() {
  if (!telefonGirdisi || !rol || !ROLLER.includes(rol)) {
    console.log('Kullanım: npm run kullanici-rolu -- <telefon> <Customer|Technician|Admin> ["Ad Soyad"]');
    process.exitCode = 1;
    return;
  }
  // Girişle aynı biçim: "+905321234567"
  const telefon = telefonuStandartYap(telefonGirdisi);
  if (!telefon) {
    console.log("Geçersiz telefon numarası.");
    process.exitCode = 1;
    return;
  }
  // Eski biçimde ("05...") kayıtlı kullanıcı varsa onu standart numaraya taşı.
  await kullaniciyiTelefonlaBul(telefon);

  const sonuc = await pool.query(
    `INSERT INTO users (id, phone, full_name, role, is_active, created_at, updated_at)
     VALUES (gen_random_uuid(), $1, $2, $3, TRUE, NOW(), NOW())
     ON CONFLICT (phone) DO UPDATE
       SET role = EXCLUDED.role,
           full_name = COALESCE(EXCLUDED.full_name, users.full_name),
           is_active = TRUE,
           updated_at = NOW()
     RETURNING id, phone, full_name, role`,
    [telefon, ad, rol],
  );
  const u = sonuc.rows[0];
  console.log(`Tamam: ${u.phone} → ${u.role}${u.full_name ? ` (${u.full_name})` : ""}`);
  console.log("Not: Rol değişikliği bir sonraki girişte geçerli olur (uygulamadan çıkış yapıp tekrar girin).");
}

calistir()
  .catch((e) => {
    console.error("Hata:", e instanceof Error ? e.message : e);
    console.error("users.phone sütununda UNIQUE kısıtı yoksa önce: ALTER TABLE users ADD CONSTRAINT users_phone_key UNIQUE (phone);");
    process.exitCode = 1;
  })
  .finally(() => pool.end());
