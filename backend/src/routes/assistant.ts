import { Router } from "express";
import { pool } from "../db.js";
import { sar } from "../lib/islem.js";
import { basari, IstekHatasi, kimlikDogrula, rolGerekli } from "../lib/kimlik.js";

// POST /api/assistant/category-suggestions  { description, segment }
// Müşterinin serbest metinle anlattığı soruna uygun hizmet kategorilerini önerir.
//
// İki yöntem var:
//  1) ANTHROPIC_API_KEY .env'de tanımlıysa öneriyi Claude (yapay zekâ) üretir.
//  2) Tanımlı değilse ya da yapay zekâ yanıt vermezse anahtar kelime eşleştirmesi çalışır:
//     kategori adı/açıklaması ve hizmetlerin adı/etiketleri/örnek soruları ile metin karşılaştırılır.
//     Türkçe ekler için kök eşleştirme ve tekne arızalarına özgü eş anlamlılar kullanılır.

const router = Router();

type Kategori = { id: string; name: string; slug: string; metinler: { metin: string; agirlik: number }[] };
type Oneri = { id: string; name: string; slug: string; segment: string; confidence: number };

// ---- Türkçe metin hazırlama ----
export function sadelestir(metin: string) {
  return metin
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/â/g, "a")
    .replace(/[^a-z0-9\s]/g, " ");
}

const DOLGU = new Set(
  "bir ve ile icin gibi cok daha ama fakat veya bu su o da de mi mu ne var yok gibi oldu olur oluyor olarak sonra once kadar hem en her biraz tekne teknem teknemin teknede".split(
    " ",
  ),
);

export function kelimeler(metin: string) {
  return sadelestir(metin)
    .split(/\s+/)
    .filter((k) => k.length >= 3 && !DOLGU.has(k));
}

// Tekne sahiplerinin kullandığı günlük ifadeleri hizmet terimlerine bağlar.
const ES_ANLAMLILAR: Record<string, string[]> = {
  aku: ["elektrik", "aku", "sarj"],
  sarj: ["elektrik", "aku"],
  mars: ["elektrik", "motor", "mars"],
  calismiyor: ["ariza", "motor"],
  calismaz: ["ariza", "motor"],
  stop: ["motor", "ariza"],
  titre: ["motor", "saft", "pervane"],
  titresim: ["motor", "saft", "pervane"],
  duman: ["motor", "egzoz"],
  yakit: ["motor", "yakit", "enjektor"],
  mazot: ["motor", "yakit"],
  benzin: ["motor", "yakit"],
  yag: ["motor", "bakim", "yag"],
  hararet: ["motor", "sogutma"],
  isiniyor: ["motor", "sogutma"],
  pervane: ["pervane", "saft", "sevk"],
  saft: ["saft", "pervane", "sevk"],
  dumen: ["dumen", "hidrolik"],
  hidrolik: ["hidrolik", "dumen"],
  sintine: ["sintine", "pompa", "su"],
  su: ["sintine", "pompa", "su"],
  sizinti: ["sizinti", "sintine", "su"],
  pompa: ["pompa", "sintine"],
  boya: ["boya", "zehirli", "karina"],
  karina: ["karina", "boya", "zehirli"],
  pas: ["boya", "korozyon"],
  cila: ["cila", "pasta", "temizlik"],
  temizlik: ["temizlik", "yikama"],
  yelken: ["yelken", "arma"],
  arma: ["arma", "yelken", "halat"],
  ırgat: ["irgat", "capa"],
  irgat: ["irgat", "capa", "zincir"],
  capa: ["capa", "irgat"],
  jenerator: ["jenerator", "elektrik"],
  klima: ["klima", "iklimlendirme"],
  buzdolabi: ["sogutma", "elektrik"],
  navigasyon: ["elektronik", "navigasyon"],
  gps: ["elektronik", "navigasyon"],
  radar: ["elektronik", "radar"],
  telsiz: ["elektronik", "telsiz"],
  isik: ["elektrik", "aydinlatma"],
  lamba: ["elektrik", "aydinlatma"],
  kablo: ["elektrik", "kablo"],
  sigorta: ["elektrik"],
  tuvalet: ["tesisat", "wc"],
  wc: ["tesisat", "wc"],
  musluk: ["tesisat", "su"],
  cekek: ["cekek", "kizak"],
  kis: ["kislama", "bakim"],
  kislama: ["kislama", "bakim"],
  bakim: ["bakim", "periyodik"],
  ekspertiz: ["ekspertiz", "kontrol"],
  fiberglas: ["fiber", "govde", "tamir"],
  fiber: ["fiber", "govde", "tamir"],
  catlak: ["fiber", "govde", "tamir"],
  teak: ["tik", "guverte"],
  tik: ["tik", "guverte"],
  guverte: ["guverte", "tik"],
  doseme: ["doseme", "minder", "tente"],
  tente: ["tente", "branda", "doseme"],
  minder: ["minder", "doseme"],
};

// İki kelime aynı kökten mi? ("motorum" ~ "motor", "pervanesi" ~ "pervane")
export function kokEslesir(a: string, b: string) {
  if (a === b) return true;
  const [kisa, uzun] = a.length <= b.length ? [a, b] : [b, a];
  return kisa.length >= 4 && uzun.startsWith(kisa) && uzun.length - kisa.length <= 5;
}

export function anahtarKelimeIleOner(aciklama: string, kategoriler: Kategori[], enFazla = 3): Oneri[] {
  const sorgu = kelimeler(aciklama);
  const genis = new Map<string, number>(); // kelime → ağırlık (asıl kelime 1, eş anlamlıdan gelen 0.6)
  for (const k of sorgu) {
    genis.set(k, Math.max(genis.get(k) ?? 0, 1));
    for (const [anahtar, karsiliklar] of Object.entries(ES_ANLAMLILAR)) {
      if (kokEslesir(k, sadelestir(anahtar).trim())) {
        for (const c of karsiliklar) genis.set(c, Math.max(genis.get(c) ?? 0, 0.6));
      }
    }
  }
  if (genis.size === 0) return [];

  const puanlar = kategoriler.map((kat) => {
    let puan = 0;
    for (const [kelime, kelimeAgirligi] of genis) {
      let enIyi = 0;
      for (const { metin, agirlik } of kat.metinler) {
        if (agirlik <= enIyi) continue;
        if (kelimeler(metin).some((m) => kokEslesir(kelime, m))) enIyi = agirlik;
      }
      puan += enIyi * kelimeAgirligi;
    }
    return { kat, puan };
  });

  const siralı = puanlar.filter((p) => p.puan > 0).sort((a, b) => b.puan - a.puan).slice(0, enFazla);
  if (siralı.length === 0) return [];
  const enYuksek = siralı[0]!.puan;
  // Güven: en iyi eşleşme 0.55–0.95 arasında, diğerleri ona göre orantılı.
  return siralı.map(({ kat, puan }) => ({
    id: kat.id,
    name: kat.name,
    slug: kat.slug,
    segment: "Marine",
    confidence: Math.round(Math.min(0.95, 0.55 + 0.1 * enYuksek) * (puan / enYuksek) * 100) / 100,
  }));
}

async function kategorileriYukle(): Promise<Kategori[]> {
  const sonuc = await pool.query(
    `SELECT c.id, c.name, c.slug, COALESCE(c.description, '') AS description,
            COALESCE(json_agg(json_build_object(
              'name', s.name,
              'tags', COALESCE(array_to_string(s.tags, ' '), ''),
              'questions', COALESCE(array_to_string(s.sample_questions, ' '), ''),
              'description', COALESCE(s.description, '')
            )) FILTER (WHERE s.id IS NOT NULL), '[]') AS hizmetler
     FROM categories c
     LEFT JOIN services s ON s.category_id = c.id AND s.is_active = TRUE
     WHERE c.is_active = TRUE
     GROUP BY c.id`,
  );
  return sonuc.rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    metinler: [
      { metin: `${r.name} ${r.slug.replace(/-/g, " ")}`, agirlik: 3 },
      { metin: r.description, agirlik: 1 },
      ...r.hizmetler.flatMap((h: any) => [
        { metin: `${h.name} ${h.tags}`, agirlik: 2 },
        { metin: `${h.questions} ${h.description}`, agirlik: 1 },
      ]),
    ],
  }));
}

// ---- İsteğe bağlı: Claude ile öneri ----
async function yapayZekaIleOner(aciklama: string, kategoriler: Kategori[]): Promise<Oneri[] | null> {
  const anahtar = process.env.ANTHROPIC_API_KEY;
  if (!anahtar) return null;

  const liste = kategoriler.map((k) => `- id: ${k.id} | ${k.name}`).join("\n");
  try {
    const yanit = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": anahtar, "anthropic-version": "2023-06-01" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
        max_tokens: 300,
        system:
          "Bir tekne bakım ve teknik servis şirketinde müşteri asistanısın. Müşterinin anlattığı soruna en uygun en fazla 3 hizmet kategorisini, YALNIZCA verilen listeden seç. " +
          'Yanıtı yalnız JSON olarak ver: {"suggestions":[{"id":"...","confidence":0.0-1.0}]}. Uygun kategori yoksa boş liste döndür.',
        messages: [{ role: "user", content: `Kategoriler:\n${liste}\n\nMüşterinin anlatımı:\n${aciklama}` }],
      }),
    });
    if (!yanit.ok) throw new Error(`API ${yanit.status}`);
    const veri: any = await yanit.json();
    const metin: string = veri?.content?.find((c: any) => c.type === "text")?.text ?? "";
    const json = JSON.parse(metin.slice(metin.indexOf("{"), metin.lastIndexOf("}") + 1));
    const harita = new Map(kategoriler.map((k) => [k.id, k]));
    return (json.suggestions ?? [])
      .filter((s: any) => harita.has(s.id))
      .slice(0, 3)
      .map((s: any) => {
        const k = harita.get(s.id)!;
        const guven = Math.max(0, Math.min(1, Number(s.confidence) || 0.5));
        return { id: k.id, name: k.name, slug: k.slug, segment: "Marine", confidence: Math.round(guven * 100) / 100 };
      });
  } catch (e) {
    console.error("YAPAY ZEKA ÖNERİSİ ALINAMADI, anahtar kelime yöntemine geçiliyor:", e);
    return null;
  }
}

// Basit hız sınırı: kullanıcı başına dakikada 20 istek.
const sayaclar = new Map<string, { pencere: number; adet: number }>();
function hizSiniriAsildi(kullaniciId: string) {
  const simdi = Date.now();
  const s = sayaclar.get(kullaniciId);
  if (!s || simdi - s.pencere > 60_000) {
    sayaclar.set(kullaniciId, { pencere: simdi, adet: 1 });
    return false;
  }
  s.adet += 1;
  return s.adet > 20;
}

router.post(
  "/category-suggestions",
  kimlikDogrula,
  rolGerekli("Customer"),
  sar("KATEGORİ ÖNERİSİ", async (req, res) => {
    const aciklama = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    if (aciklama.length < 5) throw new IstekHatasi(400, "Sorunu biraz daha ayrıntılı anlatın.");
    if (aciklama.length > 1000) throw new IstekHatasi(400, "Açıklama en fazla 1000 karakter olabilir.");
    if (hizSiniriAsildi(req.userId!)) throw new IstekHatasi(429, "Çok fazla istek gönderdiniz, biraz sonra tekrar deneyin.");

    const kategoriler = await kategorileriYukle();
    const suggestions = (await yapayZekaIleOner(aciklama, kategoriler)) ?? anahtarKelimeIleOner(aciklama, kategoriler);
    return basari(res, { suggestions });
  }),
);

export default router;
