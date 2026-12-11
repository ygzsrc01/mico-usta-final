# Backend'i sunucuya taşıma

Bugün backend Merve'nin bilgisayarında çalışıyor. Telefon ona yerel ağ adresiyle (`192.168.x.x:3000`) bağlanıyor. Bu yüzden:

- Bilgisayar kapanınca ya da uyuyunca uygulama çalışmaz.
- Ağ değişince (okul, ev, sunum salonu) adres değişir ve mobil `.env` güncellenmelidir.
- Telefon ile bilgisayar aynı Wi-Fi'da olmak zorundadır.

Sunum günü bu üç risk de ortadan kalkmalı. Hangi yolun seçileceği **ekip kararıdır**. Aşağıda üç seçenek var,
hepsi bu repodaki `Dockerfile` ve `docker-compose.yml` ile çalışır.

## Seçenek A: Kendi sunucunuz (VPS) + Docker Compose (önerilen)

Bir bulut sağlayıcısından küçük bir Linux sunucu (1 vCPU, 1–2 GB RAM yeterli) kiralanır. Veritabanı ve backend
aynı sunucuda, tek komutla çalışır. Öğrenci kredisi veren sağlayıcılara (ör. GitHub Student Developer Pack
içindekiler) bakılabilir.

```bash
# Sunucuda (Ubuntu), bir kez:
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
git clone https://github.com/Merve3e/mico-usta-backend.git
cd mico-usta-backend
cp .env.example .env
nano .env     # en az: DB_PASSWORD, JWT_SECRET (uzun ve rastgele), PUBLIC_BASE_URL=http://SUNUCU_IP:3000

sudo docker compose up --build -d
sudo docker compose logs -f api     # "Backend ... çalışıyor" yazısını görün, Ctrl+C ile çıkın
```

- İlk açılışta `sql/01 → 04` dosyaları sırayla çalışır: tablolar, örnek veri ve marinalar hazır olur.
  Bu yalnız **veritabanı boşken** olur. Sonraki açılışlarda veriye dokunulmaz.
- Merve'nin mevcut verisini taşımak için:
  ```bash
  # Merve'nin bilgisayarında
  pg_dump -U postgres -d mico_usta -F c -f mico_usta.dump
  # Sunucuda (dosyayı kopyaladıktan sonra)
  sudo docker compose cp mico_usta.dump db:/tmp/
  sudo docker compose exec db pg_restore -U postgres -d mico_usta --clean --if-exists /tmp/mico_usta.dump
  ```
- Güncelleme: `git pull && sudo docker compose up --build -d`
- Yönetici paneli: `http://SUNUCU_IP:3000/panel`
- Yönetici veya usta hesabı: `sudo docker compose exec api npm run kullanici-rolu -- +905... Admin`

## Seçenek B: Hazır platform (Render, Railway vb.)

Repoyu bağlayıp "Dockerfile'dan yayınla" denir. PostgreSQL de platformun kendi veritabanı hizmetinden açılır.
Kurulum kolaydır, ama ücretsiz planlarda uygulama bir süre kullanılmazsa uyuyabilir ya da veritabanı süreli olabilir.
Seçmeden önce güncel plan koşullarına bakın.

- Platformun verdiği veritabanı bilgilerini `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` olarak girin.
- Tabloları bir kez kurmak için `sql/` dosyalarını sırayla platformun SQL konsolunda çalıştırın.
- **Fotoğraflar:** Bu platformlarda disk genellikle kalıcı değildir, her yayında `uploads/` silinir. Ya kalıcı disk
  ekleyin ya da yükleme katmanını bulut depolamaya taşıyın (`src/routes/assets.ts`).

## Seçenek C: Yalnız sunum günü için tünel

Sunucu kiralamadan, Merve'nin bilgisayarındaki backend'e sabit bir internet adresi veren bir tünel aracı
(ör. Cloudflare Tunnel, ngrok) kullanılır. Telefonun aynı Wi-Fi'da olması gerekmez. Ama bilgisayar sunum boyunca
açık kalmalıdır. En hızlı ama en kırılgan seçenek budur.

## Her seçenekte

1. **Mobil `.env`:** `EXPO_PUBLIC_API_URL=http://SUNUCU_ADRESI:3000` (sonunda `/` yok). Expo'yu `--clear` ile
   yeniden başlatın.
2. **`PUBLIC_BASE_URL`:** Backend'in dışarıdan görünen adresi. Fotoğraf bağlantıları bununla üretilir.
3. **Giriş kodu:** Gerçek SMS (NetGSM) bağlanana kadar demo sunucusunda `OTP_KODUNU_GOSTER=true` olmalı, yoksa
   kimse giriş yapamaz. Gerçek kullanıcılara açılmadan önce `false` yapılmalı.
4. **HTTPS:** Expo Go ile `http://` adresi çalışır. Mağazaya ya da APK olarak dağıtılacak sürümde Android ve iOS
   şifresiz bağlantıyı varsayılan olarak engeller. O aşamada bir alan adı ve HTTPS gerekir (Caddy veya platformun
   kendi sertifikası).
5. **Güvenlik:** `.env` asla repoya girmez. `JWT_SECRET` uzun ve rastgele olmalı:
   `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
6. **Yedek:** `docker compose exec db pg_dump -U postgres -d mico_usta -F c > yedek.dump`

## Bu repoda denenenler

- `Dockerfile` ve `docker-compose.yml`, konteynerin yaptığı adımların aynısıyla denendi: boş veritabanına `sql/`
  dosyalarının sırayla kurulması, `npm ci`, `NODE_ENV=production` ile `npm start`, panel ve 86 kontrollük uçtan
  uca test.
- Docker imajının kendisi, geliştirme ortamında Docker Hub'a erişim olmadığı için derlenip çalıştırılamadı. İlk
  `docker compose up` çıktısını kontrol edin.
