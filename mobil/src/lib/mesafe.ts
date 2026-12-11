export type Nokta = { lat: number; lon: number };

// İki nokta arası kuş uçuşu mesafe (kilometre), haversine formülü.
export function mesafeKm(a: Nokta, b: Nokta): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
