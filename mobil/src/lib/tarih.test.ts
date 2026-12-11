import { gunKodu, gunler, gunYaz } from "./tarih";

describe("gunKodu", () => {
  it("yerel günü YYYY-AA-GG olarak yazar", () => {
    expect(gunKodu(new Date(2026, 2, 8))).toBe("2026-03-08");
    expect(gunKodu(new Date(2026, 11, 31))).toBe("2026-12-31");
  });
});

describe("gunler", () => {
  it("bugünden başlayıp art arda günleri üretir", () => {
    const liste = gunler(4);
    expect(liste).toHaveLength(4);
    expect(liste[0].id).toBe(gunKodu(new Date()));
    expect(liste[0].ad).toBe("Bugün");
    expect(liste[1].ad).toBe("Yarın");
  });

  it("gün kodları benzersiz ve artan sıradadır", () => {
    const kodlar = gunler(10).map((g) => g.id);
    expect(new Set(kodlar).size).toBe(10);
    expect([...kodlar].sort()).toEqual(kodlar);
  });

  it("ay sonunu aşan günleri doğru sarar", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 0, 31, 10, 0, 0));
    expect(gunler(2).map((g) => g.id)).toEqual(["2026-01-31", "2026-02-01"]);
    jest.useRealTimers();
  });
});

describe("gunYaz", () => {
  it("Türkçe uzun tarih yazar", () => {
    const yazi = gunYaz("2026-03-18");
    expect(yazi).toContain("18");
    expect(yazi).toContain("Mart");
    expect(yazi).toContain("2026");
  });
});
