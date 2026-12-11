# Web sürümü üzerinde TEST_SENARYOLARI.md'deki 22 senaryoyu otomatik koşturan ortak yardımcılar.
# Kullanım ve önkoşullar: bu klasördeki README.md
import asyncio, json, os, re, time
from playwright.async_api import async_playwright, Page

WEB = os.environ.get("WEB", "http://localhost:8081")
SONUC = {}  # no -> (durum, not)
CIKTI = os.environ.get("CIKTI", os.path.join(os.path.dirname(os.path.abspath(__file__)), "cikti"))
os.makedirs(CIKTI, exist_ok=True)
FOTO = os.path.join(CIKTI, "test-foto.jpg")
if not os.path.exists(FOTO):
    from PIL import Image, ImageDraw
    _im = Image.new("RGB", (400, 300), "#0E9AA7"); ImageDraw.Draw(_im).rectangle([40, 40, 360, 260], outline="white", width=8)
    _im.save(FOTO, "JPEG")

def kaydet(no, gecti, not_=""):
    SONUC[no] = ("✅" if gecti else "❌", not_)
    print(f"{'✅' if gecti else '❌'} {no}: {not_}", flush=True)

async def bekle(pg: Page, ms=1500):
    await pg.wait_for_timeout(ms)

async def metin(pg: Page):
    return await pg.inner_text("body")

async def var_mi(pg: Page, yazi, sure=8000):
    try:
        await pg.get_by_text(yazi, exact=False).first.wait_for(state="visible", timeout=sure)
        return True
    except Exception:
        return False

async def ekrandaki(pg: Page, loc, son=False):
    # Sekmeler arka planda açık kaldığı için aynı metin gizli sekmede de "görünür" sayılabilir.
    # Ekranın (görünür sekmenin) içinde duran öğeyi seç; kaydırılabilir içerikte aşağıda kalanlar da sayılır.
    vp = pg.viewport_size
    adaylar = []
    for i in range(await loc.count()):
        e = loc.nth(i)
        if not await e.is_visible():
            continue
        await e.evaluate("el => el.scrollIntoView({block: 'center', inline: 'nearest'})")
        k = await e.bounding_box()
        if k and 0 <= k["x"] < vp["width"] and k["y"] + k["height"] > 0:
            ust = await e.evaluate("el => { const r = el.getBoundingClientRect(); const x = Math.min(Math.max(r.left + r.width/2, 0), innerWidth-1); const y = Math.min(Math.max(r.top + r.height/2, 0), innerHeight-1); const h = document.elementFromPoint(x, y); return !!h && (el.contains(h) || h.contains(el) || (r.top + r.height/2) > innerHeight); }")
            if ust:
                adaylar.append(e)
    if not adaylar:
        raise RuntimeError("ekranda bulunamadı")
    return adaylar[-1] if son else adaylar[0]

async def tikla(pg: Page, yazi, tam=True, son=False):
    for _ in range(20):
        try:
            e = await ekrandaki(pg, pg.get_by_text(yazi, exact=tam), son)
            break
        except RuntimeError:
            await pg.wait_for_timeout(500)
    else:
        raise RuntimeError(f"Ekranda bulunamadı: {yazi}")
    await e.scroll_into_view_if_needed()
    await e.click()

async def alan(pg: Page, etiket, deger, textarea=False):
    etk = await ekrandaki(pg, pg.get_by_text(etiket, exact=True))
    hedef = etk.locator("xpath=following::*[self::input or self::textarea][1]")
    await hedef.fill(deger)

def dialog_kur(pg: Page, cevaplar):
    # cevaplar: liste; prompt için sıradaki cevap, confirm/alert kabul
    async def isle(d):
        if d.type == "prompt":
            await d.accept(cevaplar.pop(0) if cevaplar else "2")
        else:
            await d.accept()
    pg.on("dialog", lambda d: asyncio.ensure_future(isle(d)))

async def giris(pg: Page, tel, yanlis_kod=False):
    kod = {}
    async def yakala(r):
        if "otp/request" in r.url:
            try: kod["k"] = (await r.json())["data"]["devCode"]
            except Exception: pass
    pg.on("response", lambda r: asyncio.ensure_future(yakala(r)))
    await pg.goto(WEB + "/", wait_until="networkidle", timeout=300000)
    await pg.fill("input[placeholder='05xx xxx xx xx']", tel)
    await tikla(pg, "Kod gönder")
    await pg.wait_for_selector("input[placeholder='123456']", timeout=60000)
    await bekle(pg, 500)
    return kod

async def foto_sec(pg: Page, tetikleyici):
    async with pg.expect_file_chooser(timeout=15000) as fc:
        await tetikleyici()
    secici = await fc.value
    await secici.set_files(FOTO)
    await bekle(pg, 2500)
