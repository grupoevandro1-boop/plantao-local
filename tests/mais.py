"""Testes dos serviços extras, com dados SIMULADOS. Rode com: python3 tests/mais.py"""
import json, os, sys, time
from datetime import datetime
os.environ["TZ"] = "America/Fortaleza"; time.tzset()
# Data fixa: navegador e dados simulados usam o mesmo "hoje".
AGORA = datetime.fromisoformat("2027-01-01T12:00:00-03:00").timestamp()
from pathlib import Path
from playwright.sync_api import sync_playwright
RAIZ = Path(__file__).resolve().parent.parent
TIPOS = {".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".png": "image/png"}
falhas = []
def ok(n, c):
    if not c: falhas.append(n)
with sync_playwright() as p:
    nav = p.chromium.launch()
    for w in (390, 1200):
        st = {"fora": False}
        def rota(r):
            u = r.request.url
            def js(o): r.fulfill(body=json.dumps(o), content_type="application/json", headers={"access-control-allow-origin": "*"})
            if st["fora"] and ("api/" in u or "open-meteo" in u): return r.fulfill(status=502, body="{}")
            if "api/mais" in u: return js({"itens": [{"liga": "Liga T", "casa": "Time A", "fora": "Time B", "placar": "1 x 0", "inicio": int(AGORA*1000), "situacao": "Encerrado"}], "falharam": []})
            if "tipo=signos" in u: return js({"itens": [{"id": k, "texto": "TESTE previsão de " + k, "fonte": "Jornal T", "url": "https://ex.com/h", "dia": time.strftime("%d/%m/%Y", time.localtime(AGORA))} for k in "aries touro gemeos cancer leao virgem libra escorpiao sagitario capricornio aquario peixes".split()]})
            if "api/extras" in u: return js({"em": int(AGORA*1000), "itens": [{"id": "lotofacil", "nome": "Lotofácil", "concurso": 1, "data": "29/12/2026", "dezenas": ["01"], "acumulou": False, "premio": 1, "proximo": "30/12/2026", "fonte": "T"}, {"id": "quina", "nome": "Quina", "concurso": 2, "data": "x", "dezenas": ["02"], "acumulou": True, "premio": 1, "proximo": "01/01/2099", "fonte": "T"}]})
            if "api/noticias" in u: return js({"ok": True, "noticias": [{"titulo": "TESTE vaga", "fonte": "T", "url": "https://ex.com/v", "data": "31/12/2026", "area": "Brasil"}]})
            if "geocoding" in u: return js({"results": [{"admin1": "São Paulo", "latitude": 1, "longitude": 1}]})
            if "forecast" in u and "forecast_days=7" in u: return js({"daily": {"time": [time.strftime("%Y-%m-%d", time.localtime(AGORA + i * 86400)) for i in range(7)], "temperature_2m_max": [30]*7, "temperature_2m_min": [20]*7, "precipitation_probability_max": [50]*7, "precipitation_sum": [2.5]*7}})
            if not u.startswith("https://site.test/"): return r.abort()
            f = RAIZ / (u[18:].split("?")[0] or "index.html")
            r.fulfill(body=f.read_bytes(), content_type=TIPOS.get(f.suffix, "text/plain")) if f.is_file() else r.abort()
        ctx = nav.new_context(viewport={"width": w, "height": 844}, service_workers="block", timezone_id="America/Fortaleza"); ctx.route("**/*", rota)
        ctx.clock.set_fixed_time(AGORA * 1000 / 1000)
        pg = ctx.new_page(); erros = []; pg.on("pageerror", lambda e: erros.append(str(e)))
        pg.goto("https://site.test/"); pg.wait_for_timeout(3000)
        pg.screenshot(path=f"/tmp/claude-0/y-home-{w}.png")
        sig = pg.locator("#x-faixa .x-grupo").first.locator(".x-item[data-id=horoscopo]")
        ok("12 signos na tarja", sig.count() == 12 and all("TESTE previsão de" in x for x in sig.all_text_contents()))
        sig.nth(4).dispatch_event("click"); pg.wait_for_timeout(500); ok("abre o signo tocado", "Leão" in pg.inner_text("#x-corpo h3") and "TESTE previsão de leao" in pg.inner_text("#x-corpo"))
        pg.get_by_role("button", name="☆ Marcar como meu signo").click(); pg.wait_for_timeout(300)
        ok("meu signo primeiro", "LEÃO ★" in sig.first.text_content()); pg.locator("#x-painel").get_by_role("button", name="Fechar").click()
        item = lambda i: pg.locator(f"#y-tarja .y-item[data-id={i}]").first.text_content()
        ok(f"tarja jogos {w}", "Time A 1 x 0 Time B" in item("jogos")); ok("tarja previsão", "20° a 30°" in item("previsao") and "chuva 50%" in item("previsao"))
        ok("tarja vagas", "TESTE vaga" in item("vagas")); ok("tarja utilidade", "SAMU 192" in item("telefones"))
        pos = lambda: pg.evaluate("document.querySelector('#y-tarja .y-trilho').getBoundingClientRect().x")
        a = pos(); pg.wait_for_timeout(600); ok("tarja rola", a - pos() > 10)
        b = pg.locator("#y-tarja").bounding_box(); pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + 20); pg.mouse.down(); a = pos(); pg.wait_for_timeout(500); ok("toque pausa", abs(a - pos()) < 1); pg.mouse.move(1, 1); pg.mouse.up()
        ok(f"tarja cabe na tela {w}", b["x"] >= 0 and b["x"] + b["width"] <= w)
        pg.locator("#y-tarja .y-item[data-id=calendario]").first.dispatch_event("click"); pg.wait_for_timeout(200); ok("tarja abre calendário", pg.inner_text("#y-titulo") == "Calendário"); pg.locator("#y-painel").get_by_role("button", name="Fechar").click()
        pg.screenshot(path=f"/tmp/claude-0/s-{w}.png")
        pg.locator("#x-faixa .x-item[data-id=loterias]").first.dispatch_event("click"); pg.wait_for_timeout(400)
        ok("loteria atrasada avisada", pg.inner_text("#x-corpo").count("Resultado atrasado") == 1)
        pg.locator("#x-painel").get_by_role("button", name="Fechar").click()
        pg.click("#y-tarja .y-selo")
        corpo = lambda: pg.inner_text("#y-corpo")
        def aba(n): pg.locator("#y-abas").get_by_role("button", name=n, exact=True).click(); pg.wait_for_timeout(350)
        for n, esperado in (("Jogos", "Time A 1 x 0 Time B"), ("Previsão", "Chance de chuva 50%"), ("Vagas e concursos", "TESTE vaga"), ("Telefones úteis", "SAMU"), ("Calendário", "Confraternização Universal"), ("Frase do dia", "Enviar no WhatsApp")):
            aba(n); ok(f"{n} {w}", esperado in corpo()); pg.screenshot(path=f"/tmp/claude-0/y-{n[:4]}-{w}.png")
            ok(f"largura {n} {w}", pg.evaluate("(()=>{const c=document.getElementById('y-corpo');return c.scrollWidth<=c.clientWidth+1})()"))
        aba("Calendário"); t = corpo()
        ok("INSS atual", "Benefício de Dezembro/2026" in t and "final 1: 22/12" in t and "final 0: 08/01" in t)
        ok("Bolsa Família janeiro", "NIS final 1: 18/01" in t and "4, 5, 6, 7, 8, 9, 0: 21/01" in t)
        ok("12 telefones", (aba("Telefones úteis"), pg.locator(".y-fone").count())[1] == 12)
        pg.get_by_role("button", name="Fechar").click(); ok("fecha", not pg.locator("#y-painel").is_visible())
        ok("sem rolagem lateral", pg.evaluate("document.documentElement.scrollWidth") <= w)
        st["fora"] = True; pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(2500); pg.click("#y-tarja .y-selo")
        ok("tarja fora do ar avisa", all("indisponível" in pg.locator(f"#y-tarja .y-item[data-id={i}]").first.text_content() for i in ("jogos",)))
        for n in ("Jogos", "Previsão", "Vagas e concursos"):
            aba(n); ok(f"{n} fora do ar avisa {w}", "ndisponíve" in corpo() and "TESTE" not in corpo() and "Time A" not in corpo())
        ok(f"console {erros}", not erros); ctx.close()
    nav.close()
print("FALHOU: " + str(falhas) if falhas else "serviços extras: tudo passou")
sys.exit(1 if falhas else 0)
