// Access token'ı bellekte tutar ve 401 gelince tek seferde (aynı anda gelen isteklerde bir kez) yeniler.
// İstemci (client.ts) ile oturum bağlamı (OturumContext) arasındaki bağ burasıdır; böylece
// ikisi birbirini import etmek zorunda kalmaz.
type Yenileyici = () => Promise<string | null>;

let erisimTokeni: string | null = null;
let yenileyici: Yenileyici | null = null;
let kapandiBildir: (() => void) | null = null;
let suregelenYenileme: Promise<string | null> | null = null;

export const jetonYonetici = {
  erisimAyarla(token: string | null) {
    erisimTokeni = token;
  },
  erisimOku: () => erisimTokeni,

  // OturumContext kendini buraya kaydeder.
  kaydet(yenile: Yenileyici, oturumKapandi: () => void) {
    yenileyici = yenile;
    kapandiBildir = oturumKapandi;
  },

  // Aynı anda birden çok istek 401 alırsa tek bir refresh çağrısı yapılır (refresh token döner, ikinci çağrı reddedilirdi).
  yenile(): Promise<string | null> {
    if (!yenileyici) return Promise.resolve(null);
    if (!suregelenYenileme) {
      suregelenYenileme = yenileyici().finally(() => {
        suregelenYenileme = null;
      });
    }
    return suregelenYenileme;
  },

  oturumuKapat() {
    erisimTokeni = null;
    kapandiBildir?.();
  },
};
