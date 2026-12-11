import { telefonGecerliMi, telefonSade, telefonUyarisi } from "./telefon";

describe("telefon girişi", () => {
  it("rakam dışını atar ve 11 hanede keser", () => {
    expect(telefonSade("0532 123 45 67")).toBe("05321234567");
    expect(telefonSade("0532-123-45-6789")).toBe("05321234567");
    expect(telefonSade("abc")).toBe("");
  });

  it("+90 ile gelen numarayı 0'lı biçime çevirir", () => {
    expect(telefonSade("+90 532 123 45 67")).toBe("05321234567");
  });

  it("yalnız 05 ile başlayan 11 haneyi geçerli sayar", () => {
    expect(telefonGecerliMi("05321234567")).toBe(true);
    expect(telefonGecerliMi("0532123456")).toBe(false);
    expect(telefonGecerliMi("02121234567")).toBe(false);
    expect(telefonGecerliMi("53212345678")).toBe(false);
  });

  it("duruma göre uyarı verir", () => {
    expect(telefonUyarisi("")).toBeNull();
    expect(telefonUyarisi("0")).toBe("Numara 11 haneli olmalı (1/11).");
    expect(telefonUyarisi("5")).toBe("Numara 05 ile başlamalı.");
    expect(telefonUyarisi("02")).toBe("Numara 05 ile başlamalı.");
    expect(telefonUyarisi("05321234567")).toBeNull();
  });
});
