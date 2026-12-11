import type { GiderKategorisi } from "./api/tipler";

export const giderEtiketi: Record<GiderKategorisi, string> = {
  Fuel: "Yakıt",
  Marina: "Marina",
  Maintenance: "Bakım",
  Insurance: "Sigorta",
  Accessory: "Aksesuar",
  Utilities: "Faturalar",
  Dues: "Aidat",
  Subscription: "Abonelik",
  Other: "Diğer",
};

export const giderKategorileri = (Object.keys(giderEtiketi) as GiderKategorisi[]).map((id) => ({ id, ad: giderEtiketi[id] }));
