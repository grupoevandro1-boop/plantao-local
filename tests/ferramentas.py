# Blocos extras, com dados SIMULADOS (sem internet).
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
            if "api/alerta" in u: return js({"avisos": [{"quando": "hoje", "id": "1", "evento": "TESTE Tempestade", "severidade": "Perigo", "inicio": "2027-01-02 09:00", "fim": "2027-01-03 23:59"}]})
            if "api/noticias" in u: return js({"ok": True, "noticias": [{"titulo": "TESTE notícia", "fonte": "T", "url": "https://ex.com/n", "data": "02/01/2027"}]})
            if "api/" in u: return js({"itens": [], "videos": []})
            if u.startswith("https://site.test/"):
                f = RAIZ / (u[18:].split("?")[0] or "index.html")
                if f.is_file(): return r.fulfill(body=f.read_bytes(), content_type={".js": "text/javascript", ".css": "text/css", ".html": "text/html"}.get(f.suffix, "text/plain"))
            r.abort()
        ctx = nav.new_context(viewport={"width": w, "height": 844}, service_workers="block", color_scheme="light"); ctx.route("**/*", rota)
        pg = ctx.new_page(); erros = []; pg.on("pageerror", lambda e: erros.append(str(e)))
        pg.goto("https://site.test/"); pg.wait_for_timeout(3000)
        ok("alerta aparece com horário", "TESTE Tempestade" in pg.inner_text("#f-alerta") and "02/01 às 09:00" in pg.inner_text("#f-alerta"))
        ok("whatsapp na notícia", "wa.me/?text=TESTE" in (pg.locator(".post .f-zap").first.get_attribute("href") or ""))
        pg.get_by_role("button", name="Buscar assunto").click()
        d = pg.locator("dialog[open]"); d.locator("input").fill("concurso"); d.get_by_role("button", name="Buscar", exact=True).click(); pg.wait_for_timeout(400)
        ok("busca mostra resultado", "TESTE notícia" in d.inner_text()); d.get_by_role("button", name="Fechar").click()
        pg.get_by_role("button", name="Empregos").click(); pg.wait_for_timeout(400)
        e = pg.locator("dialog[open]")
        ok("6 caminhos oficiais e vagas", e.locator(".f-item a[href*='gov.br'], .f-item a[href*='ciee']").count() == 6 and "TESTE notícia" in e.inner_text())
        e.get_by_role("button", name="Montar currículo").click(); ok("currículo pede nome", "pelo menos o nome" in e.inner_text())
        e.locator("#f-cv-nome").fill("Maria Teste"); e.locator("#f-cv-contato").fill("99 0000-0000"); e.locator("#f-cv-objetivo").fill("Vendedora")
        e.get_by_role("button", name="Montar currículo").click(); ok("currículo montado", "MARIA TESTE" in e.locator("pre").inner_text() and "OBJETIVO" in e.locator("pre").inner_text())
        ok("currículo não é guardado", "Maria" not in pg.evaluate("JSON.stringify(localStorage)"))
        ok("janela sem rolagem lateral", e.evaluate("d => d.scrollWidth <= d.clientWidth + 1")); pg.screenshot(path=f"/tmp/claude-0/emp-{w}.png")
        e.get_by_role("button", name="Fechar").click()
        pg.get_by_role("button", name="Marés").click()
        ok("marés com 3 portos oficiais", pg.locator("dialog[open] a[href$='.pdf']").count() == 3); pg.locator("dialog[open]").get_by_role("button", name="Fechar").click()
        fundo = lambda: pg.evaluate("getComputedStyle(document.body).backgroundColor")
        antes = fundo(); pg.get_by_role("button", name="Modo noturno").click(); pg.wait_for_timeout(200)
        ok("modo noturno muda o fundo", fundo() != antes); pg.screenshot(path=f"/tmp/claude-0/ferr-{w}.png")
        pg.reload(); pg.wait_for_timeout(2500); ok("modo fica salvo", fundo() != antes)
        ok("sem rolagem lateral", pg.evaluate("document.documentElement.scrollWidth") <= w)
        pg.locator("#nav button", has_text="Jornal").click(); pg.wait_for_timeout(300); ok("barra some fora do Início", not pg.locator("#f-barra").is_visible())
        ok(f"sem erros {erros}", not erros)
        ctx.close()
    nav.close()
print("FALHOU: " + str(falhas) if falhas else "ferramentas: tudo passou")
sys.exit(1 if falhas else 0)
