// Blocos extras e isolados: alerta de tempo, busca por assunto, WhatsApp, modo noturno e marés.
(() => {
  const E = (tag, props, ...filhos) => { const n = Object.assign(document.createElement(tag), props); n.append(...filhos); return n; };
  const ler = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
  const view = document.getElementById("view"), local = document.getElementById("local"), nav = document.getElementById("nav");

  document.head.append(E("style", { textContent: `
#f-barra{display:flex;flex-wrap:wrap;gap:8px}#f-barra[hidden],#f-alerta[hidden]{display:none}
#f-barra button,.f-painel button{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:999px;padding:9px 13px;font:700 .85rem/1.1 inherit;font-family:inherit;cursor:pointer}
#f-alerta{display:grid;gap:4px;border-radius:14px;padding:12px 14px;background:#fff1c2;color:#4a3200;border:2px solid #e0a100}
#f-alerta.f-perigo{background:#ffe0cc;color:#5c2200;border-color:#e8590c}#f-alerta.f-grande{background:#ffd9dc;color:#5c0710;border-color:#c4141c}
#f-alerta a{color:inherit;font-weight:700}#f-alerta small{display:block}
.f-painel{width:min(560px,calc(100vw - 24px));max-height:85vh;border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--fg);padding:16px;overflow-y:auto}
.f-painel::backdrop{background:rgba(0,0,0,.6)}.f-painel h2{margin:0 0 10px}.f-painel a{color:var(--accent)}
.f-painel form{display:flex;gap:8px}.f-painel input{flex:1;min-width:0}.f-item{border-top:1px solid var(--line);padding:10px 0;display:grid;gap:3px;overflow-wrap:anywhere}
.f-zap{display:inline-flex;align-items:center;font:700 .8rem/1 inherit;font-family:inherit;color:#fff!important;background:#128c4a;border-radius:999px;padding:7px 11px;text-decoration:none}
.f-painel h3{margin:16px 0 6px}.f-aviso{background:#fff1c2;color:#4a3200;border-radius:10px;padding:10px;font-weight:700}
.f-cv{display:grid!important;gap:8px}.f-cv input,.f-cv textarea{width:100%;box-sizing:border-box;font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px}.f-painel pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;border:1px solid var(--line);border-radius:10px;padding:10px}
:root[data-theme="dark"] #view .chips:has(button:nth-child(4):last-child){background:#1c1c1e}
:root[data-theme="dark"] #view .chips button{color:#a1a1aa}
:root[data-theme="dark"] #view .chips:has(button:nth-child(4):last-child) button:not([aria-pressed="true"]){color:#b4b4bd}
:root[data-theme="dark"] #view .chips button[aria-pressed="true"]{color:#ff6b7a;border-bottom-color:#ff6b7a}
:root[data-theme="dark"] #view .chips:has(button:nth-child(4):last-child) button[aria-pressed="true"]{background:#3a3a3e;color:#fff}
:root[data-theme="dark"] #nav{background:#1c1c1e;border-color:#2c2c2e}
:root[data-theme="dark"] #nav button{color:#a1a1aa}:root[data-theme="dark"] #nav button[aria-current="true"]{color:#ff6b7a}
:root[data-theme="dark"] #y-tarja{--y-f1:#16294a;--y-f2:#1d2f4d;--y-t:#e6efff;--y-b:#2d4672}` }));

  // ---------- Modo noturno ----------
  const escuro = () => (document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
  const salvo = ler("nd_tema");
  if (salvo === "dark" || salvo === "light") document.documentElement.dataset.theme = salvo;
  const botaoTema = E("button", { type: "button", onclick() { const t = escuro() ? "light" : "dark"; document.documentElement.dataset.theme = t; gravar("nd_tema", t); rotulo(); } });
  const rotulo = () => { botaoTema.textContent = escuro() ? "☀️ Modo claro" : "🌙 Modo noturno"; };
  rotulo();

  // ---------- Janelas ----------
  function painel(titulo, ...corpo) {
    const d = E("dialog", { className: "f-painel" }, E("h2", { textContent: titulo }), ...corpo, E("p", {}, E("button", { type: "button", textContent: "Fechar", onclick: () => d.close() })));
    document.body.append(d);
    return d;
  }

  // ---------- Busca por assunto ----------
  const campo = E("input", { type: "search", placeholder: "Ex.: concurso, BR-316", ariaLabel: "Assunto da notícia", maxLength: 80, required: true });
  const achados = E("div", { ariaLive: "polite" });
  let pedidoAtual = 0;
  const form = E("form", { onsubmit: async ev => {
    ev.preventDefault();
    const q = campo.value.trim(); if (!q) return;
    const meu = ++pedidoAtual;
    achados.replaceChildren(E("p", { textContent: "Buscando…" }));
    try {
      const r = await fetch("api/noticias?q=" + encodeURIComponent(q), { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error("status " + r.status);
      const l = (await r.json()).noticias.filter(n => /^https?:\/\//.test(n.url));
      if (meu !== pedidoAtual) return;
      achados.replaceChildren(...(l.length ? l.map(n => E("div", { className: "f-item" }, E("a", { href: n.url, target: "_blank", rel: "noopener", textContent: n.titulo }), E("small", { textContent: [n.fonte, n.data].filter(Boolean).join(" · ") }), E("div", {}, zap(n.titulo, n.url)))) : [E("p", { textContent: "Nenhuma notícia recente sobre esse assunto." })]));
    } catch (e) {
      if (meu !== pedidoAtual) return;
      achados.replaceChildren(E("p", { textContent: "Não foi possível buscar agora. Tente de novo em alguns minutos." }));
      window.anotar?.("busca: " + e.message);
    }
  } }, campo, E("button", { textContent: "Buscar" }));
  const busca = painel("Buscar notícia por assunto", form, achados);

  // ---------- Empregos ----------
  const vagas = E("div", { ariaLive: "polite" });
  let vagasDe = "";
  async function buscarVagas() {
    const [cidade, uf] = (local?.textContent || "").split(" - ");
    const onde = [cidade, uf === "MA" ? "Maranhão" : uf].filter(Boolean).join(" ");
    if (onde === vagasDe) return;
    vagasDe = onde;
    vagas.replaceChildren(E("p", { textContent: "Buscando notícias de vagas em " + cidade + "…" }));
    try {
      const r = await fetch("api/noticias?q=" + encodeURIComponent("vagas de emprego " + onde), { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error("status " + r.status);
      const l = (await r.json()).noticias.filter(n => /^https?:\/\//.test(n.url)).slice(0, 8);
      if (onde !== vagasDe) return;
      vagas.replaceChildren(...(l.length ? l.map(n => E("div", { className: "f-item" }, E("a", { href: n.url, target: "_blank", rel: "noopener", textContent: n.titulo }), E("small", { textContent: [n.fonte, n.data].filter(Boolean).join(" · ") }), E("div", {}, zap(n.titulo, n.url)))) : [E("p", { textContent: "Nenhuma notícia recente de vagas para " + cidade + "." })]));
    } catch (e) {
      vagasDe = "";
      vagas.replaceChildren(E("p", { textContent: "Não foi possível buscar as vagas agora. Tente de novo em alguns minutos." }));
      window.anotar?.("empregos: " + e.message);
    }
  }
  const OFICIAIS = [
    ["Vagas do Sine (gov.br)", "https://www.gov.br/pt-br/servicos/buscar-emprego-no-sistema-nacional-de-emprego-sine"],
    ["Carteira de Trabalho Digital", "https://www.gov.br/trabalho-e-emprego/pt-br/servicos/trabalhador/carteira-de-trabalho"],
    ["Agências do Sine no Maranhão", "https://trabalho.ma.gov.br/agencias-do-sine"],
    ["Rede de atendimento ao trabalhador no MA", "https://www.gov.br/trabalho-e-emprego/pt-br/canais_atendimento/unidades-de-atendimento/rede-de-atendimento-do-trabalho-no-ma"],
    ["Sine Municipal de Imperatriz", "https://imperatriz.ma.gov.br/pmi/sine/"],
    ["Estágio e Jovem Aprendiz (CIEE)", "https://portal.ciee.org.br/quero-uma-vaga/"]];

  // Currículo: o texto é montado no próprio aparelho; nada é guardado nem enviado pelo app.
  const CAMPOS = [["nome", "Nome completo"], ["contato", "Telefone ou e-mail"], ["cidade", "Cidade e estado"], ["objetivo", "Vaga que procura"], ["escola", "Escolaridade", true], ["experiencia", "Experiência (onde, o que fazia, quanto tempo)", true], ["cursos", "Cursos e habilidades", true]];
  const entradas = CAMPOS.map(([id, rotulo, longo]) => E(longo ? "textarea" : "input", { id: "f-cv-" + id, placeholder: rotulo, ariaLabel: rotulo, maxLength: longo ? 800 : 100, ...(longo ? { rows: 3 } : {}) }));
  const pronto = E("div", { ariaLive: "polite" });
  const curriculo = E("form", { className: "f-cv", onsubmit(ev) {
    ev.preventDefault();
    const v = Object.fromEntries(CAMPOS.map(([id], i) => [id, entradas[i].value.trim()]));
    if (!v.nome || !v.contato) { pronto.replaceChildren(E("p", { textContent: "Preencha pelo menos o nome e o contato." })); return; }
    const parte = (titulo, t) => t ? "\n\n" + titulo + "\n" + t : "";
    const texto = v.nome.toUpperCase() + "\n" + [v.cidade, v.contato].filter(Boolean).join(" · ") + parte("OBJETIVO", v.objetivo) + parte("ESCOLARIDADE", v.escola) + parte("EXPERIÊNCIA", v.experiencia) + parte("CURSOS E HABILIDADES", v.cursos);
    const copiar = E("button", { type: "button", textContent: "Copiar", onclick: () => navigator.clipboard.writeText(texto).then(() => { copiar.textContent = "Copiado"; }).catch(() => { copiar.textContent = "Selecione o texto e copie"; }) });
    pronto.replaceChildren(E("pre", { textContent: texto }), copiar, " ", E("a", { className: "f-zap", href: "https://wa.me/?text=" + encodeURIComponent(texto), target: "_blank", rel: "noopener", textContent: "Enviar no WhatsApp" }));
  } }, ...entradas, E("button", { textContent: "Montar currículo" }), pronto);

  const empregos = painel("Empregos",
    E("p", { className: "f-aviso", textContent: "Cuidado com golpe: vaga de verdade não cobra taxa, curso ou depósito para contratar." }),
    E("h3", { textContent: "Onde se candidatar" }),
    ...OFICIAIS.map(([nome, url]) => E("div", { className: "f-item" }, E("a", { href: url, target: "_blank", rel: "noopener", textContent: nome }))),
    E("h3", { textContent: "Notícias de vagas na sua cidade" }), vagas,
    E("h3", { textContent: "Montar meu currículo" }),
    E("p", { textContent: "O texto fica só na tela: o app não guarda nem envia. Não coloque CPF, RG nem dados de banco." }), curriculo);

  // ---------- Marés ----------
  const PDF = "https://www.marinha.mil.br/chm/sites/www.marinha.mil.br.chm/files/dados_de_mare/";
  const mares = painel("Tábua de marés no Maranhão",
    E("p", { textContent: "Tábuas oficiais de 2027 da Marinha do Brasil (arquivo PDF):" }),
    ...[["São Luís", "10%20-%20S%C3%83O%20LU%C3%8DS%20%28ESTADO%20DO%20MARANH%C3%83O%29%20-%202027_0.pdf"],
      ["Porto de Itaqui", "12%20-%20PORTO%20DE%20ITAQUI%20%28ESTADO%20DO%20MARANH%C3%83O%29%20-%202027_0.pdf"],
      ["Terminal da Ponta da Madeira", "11%20-%20TERMINAL%20DA%20PONTA%20DA%20MADEIRA%20%28ESTADO%20DO%20MARANH%C3%83O%29%20-%202027_0.pdf"]]
      .map(([nome, arq]) => E("div", { className: "f-item" }, E("a", { href: PDF + arq, target: "_blank", rel: "noopener", textContent: nome }))),
    E("div", { className: "f-item" }, E("a", { href: "https://www.marinha.mil.br/chm/tabuas-de-mare-2027", target: "_blank", rel: "noopener", textContent: "Todos os portos no site da Marinha" })));

  // ---------- WhatsApp em cada notícia ----------
  function zap(titulo, url) {
    return E("a", { className: "f-zap", href: "https://wa.me/?text=" + encodeURIComponent(titulo + "\n" + url), target: "_blank", rel: "noopener", textContent: "Enviar no WhatsApp" });
  }
  function colocarZap() {
    for (const post of view.querySelectorAll(".post")) {
      const acoes = post.querySelector(".acts"), link = post.querySelector(':scope > a[href^="https://"]'), titulo = post.querySelector("h3");
      if (acoes && link && titulo && !acoes.querySelector(".f-zap")) acoes.append(zap(titulo.textContent, link.href));
    }
  }

  // ---------- Alerta de tempo (INMET) ----------
  const alerta = E("div", { id: "f-alerta", hidden: true, role: "status" });
  let cidadeAtual = "", vez = 0;
  const quandoTexto = s => { const m = s.match(/(\d{4})-(\d\d)-(\d\d)/); const h = s.match(/[ T](\d\d:\d\d)$/); return m ? m[3] + "/" + m[2] + (h ? " às " + h[1] : "") : ""; };
  async function verAlerta() {
    const [cidade, uf] = (local?.textContent || "").split(" - ");
    const meu = ++vez;
    if (!cidade || !uf) { alerta.hidden = true; return; }
    try {
      const r = await fetch(`api/alerta?cidade=${encodeURIComponent(cidade)}&uf=${encodeURIComponent(uf)}`, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error("status " + r.status);
      const { avisos } = await r.json();
      if (meu !== vez) return;
      if (!avisos.length) { alerta.hidden = true; return; }
      const grave = avisos[0].severidade.toLowerCase();
      alerta.className = grave.includes("grande") ? "f-grande" : grave === "perigo" ? "f-perigo" : "";
      alerta.replaceChildren(E("strong", { textContent: "⚠️ Alerta do Inmet para " + cidade }),
        ...avisos.map(a => E("small", { textContent: [a.evento, a.severidade, a.inicio && "de " + quandoTexto(a.inicio), a.fim && "até " + quandoTexto(a.fim), a.quando === "futuro" ? "(previsto)" : ""].filter(Boolean).join(" · ") })),
        E("small", {}, E("a", { href: "https://alertas2.inmet.gov.br/", target: "_blank", rel: "noopener", textContent: "Ver no Inmet" }), " · Emergência: Bombeiros 193, Defesa Civil 199"));
      alerta.hidden = false;
    } catch (e) {
      if (meu === vez) alerta.hidden = true;
      window.anotar?.("alerta: " + e.message);
    }
  }

  // ---------- Montagem ----------
  const barra = E("div", { id: "f-barra" },
    E("button", { type: "button", textContent: "🔎 Buscar assunto", onclick: () => { busca.showModal(); campo.focus(); } }),
    E("button", { type: "button", textContent: "💼 Empregos", onclick: () => { empregos.showModal(); buscarVagas(); } }),
    E("button", { type: "button", textContent: "🌊 Marés", onclick: () => mares.showModal() }),
    botaoTema);
  view.parentNode.insertBefore(alerta, view);
  view.parentNode.insertBefore(barra, view);
  const aoMudarTela = () => { barra.hidden = nav.querySelector("[aria-current=true]")?.textContent !== "Início"; };
  new MutationObserver(aoMudarTela).observe(nav, { childList: true });
  new MutationObserver(colocarZap).observe(view, { childList: true });
  new MutationObserver(() => { if (local.textContent !== cidadeAtual) { cidadeAtual = local.textContent; alerta.hidden = true; verAlerta(); } }).observe(local, { childList: true, characterData: true, subtree: true });
  cidadeAtual = local.textContent;
  aoMudarTela(); colocarZap(); verAlerta();
  setInterval(() => { if (!document.hidden) verAlerta(); }, 10 * 60000);
})();
