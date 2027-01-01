// Novas seções do Notícias Diárias. Módulo isolado: só cria elementos próprios (prefixo x-).
(() => {
  const main = document.getElementById("view")?.parentElement;
  if (!main) return;
  const E = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x !== null && x !== undefined && x !== false)); return e; };
  const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const https = u => typeof u === "string" && u.startsWith("https://");
  const SIGNOS = [["aries", "Áries", "♈"], ["touro", "Touro", "♉"], ["gemeos", "Gêmeos", "♊"], ["cancer", "Câncer", "♋"], ["leao", "Leão", "♌"], ["virgem", "Virgem", "♍"], ["libra", "Libra", "♎"], ["escorpiao", "Escorpião", "♏"], ["sagitario", "Sagitário", "♐"], ["capricornio", "Capricórnio", "♑"], ["aquario", "Aquário", "♒"], ["peixes", "Peixes", "♓"]];
  const SECOES = [["resumo", "Em 1 minuto"], ["cripto", "Cripto"], ["bolsa", "Bolsa"], ["moedas", "Câmbio"], ["loterias", "Loterias"], ["horoscopo", "Horóscopo"], ["salvas", "Ler depois"]];
  const hora = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const brl = (v, m = "BRL", c = 2) => v.toLocaleString("pt-BR", { style: "currency", currency: m, maximumFractionDigits: c });
  const pct = v => v === null || v === undefined ? E("span", { className: "x-var", textContent: "var. indisponível" })
    : E("span", { className: "x-var " + (v > 0 ? "x-sobe" : v < 0 ? "x-desce" : ""), textContent: (v > 0 ? "▲ +" : v < 0 ? "▼ " : "") + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%" });

  document.head.append(E("style", { textContent: `
  #x-faixa{display:flex;align-items:center;height:40px;background:#0b192c;color:#e2e8f0;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08);user-select:none}
  #x-faixa .x-jan{flex:1;min-width:0;overflow:hidden}
  #x-faixa .x-trilho{display:flex;width:max-content;animation:x-rola var(--x-dur,60s) linear infinite}
  #x-faixa .x-grupo{display:flex;align-items:center}
  #x-faixa .x-item{display:flex;align-items:center;gap:6px;white-space:nowrap;border:0;border-radius:0;background:none;color:inherit;font-size:.8125rem;font-weight:500;letter-spacing:.2px;padding:0 0 0 20px;height:38px}
  #x-faixa .x-item b{font-size:.6875rem;font-weight:700;text-transform:uppercase;padding:2px 6px;border-radius:4px;background:var(--x-cor);color:var(--x-letra,#fff)}
  #x-faixa .x-item::after{content:"•";color:rgba(255,255,255,.35);font-size:.875rem;padding-left:14px}
  #x-faixa .x-pausa{flex-shrink:0;border:0;border-radius:0;background:#0b192c;color:#e2e8f0;min-width:44px;height:38px;padding:0 max(12px,env(safe-area-inset-right,0px)) 0 12px}
  #x-faixa:active .x-trilho,#x-faixa.x-parada .x-trilho,#x-faixa:focus-within .x-jan:has(:focus-visible) .x-trilho{animation-play-state:paused}
  @media(hover:hover){#x-faixa .x-jan:hover .x-trilho{animation-play-state:paused}}
  @keyframes x-rola{to{transform:translateX(-50%)}}
  @media(prefers-reduced-motion:reduce){#x-faixa .x-jan{overflow-x:auto}#x-faixa .x-trilho{animation:none}#x-faixa .x-grupo+.x-grupo,#x-faixa .x-pausa{display:none}}
  #x-painel{width:min(680px,100%);height:min(88vh,100%);max-width:100%;max-height:100%;padding:0;border:1px solid var(--line);border-radius:16px;background:var(--bg);color:var(--fg);overflow:hidden}
  #x-painel[open]{display:flex;flex-direction:column}
  #x-painel::backdrop{background:rgba(0,0,0,.6)}
  @media(max-width:600px){#x-painel{height:100%;width:100%;margin:0;border:0;border-radius:0}}
  .x-topo{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 16px}
  .x-topo h2{font-size:1.3rem;margin:0}
  #x-abas{display:flex;gap:8px;overflow-x:auto;padding:0 16px 10px;flex-shrink:0}
  #x-abas button{white-space:nowrap;flex-shrink:0}
  #x-corpo{overflow-y:auto;padding:0 16px 24px;display:flex;flex-direction:column;gap:10px;flex:1;min-height:0}
  #x-corpo>*{flex-shrink:0}
  .x-linha{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline}
  .x-valor{font-weight:800;font-size:1.15em;font-variant-numeric:tabular-nums}
  .x-var{font-weight:700;font-size:.9em;white-space:nowrap}.x-sobe{color:#0a8a3f}.x-desce{color:var(--red)}
  .x-bolas{display:flex;gap:6px;flex-wrap:wrap}
  .x-bolas span{min-width:32px;height:32px;border-radius:999px;display:grid;place-items:center;background:var(--navy);color:var(--onnavy);font-weight:700;font-size:.85em}
  .x-signos{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
  .x-aviso{border-color:var(--red)}
  .x-previa{max-width:240px;width:100%;border-radius:12px;align-self:center}` }));

  const faixa = E("section", { id: "x-faixa" });
  faixa.setAttribute("aria-label", "Resumo rápido: toque para abrir");
  const tarjaPrincipal = document.querySelector(".ticker");
  if (tarjaPrincipal) tarjaPrincipal.after(faixa); else main.insertBefore(faixa, document.getElementById("view"));
  const titulo = E("h2", { id: "x-titulo" });
  const fechar = E("button", { type: "button", textContent: "Fechar" });
  const abas = E("div", { id: "x-abas" });
  const corpo = E("div", { id: "x-corpo" });
  const painel = E("dialog", { id: "x-painel" }, E("div", { className: "x-topo" }, titulo, fechar), abas, corpo);
  painel.setAttribute("aria-labelledby", "x-titulo");
  document.body.append(painel);
  fechar.onclick = () => painel.close();

  let atual = "resumo", pedido = 0;
  let meu = ler("nd_signo", null);
  if (!SIGNOS.some(s => s[0] === meu)) meu = null;
  let visto = meu;

  // Chamadas curtas da tarja. Só dados recebidos das fontes; sem dado, avisa.
  const chamadas = { resumo: "carregando…", cripto: "carregando…", bolsa: "carregando…", moedas: "carregando…", loterias: "carregando…" };
  const ROTULOS = [["resumo", "1 MIN", "#e11d48"], ["cripto", "CRIPTO", "#f59e0b", "#111827"], ["bolsa", "BOLSA", "#10b981", "#062b1f"], ["moedas", "CÂMBIO", "#2563eb"], ["loterias", "LOTERIAS", "#7c3aed"], ["horoscopo", "HORÓSCOPO", "#be185d"], ["salvas", "LER DEPOIS", "#475569"]];
  let grupos = [];
  // Previsões do dia dos 12 signos (trechos de matéria publicada hoje).
  const diaBR = () => new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  let previsoes = ler("nd_x_signos", null), buscouSignos = false;
  const doDia = () => previsoes?.dia === diaBR() ? previsoes.itens : [];
  async function atualizarSignos() {
    try {
      const j = await buscar("api/extras?tipo=signos");
      const itens = (j.itens || []).filter(i => i.dia === diaBR() && i.texto && https(i.url));
      if (itens.length) { previsoes = { dia: diaBR(), itens }; gravar("nd_x_signos", previsoes); }
    } catch (e) { window.anotar?.("nd_x_signos: " + e.message); }
    buscouSignos = true; desenharFaixa();
  }
  function desenharFaixa() {
    const n = salvas().length, lista = doDia();
    // Meu signo primeiro, depois os outros.
    const ordem = [...SIGNOS].sort((a, b) => (b[0] === meu) - (a[0] === meu));
    const texto = { ...chamadas, salvas: n ? n + (n === 1 ? " notícia salva" : " notícias salvas") : "suas notícias salvas" };
    if (!grupos.length) {
      grupos = [0, 1].map(copia => {
        const g = E("div", { className: "x-grupo" }, ...ROTULOS.flatMap(r => r[0] === "horoscopo" ? SIGNOS.map((_, n) => [r[0], r[1], r[2], r[3], n]) : [r]).map(([id, nome, cor, letra, posicao]) => {
          const b = E("button", { type: "button", className: "x-item", onclick: () => { abrir(id); if (id === "horoscopo") { visto = b.dataset.signo; desenhar(); } } }, E("b", { textContent: nome }), E("span"));
          b.dataset.id = id; if (posicao !== undefined) b.dataset.n = posicao; b.style.setProperty("--x-cor", cor); if (letra) b.style.setProperty("--x-letra", letra); if (copia) b.tabIndex = -1;
          return b;
        }));
        if (copia) g.setAttribute("aria-hidden", "true");
        return g;
      });
      const pausa = E("button", { type: "button", className: "x-pausa", textContent: "❚❚", ariaLabel: "Pausar ou continuar o resumo" });
      pausa.onclick = () => { pausa.textContent = faixa.classList.toggle("x-parada") ? "▶" : "❚❚"; };
      faixa.replaceChildren(E("div", { className: "x-jan" }, E("div", { className: "x-trilho" }, ...grupos)), pausa);
    }
    // Atualiza só os textos, para a rolagem não voltar ao começo.
    for (const g of grupos) for (const b of g.children) {
      if (b.dataset.id !== "horoscopo") { b.lastChild.textContent = texto[b.dataset.id]; continue; }
      const [k, nome, simbolo] = ordem[b.dataset.n], p = lista.find(i => i.id === k);
      b.dataset.signo = k;
      b.firstChild.textContent = simbolo + " " + nome.toUpperCase() + (k === meu ? " ★" : "");
      b.lastChild.textContent = p ? p.texto + " (" + p.fonte + ")" : buscouSignos ? "previsão de hoje indisponível" : "carregando…";
    }
    const largura = grupos[0].scrollWidth;
    if (largura) faixa.style.setProperty("--x-dur", Math.round(largura / 40) + "s"); // 40 px por segundo: leitura confortável
  }
  const seta = v => v === null || v === undefined ? "" : " " + (v > 0 ? "▲" : v < 0 ? "▼" : "•") + " " + Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%";
  const antigo = i => i.velho ? " (dado de " + hora(i.em) + ")" : "";
  async function atualizarChamadas() {
    const um = async (id, fn) => { try { chamadas[id] = await fn(); } catch { chamadas[id] = "indisponível agora"; } desenharFaixa(); };
    const cota = (tipo, ids, fmt) => async () => {
      const r = await dados(tipo, COTAS[tipo], "api/extras?tipo=" + tipo);
      const l = r.itens.filter(i => ids.includes(i.id));
      return l.length ? l.map(i => fmt(i) + seta(i.var) + antigo(i)).join(" | ") : "indisponível agora";
    };
    await Promise.all([
      um("resumo", async () => { const m = await manchetes(); const t = m?.lista[0]?.titulo; if (!t) return "indisponível agora"; return (t.length > 70 ? t.slice(0, 69).trimEnd() + "…" : t) + (m.velho ? " (de " + hora(m.em) + ")" : ""); }),
      um("cripto", cota("cripto", ["BTC"], i => "Bitcoin " + brl(i.brl, "BRL", 0))),
      um("bolsa", cota("bolsa", ["IBOV"], i => "Ibovespa " + i.valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 }))),
      um("moedas", cota("moedas", ["USD", "EUR"], i => i.nome + " " + brl(i.valor))),
      um("loterias", async () => {
        const i = (await dados("loterias", LOT, "api/extras?tipo=loterias")).itens.find(x => x.id === "megasena");
        if (!i) return "indisponível agora";
        return atrasada(i.proximo) ? "resultado atrasado, toque para ver" : "Mega-Sena " + i.concurso + ": " + i.dezenas.join("-") + antigo(i);
      })
    ]);
  }
  function abrir(id) {
    atual = id;
    if (id === "horoscopo") visto = meu;
    if (!painel.open) painel.showModal ? painel.showModal() : painel.setAttribute("open", "");
    desenhar();
  }

  async function buscar(url) {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  const aviso = texto => E("div", { className: "card x-aviso", role: "status" }, E("strong", { textContent: texto }), E("button", { type: "button", textContent: "Tentar de novo", onclick: () => desenhar() }));

  // Busca a seção, guarda o último dado válido e marca o que veio do aparelho.
  async function dados(tipo, esperados, url) {
    const chave = "nd_x_" + tipo, guardado = ler(chave, {});
    let novos = [], em = 0;
    try {
      const j = await buscar(url);
      if (!Array.isArray(j.itens) || !j.itens.length) throw new Error("vazio");
      novos = j.itens; em = j.em || Date.now();
    } catch (e) { window.anotar?.(chave + ": " + e.message); }
    const mapa = { ...guardado };
    novos.forEach((i, n) => { mapa[i.id ?? n] = { ...i, em }; });
    gravar(chave, mapa);
    const ids = esperados || Object.keys(mapa);
    const itens = ids.map(id => mapa[id] && { ...mapa[id], velho: !novos.some((i, n) => String(i.id ?? n) === String(id)) || Date.now() - mapa[id].em > 15 * 6e4 }).filter(Boolean);
    return { itens, faltam: ids.filter(id => !mapa[id]), falha: !novos.length, parcial: novos.length > 0 && !!esperados && novos.length < esperados.length };
  }
  const rodape = i => E("div", { className: "meta", textContent: "Fonte: " + i.fonte + (i.hora ? " · cotação de " + hora(i.hora) : "") + " · consultado em " + hora(i.em) + (i.velho ? " · último dado válido (fonte indisponível agora)" : "") });

  const COTAS = {
    cripto: ["BTC", "ETH", "SOL"], moedas: ["USD", "EUR", "GBP"], bolsa: ["IBOV", "PETR4", "VALE3", "ITUB4", "SP500", "NASDAQ"],
  };
  const LOT = ["megasena", "lotofacil", "quina", "lotomania"];
  const valores = {
    cripto: i => [E("span", { className: "x-valor", textContent: brl(i.brl) }), E("span", { textContent: brl(i.usd, "USD") }), pct(i.var)],
    moedas: i => [E("span", { className: "x-valor", textContent: brl(i.valor, "BRL", 4) }), pct(i.var)],
    bolsa: i => [E("span", { className: "x-valor", textContent: i.un === "BRL" ? brl(i.valor) : i.valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 }) + " pts" }), pct(i.var)],
  };
  const cartaoCota = tipo => i => E("div", { className: "card" }, E("strong", { textContent: i.nome + " (" + i.id + ")" }), E("div", { className: "x-linha" }, ...valores[tipo](i)), rodape(i));
  // Se a data do próximo sorteio já passou, a fonte está atrasada: avisar em vez de parecer atual.
  const atrasada = p => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(p || ""); return !!m && new Date(+m[3], +m[2] - 1, +m[1]) < new Date(new Date().setHours(0, 0, 0, 0)); };
  const cartaoLoteria = i => E("div", { className: "card" },
    atrasada(i.proximo) && E("div", { className: "card x-aviso", role: "status" }, E("strong", { textContent: "Resultado atrasado: já houve sorteio em " + i.proximo + "." }), E("a", { href: "https://loterias.caixa.gov.br", target: "_blank", rel: "noopener noreferrer", textContent: "Ver no site da Caixa" })),
    E("strong", { textContent: i.nome + " · concurso " + i.concurso }),
    E("div", { className: "meta", textContent: "Sorteio de " + i.data }),
    E("div", { className: "x-bolas" }, ...i.dezenas.map(d => E("span", { textContent: d }))),
    E("div", { textContent: i.acumulou === null ? "Acumulação: não informada" : i.acumulou ? "ACUMULOU" : "Não acumulou" }),
    E("div", { textContent: "Prêmio estimado do próximo: " + (i.premio ? brl(i.premio) : "não informado") + (i.proximo && !atrasada(i.proximo) ? " (" + i.proximo + ")" : "") }),
    rodape(i));

  // Manchetes reais (mesma fonte da tarja).
  async function manchetes() {
    try {
      const j = await buscar("api/noticias?tarja=1");
      if (!j.noticias?.length) throw new Error("vazio");
      const v = { em: Date.now(), lista: j.noticias.filter(n => n.titulo && https(n.url)) };
      gravar("nd_x_manchetes", v);
      return v;
    } catch (e) {
      window.anotar?.("nd_x_manchetes: " + e.message);
      const v = ler("nd_x_manchetes", null);
      return v && { ...v, velho: true };
    }
  }

  const salvas = () => { const v = ler("nd_lerdepois", []); return Array.isArray(v) ? v.filter(n => n && https(n.url)) : []; };
  const estaSalva = n => salvas().some(x => x.url === n.url);
  function noticia(n, numero) {
    const salvar = E("button", { type: "button", textContent: estaSalva(n) ? "★ Salva (remover)" : "☆ Ler depois" });
    salvar.onclick = () => {
      const tinha = estaSalva(n);
      const ok = gravar("nd_lerdepois", tinha ? salvas().filter(x => x.url !== n.url) : [{ titulo: n.titulo, fonte: n.fonte, url: n.url, data: n.data }, ...salvas()].slice(0, 100));
      if (!ok) { salvar.textContent = "Este navegador não deixou salvar"; return; }
      desenharFaixa();
      if (atual === "salvas") desenhar(); else salvar.textContent = tinha ? "☆ Ler depois" : "★ Salva (remover)";
    };
    const cartao = E("div", { className: "card" });
    cartao.append(
      E("strong", { textContent: (numero ? numero + ". " : "") + n.titulo }),
      E("div", { className: "meta", textContent: [n.fonte, n.data].filter(Boolean).join(" · ") }),
      E("div", { className: "acts" }, E("a", { href: n.url, target: "_blank", rel: "noopener noreferrer", textContent: "Abrir matéria" }), salvar,
        E("button", { type: "button", textContent: "Compartilhar como card", onclick: e => compartilhar(n, cartao, e.currentTarget) })));
    return cartao;
  }

  function quebrar(c, texto, largura) {
    const linhas = [""];
    for (const p of texto.split(/\s+/)) {
      const u = linhas.length - 1, t = (linhas[u] + " " + p).trim();
      if (c.measureText(t).width <= largura || !linhas[u]) linhas[u] = t; else linhas.push(p);
    }
    return linhas;
  }
  function desenharCard(n) {
    const cv = E("canvas", { width: 1080, height: 1350 }), c = cv.getContext("2d");
    const fundo = c.createLinearGradient(0, 0, 0, 1350);
    fundo.addColorStop(0, "#14418a"); fundo.addColorStop(1, "#06122b");
    c.fillStyle = fundo; c.fillRect(0, 0, 1080, 1350);
    // Logo "Sinal ao vivo" (mesmo desenho do cabeçalho).
    c.save(); c.translate(80, 80); c.scale(0.9, 0.9);
    const g = c.createLinearGradient(0, 0, 200, 200);
    g.addColorStop(0, "#123a7a"); g.addColorStop(1, "#06122b");
    const q = new Path2D(); q.roundRect ? q.roundRect(0, 0, 200, 200, 46) : q.rect(0, 0, 200, 200);
    c.fillStyle = g; c.fill(q); c.strokeStyle = "rgba(255,255,255,.22)"; c.lineWidth = 3; c.stroke(q);
    c.fillStyle = "#fff"; c.fill(new Path2D("M38 150V52h25l40 58V52h24v98h-24L62 91v59z"));
    c.strokeStyle = "#ff2e43"; c.lineWidth = 12; c.lineCap = "round"; c.stroke(new Path2D("M143 76a18 18 0 0 1 0 28M158 60a40 40 0 0 1 0 60"));
    c.fillStyle = "#2fb0ff"; c.fillRect(38, 164, 89, 9);
    c.restore();
    c.textAlign = "left"; c.fillStyle = "#fff"; c.font = "900 54px Inter, sans-serif";
    c.fillText("NOTÍCIAS", 300, 160); c.fillStyle = "#2fb0ff"; c.fillText("DIÁRIAS", 300, 222);
    let tam = 78, linhas;
    do { c.font = "800 " + tam + "px Inter, sans-serif"; linhas = quebrar(c, n.titulo, 920); tam -= 4; } while (linhas.length * (tam + 4) * 1.25 > 720 && tam > 36);
    c.fillStyle = "#fff";
    linhas.forEach((l, i) => c.fillText(l, 80, 420 + i * (tam + 4) * 1.25, 920));
    c.fillStyle = "#b9c8e8"; c.font = "500 36px Inter, sans-serif";
    c.fillText("Fonte: " + (n.fonte || "não informada") + (n.data ? " · " + n.data : ""), 80, 1250, 920);
    return cv;
  }
  async function compartilhar(n, cartao, botao) {
    cartao.querySelectorAll(".x-previa,.x-dica").forEach(x => x.remove());
    botao.disabled = true;
    try {
      const cv = desenharCard(n);
      const blob = await new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error("imagem")), "image/png"));
      const arq = new File([blob], "noticias-diarias.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [arq] })) {
        try { await navigator.share({ files: [arq], title: n.titulo, text: n.titulo + "\n" + n.url }); return; }
        catch (e) { if (e.name === "AbortError") return; }
      }
      // Sem compartilhamento nativo (ex.: PC): mostra a imagem e um link para baixar.
      const url = cv.toDataURL("image/png");
      cartao.append(E("img", { className: "x-previa", src: url, alt: "Card: " + n.titulo }), E("a", { className: "x-dica", href: url, download: "noticias-diarias.png", textContent: "Baixar imagem" }));
    } catch {
      cartao.append(E("div", { className: "meta x-dica", textContent: "Não foi possível criar a imagem neste aparelho." }));
    } finally { botao.disabled = false; }
  }

  async function desenhar(silencioso) {
    const n = ++pedido, id = atual;
    titulo.textContent = SECOES.find(s => s[0] === id)[1];
    abas.replaceChildren(...SECOES.map(([k, nome]) => { const b = E("button", { type: "button", textContent: nome, onclick: () => abrir(k) }); b.setAttribute("aria-pressed", String(k === id)); return b; }));
    if (!silencioso) { corpo.replaceChildren(E("p", { className: "meta", textContent: "Carregando…", role: "status" })); corpo.scrollTop = 0; }
    const partes = [];
    if (id === "resumo" || id === "salvas") {
      const guardadas = id === "salvas" ? salvas() : [];
      if (id === "salvas") {
        partes.push(E("p", { className: "meta", textContent: "Salvas só neste aparelho." }));
        partes.push(...(guardadas.length ? guardadas.map(x => noticia(x)) : [E("p", { textContent: "Nenhuma notícia salva ainda. Toque em \u201c☆ Ler depois\u201d numa notícia abaixo." })]));
      }
      const m = await manchetes();
      if (n !== pedido) return;
      if (!m?.lista.length) partes.push(aviso("Notícias indisponíveis agora. Verifique sua internet e tente de novo."));
      else {
        partes.push(E("p", { className: "meta", textContent: (m.velho ? "Fonte indisponível agora. Últimas manchetes válidas, de " : "Manchetes atualizadas em ") + hora(m.em) + "." }));
        const br = m.lista.filter(x => x.area !== "Mundo"), mu = m.lista.filter(x => x.area === "Mundo");
        if (id === "resumo") partes.push(...[...br.slice(0, 3), ...mu.slice(0, 2)].map((x, i) => noticia(x, i + 1)));
        else partes.push(E("h3", { textContent: "Notícias de agora" }), ...m.lista.filter(x => !guardadas.some(s => s.url === x.url)).slice(0, 10).map(x => noticia(x)));
      }
    } else if (id === "horoscopo") {
      partes.push(E("div", { className: "x-signos" }, ...SIGNOS.map(([k, nome, s]) => { const b = E("button", { type: "button", textContent: s + " " + nome + (k === meu ? " ★" : ""), onclick: () => { visto = k; desenhar(); } }); b.setAttribute("aria-pressed", String(k === visto)); return b; })));
      const sig = SIGNOS.find(s => s[0] === visto);
      if (!sig) partes.push(E("p", { textContent: "Escolha um signo." }));
      else {
        const k = sig[0];
        partes.push(E("div", { className: "x-linha" }, E("h3", { textContent: sig[2] + " " + sig[1] }),
          E("button", { type: "button", textContent: k === meu ? "★ Meu signo (remover)" : "☆ Marcar como meu signo", onclick: () => { meu = k === meu ? null : k; gravar("nd_signo", meu); desenharFaixa(); desenhar(); } })));
        const p = doDia().find(i => i.id === k);
        if (p) partes.push(E("div", { className: "card" }, E("strong", { textContent: "Previsão de hoje, " + p.dia }), E("div", { textContent: p.texto }), E("div", { className: "meta", textContent: "Trecho de " + p.fonte }), E("a", { href: p.url, target: "_blank", rel: "noopener noreferrer", textContent: "Ler a previsão completa" })));
        let lista = [], em = 0, velho = false;
        try { const j = await buscar("api/extras?tipo=horoscopo&signo=" + k); lista = j.itens; em = j.em; gravar("nd_x_h_" + k, { em, lista }); }
        catch { const v = ler("nd_x_h_" + k, null); if (v && Date.now() - v.em < 36 * 36e5) { lista = v.lista; em = v.em; velho = true; } }
        if (n !== pedido) return;
        if (!lista?.length) partes.push(aviso("Horóscopo indisponível agora."));
        else {
          partes.push(E("p", { className: "meta", textContent: (velho ? "Fonte indisponível agora. Último texto válido, consultado em " : "Consultado em ") + hora(em) + ". Textos publicados pelos veículos, para entretenimento." }));
          partes.push(...lista.filter(x => https(x.url)).map(x => E("div", { className: "card" }, E("strong", { textContent: x.titulo }), E("div", { textContent: x.resumo }),
            E("div", { className: "meta", textContent: [x.fonte, hora(x.t)].filter(Boolean).join(" · ") }), E("a", { href: x.url, target: "_blank", rel: "noopener noreferrer", textContent: "Ler completo" }))));
        }
      }
    } else {
      const lot = id === "loterias";
      const r = await dados(id, lot ? LOT : COTAS[id], "api/extras?tipo=" + id);
      if (n !== pedido) return;
      if (r.falha) partes.push(aviso("Fonte indisponível agora." + (r.itens.length ? " Mostrando o último dado válido, de " + hora(Math.max(...r.itens.map(i => i.em))) + "." : " Ainda não há dado salvo neste aparelho.")));
      else if (r.faltam.length) partes.push(aviso("Indisponível agora: " + r.faltam.join(", ").toUpperCase() + "."));
      partes.push(...r.itens.map(lot ? cartaoLoteria : cartaoCota(id)));
      if (lot) partes.push(E("p", { className: "meta", textContent: "Confira sempre o resultado oficial da Caixa antes de descartar o bilhete." }));
    }
    if (n !== pedido) return;
    const topo = corpo.scrollTop;
    corpo.replaceChildren(...partes);
    if (silencioso) corpo.scrollTop = topo;
  }

  // Atualização automática só com o painel aberto e a tela visível (poupa os limites das fontes).
  setInterval(() => { if (painel.open && !document.hidden && ["cripto", "bolsa", "moedas", "loterias"].includes(atual)) desenhar(true); }, 60000);
  desenharFaixa();
  atualizarChamadas();
  atualizarSignos();
  setInterval(() => { if (!document.hidden) atualizarChamadas(); }, 60000);
  // Busca de novo a cada 15 min, e logo que o dia muda.
  let diaPedido = diaBR(), pedidoEm = Date.now();
  setInterval(() => { if (document.hidden || (diaBR() === diaPedido && Date.now() - pedidoEm < 9e5)) return; diaPedido = diaBR(); pedidoEm = Date.now(); atualizarSignos(); }, 60000);
})();
