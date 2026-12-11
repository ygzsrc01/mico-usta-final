import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *

async def foto(pg, etiket, cevaplar):
    cevaplar.append("2")
    kutu = (await ekrandaki(pg, pg.get_by_text(etiket, exact=True))).locator("xpath=following::div[@tabindex='0'][1]")
    await foto_sec(pg, lambda: kutu.click())

async def is_ac(pg, ad):
    await tikla(pg, ad); await bekle(pg, 2500)

async def islerim(pg):
    await pg.mouse.click(195, 800); await bekle(pg, 2500)

async def zil(pg):
    t = await pg.locator("header, div").first.inner_text()
    m = re.search(r"\n(\d+)\n", "\n" + await metin(pg) + "\n")
    return int(m.group(1)) if m else 0

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        uc = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        mc = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        u = await uc.new_page(); m = await mc.new_page()
        hatalar = []
        for pg in (u, m): pg.on("pageerror", lambda e: hatalar.append(str(e)))
        ucev, mcev = [], []
        dialog_kur(u, ucev); dialog_kur(m, mcev)


        # 14
        kod = await giris(u, "0500 000 00 02")
        await u.fill("input[placeholder='123456']", kod["k"]); await tikla(u, "Giriş yap")
        genel = await var_mi(u, "sahaya hazırsın", 15000)
        await tikla(u, "İşlerim"); await bekle(u, 2500)
        ok = await var_mi(u, "Size atanan işler", 15000)
        t = await metin(u)
        kaydet(14, genel and ok and t.count("Kabulünüzü bekliyor") >= 2, "Usta Genel Bakış açıldı; İşlerim'de 2 atanmış iş \"Kabulünüzü bekliyor\"")
        await u.screenshot(path=os.path.join(CIKTI, "14.png"))


        # 15
        await is_ac(u, "Makine")
        await tikla(u, "İşi kabul et"); await bekle(u, 2500)
        t = await metin(u)
        ok = "Fiyat teklifi ver" in t and "Bu iş size atandı" not in t
        await u.go_back(); await bekle(u, 2500)
        # Yalnız ekrandaki (görünür sekmedeki) "Kabulünüzü bekliyor" yazıları sayılır; arka plandaki Genel sekmesi hariç.
        gorunur = await u.get_by_text("Kabulünüzü bekliyor").evaluate_all(
            "els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.left < innerWidth && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden=\"true\"]'); }).length")
        ok = ok and gorunur == 1
        kaydet(15, ok, "Kabul sonrası \"Fiyat teklifi ver\" açıldı; listede yalnız diğer iş kabul bekliyor")
        await u.screenshot(path=os.path.join(CIKTI, "15.png"))


        # 16 (usta tarafı) + 17 için ikinci işe de teklif
        await is_ac(u, "Makine")
        await tikla(u, "Fiyat teklifi ver"); await bekle(u, 1000)
        await alan(u, "Teklif tutarı (₺, KDV hariç)", "15000")
        await alan(u, "Not (isteğe bağlı)", "TEST enjektör temizliği ve yakıt filtresi")
        await foto(u, "Tespit fotoğrafları", ucev)
        await tikla(u, "Teklifi gönder"); await bekle(u, 3000)
        usta16 = "Teklif verildi" in await metin(u)
        await u.screenshot(path=os.path.join(CIKTI, "16u.png"), full_page=True)
        await u.go_back(); await bekle(u, 2000)
        await is_ac(u, "Boya ve Gövde"); await tikla(u, "İşi kabul et"); await bekle(u, 2000)
        await tikla(u, "Fiyat teklifi ver"); await bekle(u, 800)
        await alan(u, "Teklif tutarı (₺, KDV hariç)", "40000")
        await tikla(u, "Teklifi gönder"); await bekle(u, 2500)
        await u.go_back(); await bekle(u, 1500)

        # müşteri girişi (API girişinden 60 sn sonra)
        kod = await giris(m, "0500 000 00 01")
        await m.fill("input[placeholder='123456']", kod["k"]); await tikla(m, "Giriş yap")
        await var_mi(m, "TEKNE SAHİBİ", 15000)
        zil_once = await zil(m)
        await islerim(m)
        await m.screenshot(path=os.path.join(CIKTI, "m-islerim.png"))
        await is_ac(m, "Makine")
        t = await metin(m)
        kaydet(16, usta16 and "₺18.000" in t and "Teklif verildi" in t, "Usta tarafında \"Teklif verildi\"; müşteride ₺18.000 (KDV dahil) teklif görünüyor")
        await m.screenshot(path=os.path.join(CIKTI, "16m.png"), full_page=True)


        # 18: teklifi onayla ve demo kartla öde (3D Secure)
        await tikla(m, "Teklifi onayla ve öde"); await bekle(m, 2500)
        demo_uyari = "DEMO ÖDEME" in await metin(m)
        await alan(m, "Kart üzerindeki ad", "TEST KULLANICI")
        await alan(m, "Kart numarası", "4111111111111111")
        await alan(m, "Son kullanma", "1230"); await alan(m, "CVC", "123")
        await tikla(m, "₺18.000 öde"); await bekle(m, 2500)
        gercek_red = "test kart" in await metin(m)
        await m.screenshot(path=os.path.join(CIKTI, "18a-gercek-kart-reddi.png"), full_page=True)
        await tikla(m, "4000 0000 0000 3220"); await bekle(m, 500)
        await tikla(m, "₺18.000 öde"); await bekle(m, 2500)
        uc_d = "3D Secure" in await metin(m)
        await m.screenshot(path=os.path.join(CIKTI, "18b-3d-secure.png"), full_page=True)
        await alan(m, "Doğrulama kodu", "123456")
        await tikla(m, "Onayla"); await bekle(m, 3000)
        alindi = "Ödeme alındı" in await metin(m)
        await m.screenshot(path=os.path.join(CIKTI, "18c-odeme-alindi.png"), full_page=True)
        await tikla(m, "İşe dön"); await bekle(m, 3000)
        t = await metin(m)
        kaydet(18, demo_uyari and gercek_red and uc_d and alindi and "Onaylandı" in t and "•••• 3220" in t,
               f"Demo uyarısı: {demo_uyari}; gerçek kart reddi: {gercek_red}; 3D Secure: {uc_d}; ödeme alındı: {alindi}; detayda \"Ödendi · Visa •••• 3220 (demo)\"")
        await m.screenshot(path=os.path.join(CIKTI, "18.png"), full_page=True)

        # 17: ikinci işin teklifini reddet
        await m.go_back(); await bekle(m, 2000)
        await is_ac(m, "Boya ve Gövde")
        await tikla(m, "Teklifi reddet"); await bekle(m, 800)
        await alan(m, "Red nedeni (isteğe bağlı)", "TEST bütçemin üzerinde")
        await tikla(m, "Teklifi reddet", son=True); await bekle(m, 3000)
        t = await metin(m)
        kaydet(17, ("İptal" in t) and "bütçemin üzerinde" in t, "Durum \"İptal\", red nedeni süreçte görünüyor")
        await m.screenshot(path=os.path.join(CIKTI, "17.png"), full_page=True)
        await m.go_back(); await bekle(m, 2000)
        await is_ac(m, "Makine")   # müşteri bu işin detayında bekler (19 için)


        # 19: usta başlat + not + foto; müşteri ekranında görünme süresi
        await u.reload(wait_until="networkidle"); await bekle(u, 2500)
        await is_ac(u, "Makine")
        await tikla(u, "İşi başlat"); await bekle(u, 2500)
        await tikla(u, "İlerleme notu / fotoğraf ekle"); await bekle(u, 800)
        await alan(u, "İlerleme notu", "TEST enjektörler söküldü, temizleniyor")
        await foto(u, "Fotoğraflar", ucev)
        await tikla(u, "Notu ekle")
        baslangic = time.time(); gordu = None
        for _ in range(20):
            await m.wait_for_timeout(500)
            if "enjektörler söküldü" in await metin(m):
                gordu = time.time() - baslangic; break
        kaydet(19, gordu is not None and gordu <= 5.5, f"Not ve fotoğraf müşteri ekranına {gordu:.1f} sn'de geldi (sayfa yenilenmeden)" if gordu else "müşteride görünmedi")
        await m.screenshot(path=os.path.join(CIKTI, "19.png"), full_page=True)


        # 20: tamamla
        await bekle(u, 1500)
        await tikla(u, "İşi tamamla"); await bekle(u, 800)
        await alan(u, "Yapılan iş özeti *", "TEST enjektörler temizlendi, yakıt filtresi değişti")
        await alan(u, "Kullanılan parçalar (her satıra bir parça)", "Yakıt filtresi\nO-ring seti")
        await alan(u, "Motor saati (isteğe bağlı)", "1250")
        await tikla(u, "İşi tamamla", son=True); await bekle(u, 3500)
        tu = await metin(u)
        await m.wait_for_timeout(6000)
        await m.go_back(); await bekle(m, 1500)
        await tikla(m, "Geçmiş", tam=False); await bekle(m, 2500)
        tm = await metin(m)
        kaydet(20, "Tamamlandı" in tu and "Makine" in tm and "Tamamlandı" in tm, "Durum \"Tamamlandı\"; müşteri İşlerim > Geçmiş'te görüyor")
        await m.screenshot(path=os.path.join(CIKTI, "20.png"))


        # 21: zil rozeti
        await m.locator("a[href*='kesfet']").first.click(); await bekle(m, 2500)
        zil_sonra = await zil(m)
        await tikla(m, str(zil_sonra)); await bekle(m, 2500)
        await tikla(m, "Teklifiniz hazır"); await bekle(m, 2500)
        await m.go_back(); await bekle(m, 1500); await m.go_back(); await bekle(m, 2500)
        zil_bir_okundu = await zil(m)
        kaydet(21, zil_sonra > zil_once and zil_bir_okundu == zil_sonra - 1,
               f"Rozet {zil_once} → {zil_sonra} arttı; bir bildirim okununca {zil_bir_okundu} oldu; bildirime dokununca ilgili iş açıldı")
        await m.screenshot(path=os.path.join(CIKTI, "21.png"))

        print("sayfa hataları:", hatalar)
        await b.close()
    json.dump(SONUC, open(os.path.join(CIKTI, "sonuc3.json"), "w"), ensure_ascii=False)

asyncio.run(main())
