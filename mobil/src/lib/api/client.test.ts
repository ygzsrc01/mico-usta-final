// API istemcisinin çekirdek davranışı: zarfı açma, hata çevirme, token ekleme ve 401'de yenileyip tekrar deneme.
type Yanit = { ok: boolean; status: number; json: () => Promise<unknown> };
const yanit = (status: number, govde: unknown): Yanit => ({ ok: status >= 200 && status < 300, status, json: async () => govde });
const basari = (data: unknown): Yanit => yanit(200, { success: true, data, error: null });

let fetchMock: jest.Mock;

// Her testte modüller yeniden yüklenir: API adresi ve token durumu birbirine karışmasın.
function yukle(apiUrl = "https://api.test") {
  jest.resetModules();
  process.env.EXPO_PUBLIC_API_URL = apiUrl;
  fetchMock = jest.fn();
  (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
  const { istek, ApiHatasi } = require("./client");
  const { jetonYonetici } = require("./jetonYonetici");
  return { istek, ApiHatasi, jetonYonetici };
}

describe("istek", () => {
  it("zarfın data alanını döndürür ve adresi birleştirir", async () => {
    const { istek } = yukle();
    fetchMock.mockResolvedValueOnce(basari({ ad: "Makine" }));
    await expect(istek("/api/categories")).resolves.toEqual({ ad: "Makine" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/categories");
  });

  it("success=false ise sunucunun hata mesajıyla ApiHatasi fırlatır", async () => {
    const { istek, ApiHatasi } = yukle();
    fetchMock.mockResolvedValueOnce(yanit(422, { success: false, data: null, error: { message: "Tutar geçersiz." } }));
    const hata = await istek("/api/x").catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(ApiHatasi);
    expect(hata).toMatchObject({ message: "Tutar geçersiz.", durum: 422 });
  });

  it("gövde okunamazsa genel hata mesajı verir", async () => {
    const { istek } = yukle();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => Promise.reject(new Error("json yok")) });
    await expect(istek("/api/x")).rejects.toMatchObject({ message: "Sunucuda bir sorun oluştu, biraz sonra tekrar deneyin.", durum: 500 });
  });

  it("gövde okunamayan 404 için anlaşılır mesaj verir", async () => {
    const { istek } = yukle();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404, json: async () => Promise.reject(new Error("html")) });
    await expect(istek("/api/x")).rejects.toMatchObject({ message: "İstenen kayıt veya özellik sunucuda bulunamadı.", durum: 404 });
  });

  it("sunucuya ulaşılamazsa İngilizce sistem hatası yerine Türkçe mesaj verir", async () => {
    const { istek, ApiHatasi } = yukle();
    fetchMock.mockRejectedValueOnce(new TypeError("Network request failed"));
    const hata = await istek("/api/x").catch((e: unknown) => e);
    expect(hata).toBeInstanceOf(ApiHatasi);
    expect((hata as Error).message).toMatch(/^Sunucuya bağlanılamadı/);
    expect(hata).toMatchObject({ durum: 0 });
  });

  it("API adresi tanımlı değilse anlaşılır hata verir", async () => {
    const { istek } = yukle("");
    await expect(istek("/api/x")).rejects.toThrow("API adresi ayarlanmadı");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("token", () => {
  it("erişim token'ı varsa Authorization başlığı eklenir", async () => {
    const { istek, jetonYonetici } = yukle();
    jetonYonetici.erisimAyarla("abc");
    fetchMock.mockResolvedValueOnce(basari(1));
    await istek("/api/users/me");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer abc");
  });

  it("anonim istekte token eklenmez", async () => {
    const { istek, jetonYonetici } = yukle();
    jetonYonetici.erisimAyarla("abc");
    fetchMock.mockResolvedValueOnce(basari(1));
    await istek("/api/auth/otp/request", {}, true);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it("401 gelince tek kez yenileyip isteği yeni token'la tekrarlar", async () => {
    const { istek, jetonYonetici } = yukle();
    jetonYonetici.erisimAyarla("eski");
    jetonYonetici.kaydet(async () => "yeni", jest.fn());
    fetchMock.mockResolvedValueOnce(yanit(401, { success: false, data: null, error: { message: "Yetkisiz" } }));
    fetchMock.mockResolvedValueOnce(basari({ tamam: true }));

    await expect(istek("/api/users/me")).resolves.toEqual({ tamam: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer yeni");
  });

  it("yenileme başarısızsa oturumu kapatır ve hatayı iletir", async () => {
    const { istek, jetonYonetici, ApiHatasi } = yukle();
    const kapandi = jest.fn();
    jetonYonetici.erisimAyarla("eski");
    jetonYonetici.kaydet(async () => null, kapandi);
    fetchMock.mockResolvedValueOnce(yanit(401, { success: false, data: null, error: { message: "Yetkisiz" } }));

    await expect(istek("/api/users/me")).rejects.toBeInstanceOf(ApiHatasi);
    expect(kapandi).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("aynı anda gelen yenilemeler tek çağrıda birleşir", async () => {
    const { jetonYonetici } = yukle();
    const yenile = jest.fn(async () => "yeni");
    jetonYonetici.kaydet(yenile, jest.fn());
    await Promise.all([jetonYonetici.yenile(), jetonYonetici.yenile(), jetonYonetici.yenile()]);
    expect(yenile).toHaveBeenCalledTimes(1);
  });
});
