import { mesafeKm } from "./mesafe";

describe("mesafeKm", () => {
  const istanbul = { lat: 41.0082, lon: 28.9784 };
  const ankara = { lat: 39.9334, lon: 32.8597 };

  it("aynı nokta için sıfırdır", () => expect(mesafeKm(istanbul, istanbul)).toBeCloseTo(0, 5));

  it("İstanbul–Ankara yaklaşık 350 km", () => {
    const km = mesafeKm(istanbul, ankara);
    expect(km).toBeGreaterThan(340);
    expect(km).toBeLessThan(360);
  });

  it("simetriktir", () => expect(mesafeKm(istanbul, ankara)).toBeCloseTo(mesafeKm(ankara, istanbul), 8));

  it("yakın marinalar arası kısa mesafe verir", () => {
    const atakoy = { lat: 40.9727, lon: 28.876 };
    const viaport = { lat: 40.8158, lon: 29.3175 };
    const km = mesafeKm(atakoy, viaport);
    expect(km).toBeGreaterThan(30);
    expect(km).toBeLessThan(50);
  });
});
