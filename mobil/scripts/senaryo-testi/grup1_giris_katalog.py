import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        pg = await ctx.new_page()
        hatalar = []
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        dialog_kur(pg, [])

        # 2: hatalı kod
        kod = await giris(pg, "0500 000 00 01")
        await pg.fill("input[placeholder='123456']", "000000" if kod["k"] != "000000" else "111111")
        await tikla(pg, "Giriş yap"); await bekle(pg)
        t = await metin(pg)
        kaydet(2, "Kodu doğrulayın" in t and re.search(r"(hatalı|yanlış|geçersiz)", t, re.I) is not None, "Hata: " + (re.search(r"[^\n]*(hatalı|yanlış|geçersiz)[^\n]*", t, re.I) or [""])[0])
        await pg.screenshot(path=os.path.join(CIKTI, "02.png"))

        # 1: doğru kod
        await pg.fill("input[placeholder='123456']", kod["k"])
        await tikla(pg, "Giriş yap")
        ok = await var_mi(pg, "TEKNE SAHİBİ", 15000)
        kaydet(1, ok, "Özet (ana sayfa) açıldı" if ok else (await metin(pg))[:150])
        await pg.screenshot(path=os.path.join(CIKTI, "01.png"))

        # 3: sayfayı yenile → oturum geri gelir
        await pg.reload(wait_until="networkidle")
        ok = await var_mi(pg, "TEKNE SAHİBİ", 15000)
        kaydet(3, ok, "Sayfa yenilendi, yeniden giriş istenmedi" if ok else (await metin(pg))[:150])

        # 4: Hizmetler sekmesinde kategoriye bas
        await tikla(pg, "Hizmetler"); await bekle(pg, 2500)
        await tikla(pg, "Makine"); await bekle(pg, 2500)
        t = await metin(pg)
        ok = "Motor Periyodik Bakımı" in t and "Zehirli Boya" not in t
        kaydet(4, ok, "Makine seçili, yalnız makine hizmetleri listelendi" if ok else t[:200])
        await pg.screenshot(path=os.path.join(CIKTI, "04.png"))

        # 5: arama "dumen" (Türkçe karakter olmadan)
        await pg.get_by_text("Tüm", exact=False).first.click() if await var_mi(pg, "Tümü", 1500) else None
        await pg.fill("input[placeholder='Hizmet ara, örneğin dip boyası']", "dumen"); await bekle(pg)
        t = await metin(pg)
        kaydet(5, "Hidrolik Dümen Servisi" in t, "'dumen' araması 'Hidrolik Dümen Servisi'ni buldu" if "Hidrolik Dümen Servisi" in t else t[:200])
        await pg.screenshot(path=os.path.join(CIKTI, "05.png"))

        # 6: hizmet detayı
        await tikla(pg, "Hidrolik Dümen Servisi"); await bekle(pg, 2500)
        t = await metin(pg)
        ok = all(k in t for k in ["Hava alma", "2-4 saat"]) and re.search(r"(Keşif|keşif)", t) is not None
        kaydet(6, ok, "Açıklama, kapsam, süre ve keşif bedeli görünüyor" if ok else t[:300])
        await pg.screenshot(path=os.path.join(CIKTI, "06.png"), full_page=True)

        await ctx.storage_state(path=os.path.join(CIKTI, "musteri.json"))
        print("sayfa hataları:", hatalar)
        await b.close()
    json.dump(SONUC, open(os.path.join(CIKTI, "sonuc1.json"), "w"), ensure_ascii=False)

asyncio.run(main())
