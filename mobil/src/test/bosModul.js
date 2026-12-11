// Testlerde `expo/virtual/env` yerine kullanılır: Expo'nun ortam değişkeni yardımcısı yalnızca Metro paketlemede gerekir.
// Babel EXPO_PUBLIC_* okumalarını bu modüldeki `env` nesnesine çevirir; testlerde doğrudan process.env'i gösteririz.
module.exports = { env: process.env };
