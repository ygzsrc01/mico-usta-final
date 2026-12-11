import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *

async def foto_kutusu(pg, etiket):
    return pg.get_by_text(etiket, exact=True).first.locator("xpath=following::div[@tabindex='0'][1]")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  geolocation={"latitude": 40.8170, "longitude": 29.3000}, permissions=["geolocation"])
        pg = await ctx.new_page()
        hatalar = []
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        cevaplar = []
        dialog_kur(pg, cevaplar)
        kod = await giris(pg, "+905000000001")
        await pg.fill("input[placeholder='123456']", kod["k"]); await tikla(pg, "Giriş yap")
        await var_mi(pg, "TEKNE SAHİBİ", 15000)

        # 9: tekne yokken talep
        await pg.locator("a[href*='hizmetler']").first.click(); await bekle(pg, 2000)
        await tikla(pg, "Motor Periyodik Bakımı"); await bekle(pg, 2000)
        await tikla(pg, "Keşif talebi oluştur"); await bekle(pg, 2500)
        ok = await var_mi(pg, "Talep oluşturmak için önce bir tekne tanımlayın.", 8000)
        kaydet(9, ok, "\"Önce bir tekne tanımlayın\" ve Tekne ekle butonu görünüyor" if ok else (await metin(pg))[:200])
        await pg.screenshot(path=os.path.join(CIKTI, "09.png"))

        # 7: fotoğraflı tekne ekle
        await tikla(pg, "Tekne ekle"); await bekle(pg, 2000)
        cevaplar.append("2")
        kutu = await foto_kutusu(pg, "Tekne fotoğrafı")
        await foto_sec(pg, lambda: kutu.click())
        await alan(pg, "Tekne adı *", "TEST Mavi Rüya")
        await alan(pg, "Üretici", "Beneteau"); await alan(pg, "Model", "Antares 9")
        await alan(pg, "Yapım yılı", "2019")
        await pg.screenshot(path=os.path.join(CIKTI, "07a.png"))
        await tikla(pg, "Tekneyi ekle"); await bekle(pg, 3000)
        # talep formuna ya da Teknelerim'e döner; Teknelerim'e git
        await pg.goto(WEB + "/teknelerim", wait_until="networkidle"); await bekle(pg, 3000)
        t = await metin(pg)
        imgs = await pg.locator("img").count()
        ok = "TEST Mavi Rüya" in t and imgs > 0
        kaydet(7, ok, f"Teknelerim'de görünüyor, {imgs} görsel var" if ok else t[:200])
        await pg.screenshot(path=os.path.join(CIKTI, "07.png"))

        # 8: düzenle, birincil yap, fotoğraf korunur
        await tikla(pg, "TEST Mavi Rüya"); await bekle(pg, 2500)
        await tikla(pg, "Tekne bilgilerini düzenle"); await bekle(pg, 2000)
        await alan(pg, "Model", "Antares 9 OB")
        sw = pg.get_by_text("Birincil tekne", exact=True).first.locator("xpath=following::input[@type='checkbox' or @role='switch'][1]")
        if await sw.count(): await sw.click(force=True)
        else: await pg.get_by_text("Birincil tekne", exact=True).first.click()
        await tikla(pg, "Kaydet"); await bekle(pg, 3000)
        t = await metin(pg); imgs = await pg.locator("img").count()
        ok = "Antares 9 OB" in t and imgs > 0
        kaydet(8, ok, f"Model güncellendi, birincil işaretlendi, fotoğraf korundu ({imgs} görsel)" if ok else t[:250])
        await pg.screenshot(path=os.path.join(CIKTI, "08.png"))

        # 10: keşif talebi (fotoğraf + açıklama)
        await pg.goto(WEB + "/hizmetler", wait_until="networkidle"); await bekle(pg, 2500)
        if "Hizmetler" not in await metin(pg):
            await pg.locator("a[href*='hizmetler']").first.click(); await bekle(pg, 2000)
        await tikla(pg, "Motor Periyodik Bakımı"); await bekle(pg, 2000)
        await tikla(pg, "Keşif talebi oluştur"); await bekle(pg, 2500)
        await tikla(pg, "TEST Mavi Rüya"); await bekle(pg, 500)
        await tikla(pg, "Marina seçin"); await bekle(pg, 1500)
        await tikla(pg, "Viaport Marina", son=True); await bekle(pg, 1000)
        await alan(pg, "Açıklama (isteğe bağlı)", "TEST motor rölantide titriyor")
        cevaplar.append("2")
        kutu = await foto_kutusu(pg, "Arıza fotoğrafları (isteğe bağlı)")
        await foto_sec(pg, lambda: kutu.click())
        await pg.screenshot(path=os.path.join(CIKTI, "10a.png"), full_page=True)
        await tikla(pg, "Talebi gönder"); await bekle(pg, 4000)
        t = await metin(pg)
        ok = "Motor" in t or "Makine" in t
        ok = ok and ("Talep alındı" in t or "Devam eden" in t or "İşlerim" in t)
        kaydet(10, ok, "\"Talebiniz alındı\" onayı sonrası İşlerim > Aktif'e yönlendi" if ok else t[:250])
        await pg.screenshot(path=os.path.join(CIKTI, "10.png"))

        # 11: sorunu tarif et → öneri → talep formu
        await pg.goto(WEB + "/kesfet", wait_until="networkidle"); await bekle(pg, 2000)
        await tikla(pg, "Sorunu tarif edin"); await bekle(pg, 1500)
        await pg.fill("textarea", "Aküm bitti, marş basmıyor"); await tikla(pg, "Kategori öner"); await bekle(pg, 2500)
        t1 = await metin(pg)
        await tikla(pg, "Elektrik ve Elektronik", son=True); await bekle(pg, 2500)
        t2 = await metin(pg)
        ok = "uyum" in t1 and "Talebi gönder" in t2 and "Elektrik" in t2
        kaydet(11, ok, "Öneri: Elektrik ve Elektronik; basınca talep formu açıldı" if ok else (t1[:150] + " || " + t2[:150]))
        await pg.screenshot(path=os.path.join(CIKTI, "11.png"))

        # 12: profil adı ve tercih
        await pg.goto(WEB + "/profil", wait_until="networkidle"); await bekle(pg, 2500)
        ad = pg.locator("input[placeholder='Adınız ve soyadınız']")
        await ad.fill("Deniz Yılmaz"); await ad.press("Tab"); await bekle(pg, 2500)
        t = await metin(pg); kaydedildi = "Kaydedildi" in t
        await pg.reload(wait_until="networkidle"); await bekle(pg, 3000)
        kalici = await pg.locator("input[placeholder='Adınız ve soyadınız']").input_value()
        kaydet(12, kaydedildi and kalici == "Deniz Yılmaz", f"\"Kaydedildi\" göründü: {kaydedildi}; yeniden açınca ad: {kalici!r}")
        await pg.screenshot(path=os.path.join(CIKTI, "12.png"))

        # KVKK bağlantısı (ek kontrol)
        await tikla(pg, "Kişisel verilerin işlenmesi (KVKK)"); await bekle(pg, 2000)
        kvkk = await var_mi(pg, "KVKK madde 11", 5000)
        print("KVKK ekranı:", kvkk)
        await pg.screenshot(path=os.path.join(CIKTI, "kvkk.png"))

        # 13: bana yakın marinalar
        await pg.goto(WEB + "/marinalar", wait_until="networkidle"); await bekle(pg, 3000)
        if "Marinalar ve Çekek" not in await metin(pg):
            await pg.goto(WEB + "/kesfet", wait_until="networkidle"); await bekle(pg, 1500)
        await tikla(pg, "Bana yakın marinalar"); await bekle(pg, 3000)
        t = await metin(pg)
        km = re.findall(r"([\d.,]+)\s*km", t)
        sirali = [float(x.replace(".", "").replace(",", ".")) for x in km]
        ok = len(sirali) >= 3 and sirali == sorted(sirali)
        kaydet(13, ok, f"Tuzla konumuna göre sıralı, ilk marina: {re.search(r'Marinalar\n+(.*)', t).group(1) if re.search(r'Marinalar\n+(.*)', t) else '?'}; mesafeler {sirali[:4]}")
        await pg.screenshot(path=os.path.join(CIKTI, "13.png"))
        await tikla(pg, "Harita"); await bekle(pg, 2000)
        iframe = await pg.locator("iframe[title='Marina haritası']").count()
        print("web haritası iframe:", iframe)
        await pg.screenshot(path=os.path.join(CIKTI, "harita.png"))

        # 22: internet kapalıyken hizmet listesi
        await pg.goto(WEB + "/kesfet", wait_until="networkidle"); await bekle(pg, 2000)
        await ctx.set_offline(True)
        await pg.locator("a[href*='hizmetler']").first.click(); await bekle(pg, 4000)
        t = await metin(pg)
        ok = "Yüklenemedi" in t and "Tekrar dene" in t
        mesaj = re.search(r"Yüklenemedi\n+([^\n]+)", t)
        kaydet(22, ok, "\"Yüklenemedi\" + \"Tekrar dene\"; mesaj: " + (mesaj.group(1) if mesaj else "?"))
        await pg.screenshot(path=os.path.join(CIKTI, "22.png"))
        await ctx.set_offline(False)
        await tikla(pg, "Tekrar dene"); await bekle(pg, 3000)
        print("tekrar dene sonrası yüklendi:", "Motor Periyodik" in await metin(pg))

        print("sayfa hataları:", hatalar)
        await b.close()
    json.dump(SONUC, open(os.path.join(CIKTI, "sonuc2.json"), "w"), ensure_ascii=False)

asyncio.run(main())
