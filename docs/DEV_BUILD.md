# Geliştirme derlemesi (dev build) ve Google ile giriş

> Komutlar `mobil/` klasöründe çalıştırılır. Backend tarafı için `backend/` klasörüne bakın.

Google ile giriş **Expo Go'da güvenilir çalışmaz**. Bunun için uygulamanın kendi paket adıyla (`com.micousta.mobil`)
derlenmiş bir "dev build" gerekir. Dev build, Expo Go gibi çalışır (QR/bağlantıyla bilgisayardaki Metro'ya bağlanır),
ama kendi uygulama kimliğine sahiptir. Android APK ücretsiz Expo hesabıyla bulutta derlenir; Mac gerekmez.

## 1. Bir kez yapılacaklar (Android)

```powershell
npm install -g eas-cli
eas login                      # ücretsiz Expo hesabı: https://expo.dev/signup
eas init                       # projeyi hesaba bağlar (app.json'a projectId yazar; commit'leyin)
eas build --profile development --platform android
```

Derleme birkaç dakika sürer. Bitince verilen bağlantı/QR ile APK'yı telefona kurun (bilinmeyen kaynaklara izin gerekir).
Sonra bilgisayarda:

```powershell
npx expo start --dev-client    # telefondaki "Miço Usta" dev uygulaması bilgisayara bağlanır
```

## 2. Google için Android istemcisi

Google Cloud Console → proje **Mico Usta** → Google Auth Platform → Clients → Create client → **Android**:

- Package name: `com.micousta.mobil`
- SHA-1: `eas credentials` komutunda Android → keystore bilgisinden ya da `eas build:list` sonrası build sayfasından alınır
  (Expo'nun ürettiği keystore'un SHA-1 değeri).

Oluşan Android Client ID'yi şuralara ekleyin:

- Mobil `.env`: `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=...`
- Backend `.env`: `GOOGLE_CLIENT_IDS=<web-id>,<android-id>` (virgülle, boşluksuz)

`EXPO_PUBLIC_*` değişkenleri derleme sırasında gömülür; `.env` değişince yeniden derleme gerekmez ama Metro'yu
`npx expo start --dev-client -c` ile yeniden başlatın. EAS derlemesinde bu değişkenlerin bulutta da tanımlı olması için:

```powershell
eas env:create --name EXPO_PUBLIC_API_URL --value http://<bilgisayar-IP>:3000 --environment development --visibility plaintext
eas env:create --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value <web-id> --environment development --visibility plaintext
eas env:create --name EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID --value <android-id> --environment development --visibility plaintext
```

## 3. Test kullanıcıları

Uygulama Google'da "Testing" modunda; yalnızca **Test users** listesindeki Gmail adresleri giriş yapabilir
(Google Auth Platform → Audience → Test users).

## iOS

iOS dev build için Apple Developer hesabı (ücretli) gerekir. Telefon iOS ise bunun yerine Android bir cihaz/emülatör
kullanın ya da giriş için telefon+SMS yöntemini kullanın.
