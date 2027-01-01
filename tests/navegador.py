"""Testes das telas, em tamanho de celular e de computador, com notícias SIMULADAS.
Rode com: python3 tests/navegador.py   (precisa do Playwright; não usa internet)"""
import functools, json, sys, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
estado = {"api": "ok"}  # ok | fora | lento

class Servidor(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if not self.path.startswith("/api/"): return super().do_GET()
        if estado["api"] == "lento": time.sleep(40)
        fora = estado["api"] == "fora"
        nots = [{"titulo": f"TESTE notícia {i}", "fonte": "Fonte T", "url": f"https://ex.com/{i}", "data": "31/12/2026", "area": "Brasil"} for i in range(5)]
        corpo = json.dumps({"erro": "x"} if fora else {"ok": True, "noticias": nots, "itens": [], "em": 0}).encode()
        try:
            self.send_response(502 if fora else 200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(corpo)
        except OSError: pass

srv = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Servidor, directory=str(RAIZ)))
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{srv.server_port}/"
falhas, total = [], 0

def ok(nome, cond):
    global total; total += 1
    if not cond: falhas.append(nome); print("  FALHOU:", nome)

with sync_playwright() as p:
    nav = p.chromium.launch()

    def abrir(w, sw=False, relogio=False):
        ctx = nav.new_context(viewport={"width": w, "height": 844}, service_workers="allow" if sw else "block")
        ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
        pg = ctx.new_page(); erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))
        if relogio: pg.clock.install()
        pg.goto(BASE); pg.wait_for_timeout(900)
        return ctx, pg, erros

    def botao(pg, n): return pg.get_by_role("button", name=n, exact=True).first

    for w in (390, 1200):
        print("Telas e botões", w); estado["api"] = "ok"
        ctx, pg, erros = abrir(w); pg.wait_for_timeout(2200)
        for t in ("Estado", "Brasil", "Mundo", "Cidade", "Economia", "Política", "Segurança", "Saúde", "Educação", "Clima e Trânsito", "Esporte", "Tudo"):
            botao(pg, t).click(); pg.wait_for_timeout(60)
        for q, esperado in (("Bacabal MA", "Bacabal - MA"), ("são luís, ma", "São Luís - MA"), ("Codó - MA", "Codó - MA")):
            pg.fill("#cidade", q); botao(pg, "Ver").click(); pg.wait_for_timeout(200)
            ok(f"busca {q} {w}", pg.inner_text("#local") == esperado)
        if pg.locator("#fav").is_visible():
            pg.click("#fav"); ok("favoritar", pg.inner_text("#fav") == "Remover das favoritas"); pg.click("#fav")
        for n in ("Jornal", "Começar", "Parar", "Cidades", "Publicar"): botao(pg, n).click(); pg.wait_for_timeout(80)
        pg.fill("#pt", "Meu relato"); pg.fill("#pd", "Aqui perto"); botao(pg, "Enviar para verificação").click()
        botao(pg, "Tenho 18 anos ou mais e aceito").click()
        ok(f"texto do relato não se perde ao aceitar os termos {w}", pg.locator("#pt").count() == 1 and pg.input_value("#pt") == "Meu relato" and pg.input_value("#pd") == "Aqui perto")
        if pg.locator("#pt").count() == 0: botao(pg, "Publicar").click()
        pg.fill("#pt", "Meu relato"); pg.fill("#pd", "Aqui perto"); botao(pg, "Enviar para verificação").click(); pg.wait_for_timeout(300)
        ok(f"relato publicado {w}", pg.get_by_role("heading", name="Meu relato").count() > 0)
        post = pg.locator(".post").first; post.get_by_role("button", name="Curtir").click()
        pg.locator(".post").first.get_by_role("button", name="Comentar").click()
        pg.locator(".post").first.get_by_placeholder("Escreva um comentário").fill("oi")
        pg.locator(".post").first.get_by_role("button", name="Enviar").click()
        ok(f"comentário {w}", pg.get_by_text("Você: oi").count() > 0)
        pg.locator(".post").first.get_by_role("button", name="Denunciar").click()
        botao(pg, "Jornal").click()
        ok(f"aviso de ocultada some ao trocar de tela {w}", pg.inner_text("#status").strip() == "")
        for n in ("Em 1 minuto", "Cripto", "Bolsa", "Câmbio", "Loterias", "Horóscopo", "Ler depois"):
            pg.locator("#x-faixa .x-item[data-id=" + {"Em 1 minuto":"resumo","Cripto":"cripto","Bolsa":"bolsa","Câmbio":"moedas","Loterias":"loterias","Horóscopo":"horoscopo","Ler depois":"salvas"}[n] + "]").first.dispatch_event("click"); pg.wait_for_timeout(150); botao(pg, "Fechar").click()
        ok(f"sem rolagem lateral {w}", pg.evaluate("document.documentElement.scrollWidth") <= w)
        ok(f"sem erros no console {w} {erros}", not erros)
        ctx.close()

    print("Servidor de notícias fora do ar"); estado["api"] = "fora"
    ctx, pg, erros = abrir(390); pg.wait_for_timeout(2500)
    tela = pg.inner_text("body")
    ok("nenhuma notícia inventada quando o servidor falha", "Exemplo" not in tela and "exemplo" not in tela)
    ok("mostra mensagem clara de falha", "Não foi possível" in tela)
    ok("sem erros com servidor fora", not erros); ctx.close()

    print("Servidor travado (espera limite)"); estado["api"] = "ok"
    ctx, pg, erros = abrir(390, relogio=True); pg.wait_for_timeout(2500)
    estado["api"] = "lento"; botao(pg, "Brasil").click(); pg.wait_for_timeout(24000)
    ok("busca travada vira mensagem de erro", "Não foi possível buscar" in pg.inner_text("#view")); ctx.close()

    print("Uso sem internet (service worker)"); estado["api"] = "ok"
    ctx, pg, erros = abrir(390, sw=True)
    pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); pg.reload(); pg.wait_for_timeout(2500)
    guardados = pg.evaluate("(async()=>{let l=[];for(const n of await caches.keys())for(const r of await (await caches.open(n)).keys())l.push(r.url);return l})()")
    ok("app guarda a página para abrir sem internet", any(u == BASE for u in guardados))
    ok("respostas de notícias e preços não ficam no cache do app", not any("/api/" in u for u in guardados)); ctx.close()

    print("Registro de falhas")
    ctx, pg, erros = abrir(390)
    pg.evaluate("setTimeout(()=>{throw new Error('falha de teste')})"); pg.wait_for_timeout(300)
    ok("falha inesperada fica registrada", "falha de teste" in (pg.evaluate("localStorage.getItem('nd_erros')") or "")); ctx.close()

    print("Virada do dia com o app aberto")
    ctx = nav.new_context(viewport={"width": 390, "height": 800}, service_workers="block", timezone_id="America/Fortaleza")
    ctx.route(lambda u: not u.startswith(BASE), lambda r: r.abort()); estado["api"] = "ok"
    pg = ctx.new_page(); pg.clock.install(time="2026-12-31T23:59:00-03:00"); pg.goto(BASE); pg.wait_for_timeout(900)
    pg.clock.fast_forward("03:00"); pg.wait_for_timeout(900)
    ok("a data do topo vira à meia-noite", pg.inner_text("#hoje").startswith("Sexta-feira, 1 de janeiro")); ctx.close()

    print("Letra maior")
    ctx, pg, erros = abrir(390); pg.wait_for_timeout(2300)
    medir = lambda: pg.evaluate("['#x-faixa .x-item span','#y-tarja .y-item span','#view .chips button'].map(q=>parseFloat(getComputedStyle(document.querySelector(q)).fontSize))")
    antes = medir(); pg.evaluate("[1,1,1].forEach(()=>document.querySelector('[data-z=\\'1\\']').click())"); depois = medir()
    ok(f"letra maior também aumenta as duas tarjas {antes} {depois}", all(d > x for x, d in zip(antes, depois)))
    ok("letra maior sem rolagem lateral", pg.evaluate("document.documentElement.scrollWidth") <= 390); ctx.close()

    print("Falhas das seções novas ficam registradas"); estado["api"] = "fora"
    ctx, pg, erros = abrir(390); pg.wait_for_timeout(3000)
    reg = pg.evaluate("localStorage.getItem('nd_erros')") or ""
    ok("falha dos jogos registrada", "nd_y_jogos" in reg); ok("falha das cotações registrada", "nd_x_cripto" in reg); ctx.close()
    estado["api"] = "ok"

    print("Foto ilustrativa indisponível")
    ctx = nav.new_context(service_workers="block"); n = {"c": 0}
    def externo(r):
        if "commons.wikimedia" in r.request.url: n["c"] += 1
        r.abort()
    ctx.route(lambda u: not u.startswith(BASE), externo)
    pg = ctx.new_page(); pg.goto(BASE); pg.wait_for_timeout(2500)
    antes = n["c"]
    for t in ("Estado", "Brasil", "Mundo", "Cidade") * 3: botao(pg, t).click(); pg.wait_for_timeout(100)
    ok(f"não repete sem parar o pedido de foto que falhou ({n['c'] - antes} novos)", n["c"] - antes <= 6); ctx.close()
    nav.close()

print(f"{total - len(falhas)} de {total} verificações passaram")
sys.exit(1 if falhas else 0)
