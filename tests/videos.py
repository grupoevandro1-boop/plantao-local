# Tela Jornal, com dados SIMULADOS (o YouTube não é acessado).
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
RAIZ = Path(__file__).resolve().parent.parent
falhas = []
def ok(n, c):
    if not c: falhas.append(n)
with sync_playwright() as p:
    nav = p.chromium.launch()
    for w in (390, 1200):
        def rota(r):
            u = r.request.url
            def js(o): r.fulfill(body=json.dumps(o), content_type="application/json")
            if "api/videos" in u: return js({"videos": [{"id": "abcdefghijk", "titulo": "TESTE reportagem", "canal": "Canal T", "t": 1798884000000}]})
            if "api/" in u: return js({"ok": True, "noticias": [], "itens": []})
            if u.startswith("https://site.test/"):
                f = RAIZ / (u[18:].split("?")[0] or "index.html")
                if f.is_file(): return r.fulfill(body=f.read_bytes(), content_type={".js": "text/javascript", ".css": "text/css", ".html": "text/html"}.get(f.suffix, "text/plain"))
            if "youtube" in u: return r.fulfill(body="<p>player</p>", content_type="text/html")
            r.abort()
        ctx = nav.new_context(viewport={"width": w, "height": 844}, service_workers="block"); ctx.route("**/*", rota)
        pg = ctx.new_page(); erros = []; pg.on("pageerror", lambda e: erros.append(str(e)))
        pg.goto("https://site.test/"); pg.wait_for_timeout(2500)
        menu = lambda n: pg.locator("#nav button", has_text=n).click()
        menu("Jornal"); pg.wait_for_timeout(500)
        ok("abre jornal", pg.locator("#j-tela").is_visible() and pg.get_by_text("TESTE reportagem").is_visible())
        pg.get_by_role("button", name="CNN Brasil").click()
        ok("toca ao vivo", "live_stream?channel=UCvdwhh" in pg.locator("#j-tela iframe").get_attribute("src"))
        pg.locator("#j-tela iframe").evaluate("n => n.dataset.marca = '1'")
        pg.evaluate("render()"); ok("atualização não reinicia o vídeo", pg.locator("#j-tela iframe[data-marca]").count() == 1)
        pg.locator(".j-video").click()
        ok("toca reportagem", "/embed/abcdefghijk" in pg.locator("#j-tela iframe").get_attribute("src"))
        pg.screenshot(path=f"/tmp/claude-0/jornal-{w}.png")
        ok("sem rolagem lateral", pg.evaluate("document.documentElement.scrollWidth") <= w)
        menu("Início"); pg.wait_for_timeout(300)
        ok("sair para o vídeo", pg.locator("#j-tela iframe").count() == 0 and not pg.locator("#j-tela").is_visible())
        ok(f"sem erros {erros}", not erros)
        ctx.close()
    nav.close()
print("FALHOU: " + str(falhas) if falhas else "jornal: tudo passou")
sys.exit(1 if falhas else 0)
