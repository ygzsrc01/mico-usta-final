import { donemYaz, faturaDonemiYaz, paraYaz, sadelestir, zamanYaz } from "./metin";

describe("sadelestir (Türkçe arama)", () => {
  it("büyük/küçük harf ve Türkçe karakter farkını yok sayar", () => {
    expect(sadelestir("Dümen")).toBe("dumen");
    expect(sadelestir("İklimlendirme")).toBe("iklimlendirme");
    expect(sadelestir("dip boyası")).toBe("dip boyasi");
  });

  it("farklı yazımlar aynı sonucu verir", () => {
    expect(sadelestir("AKÜ")).toBe(sadelestir("aku"));
    expect(sadelestir("ŞARJ")).toBe(sadelestir("sarj"));
  });
});

describe("paraYaz", () => {
  it("Türk lirası biçiminde, kuruşsuz yazar", () => {
    const yazi = paraYaz(2000);
    expect(yazi).toContain("2.000");
    expect(yazi).toMatch(/₺|TRY/);
  });

  it("sıfırı da biçimler", () => {
    expect(paraYaz(0)).toContain("0");
  });
});

describe("zamanYaz", () => {
  const simdi = new Date("2026-11-16T12:00:00Z").getTime();
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(simdi);
  });
  afterAll(() => jest.useRealTimers());

  const once = (ms: number) => new Date(simdi - ms).toISOString();

  it("bir dakikadan azsa 'az önce'", () => expect(zamanYaz(once(20_000))).toBe("az önce"));
  it("dakika cinsinden", () => expect(zamanYaz(once(5 * 60_000))).toBe("5 dk önce"));
  it("saat cinsinden", () => expect(zamanYaz(once(3 * 3_600_000))).toBe("3 sa önce"));
  it("bir günden eskiyse tarih yazar", () => expect(zamanYaz(once(3 * 86_400_000))).not.toMatch(/önce/));
});

describe("etiket çevirileri", () => {
  it("hak dönemleri", () => {
    expect(donemYaz("Year")).toBe("yılda");
    expect(donemYaz("Month")).toBe("ayda");
    expect(donemYaz("Week")).toBe("haftada");
  });

  it("bilinmeyen değeri olduğu gibi bırakır", () => {
    expect(donemYaz("Decade")).toBe("Decade");
    expect(faturaDonemiYaz("Quarterly")).toBe("Quarterly");
  });

  it("fatura dönemi", () => expect(faturaDonemiYaz("Yearly")).toBe("Yıllık"));
});
