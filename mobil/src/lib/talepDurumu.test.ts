import type { TalepDurumu } from "./api/tipler";
import { durumEtiketi, durumRengi } from "./talepDurumu";

// Backend'in JobStatus değerleri: biri eklenirse bu test etiket/renk eksiğini yakalar.
const durumlar: TalepDurumu[] = ["PendingPayment", "Requested", "Quoted", "Approved", "Started", "Completed", "Cancelled"];

describe("talep durumu etiketleri", () => {
  it.each(durumlar)("%s için Türkçe etiket ve renk var", (d) => {
    expect(durumEtiketi[d]).toBeTruthy();
    expect(durumRengi[d]).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it("etiketler birbirinden farklıdır", () => {
    const etiketler = durumlar.map((d) => durumEtiketi[d]);
    expect(new Set(etiketler).size).toBe(durumlar.length);
  });
});
