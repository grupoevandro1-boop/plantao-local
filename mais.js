// Serviços extras do Notícias Diárias. Módulo isolado (prefixo y-): não altera nada que já existe.
(() => {
  const view = document.getElementById("view");
  if (!view) return;
  const E = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x !== null && x !== undefined && x !== false)); return e; };
  const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const link = (texto, href) => E("a", { href, textContent: texto, target: "_blank", rel: "noopener noreferrer" });
  const hora = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const UF = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins" };
  const cidade = () => { const c = ler("cidade", null); return Array.isArray(c) && typeof c[0] === "string" ? c : ["São Paulo", "SP"]; };
  async function buscar(url) {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  // Busca com último dado válido guardado no aparelho (até o limite de horas).
  async function comCache(chave, horas, fn) {
    try { const v = { em: Date.now(), dados: await fn() }; gravar(chave, v); return v; }
    catch (e) {
      try { window.anotar?.(chave + ": " + e.message); } catch {}
      const v = ler(chave, null);
      return v && Date.now() - v.em < horas * 36e5 ? { ...v, velho: true } : null;
    }
  }
  const quando = v => E("p", { className: "meta", textContent: (v.velho ? "Fonte indisponível agora. Último dado válido, de " : "Atualizado em ") + hora(v.em) + "." });

  const cartao = (...k) => E("div", { className: "card" }, ...k);
  const falha = texto => E("div", { className: "card y-aviso", role: "status" }, E("strong", { textContent: texto }), E("button", { type: "button", textContent: "Tentar de novo", onclick: () => desenhar() }));

  async function dadosJogos() {
    const v = await comCache("nd_y_jogos", 6, async () => { const j = await buscar("api/mais?tipo=jogos"); if (!Array.isArray(j.itens)) throw new Error("resposta inválida"); return j; });
    return v && new Date(v.em).toDateString() === new Date().toDateString() ? v : null;
  }
  async function jogos() {
    const v = await dadosJogos();
    if (!v) return [falha("Jogos indisponíveis agora.")];
    const { itens, falharam = [] } = v.dados;
    return [quando(v),
      falharam.length ? E("p", { className: "meta", textContent: "Sem resposta agora: " + falharam.join(", ") + "." }) : null,
      ...(itens.length ? itens.map(i => cartao(E("div", { className: "meta", textContent: i.liga + " · " + hora(i.inicio) }), E("strong", { textContent: i.casa + " " + (i.placar || "x") + " " + i.fora }), E("div", { textContent: i.situacao })))
        : [E("p", { textContent: "Nenhum jogo hoje nas competições acompanhadas" + (falharam.length ? " que responderam." : ".") })]),
      E("p", { className: "meta", textContent: "Fonte: ESPN (não oficial)." })];
  }

  function dadosPrevisao(c) {
    return comCache("nd_y_clima_" + c.join("-"), 6, async () => {
      const g = await buscar("https://geocoding-api.open-meteo.com/v1/search?count=10&language=pt&countryCode=BR&name=" + encodeURIComponent(c[0]));
      const l = g.results?.find(r => r.admin1 === UF[c[1]]) || (c[1] ? null : g.results?.[0]);
      if (!l) throw new Error("cidade não encontrada");
      const w = await buscar("https://api.open-meteo.com/v1/forecast?daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum&forecast_days=7&timezone=auto&latitude=" + l.latitude + "&longitude=" + l.longitude);
      if (!w.daily?.time?.length) throw new Error("sem previsão");
      return w.daily;
    });
  }
  async function previsao() {
    const c = cidade(), v = await dadosPrevisao(c);
    if (!v) return [falha("Previsão indisponível para " + c[0] + ".")];
    const d = v.dados, n = x => Number.isFinite(x) ? Math.round(x) : "--";
    return [E("h3", { textContent: "7 dias em " + c.filter(Boolean).join(" - ") }), quando(v),
      ...d.time.map((t, i) => cartao(
        E("strong", { textContent: new Date(t + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" }) }),
        E("div", { textContent: "Mín. " + n(d.temperature_2m_min[i]) + "° · Máx. " + n(d.temperature_2m_max[i]) + "°" }),
        E("div", { textContent: "Chance de chuva " + n(d.precipitation_probability_max[i]) + "% · volume " + (Number.isFinite(d.precipitation_sum[i]) ? d.precipitation_sum[i].toLocaleString("pt-BR") : "--") + " mm" }))),
      E("p", { className: "meta", textContent: "Fonte: Open-Meteo.com. Para outra cidade, use a busca do topo." })];
  }

  function blocosVagas(c) {
    const estado = UF[c[1]] || c[0];
    return [["Vagas de emprego em " + c[0], "vagas de emprego " + c[0] + " " + (UF[c[1]] || "")], ["Concursos em " + estado, "concurso público inscrições abertas " + estado]];
  }
  function dadosVagas(c, i) {
    return comCache("nd_y_vagas" + i + "_" + c.join("-"), 48, async () => {
      const j = await buscar("api/noticias?q=" + encodeURIComponent(blocosVagas(c)[i][1]));
      if (!j.noticias?.length) throw new Error("vazio");
      return j.noticias.filter(x => String(x.url).startsWith("https://")).slice(0, 6);
    });
  }
  async function vagas() {
    const c = cidade();
    const blocos = blocosVagas(c);
    const res = await Promise.all(blocos.map((_, i) => dadosVagas(c, i)));
    const partes = [E("p", { className: "meta", textContent: "São notícias sobre vagas e editais. Confirme no site oficial e nunca pague para se candidatar a uma vaga." })];
    res.forEach((v, i) => {
      partes.push(E("h3", { textContent: blocos[i][0] }));
      if (!v) { partes.push(falha("Indisponível agora.")); return; }
      partes.push(quando(v), ...v.dados.map(x => cartao(E("strong", { textContent: x.titulo }), E("div", { className: "meta", textContent: [x.fonte, x.data].filter(Boolean).join(" · ") }), link("Abrir", x.url))));
    });
    return partes;
  }

  const TELEFONES = [["190", "Polícia Militar"], ["192", "SAMU (ambulância)"], ["193", "Corpo de Bombeiros"], ["197", "Polícia Civil"], ["191", "Polícia Rodoviária Federal"], ["199", "Defesa Civil"], ["180", "Central de Atendimento à Mulher"], ["100", "Direitos Humanos (crianças, idosos e outros)"], ["188", "CVV, apoio emocional (24 horas)"], ["181", "Disque Denúncia (não existe em todos os estados)"], ["136", "Disque Saúde"], ["135", "INSS"]];
  async function telefones() {
    return [E("p", { textContent: "Em risco imediato, ligue 190, 192 ou 193. As ligações de emergência são gratuitas." }),
      ...TELEFONES.map(([n, nome]) => cartao(E("div", { className: "y-linha" }, E("span", { textContent: nome }), E("a", { className: "y-fone", href: "tel:" + n, textContent: n, ariaLabel: "Ligar " + n + ", " + nome }))))];
  }

  // Datas publicadas oficialmente; conferidas em 31/12/2026. Nada é calculado nem estimado.
  const FERIADOS = [["2027-01-01", "Confraternização Universal"], ["2027-02-08", "Carnaval (ponto facultativo)"], ["2027-02-09", "Carnaval (ponto facultativo)"], ["2027-03-26", "Paixão de Cristo"], ["2027-04-21", "Tiradentes"], ["2027-05-01", "Dia do Trabalho"], ["2027-05-27", "Corpus Christi (ponto facultativo)"], ["2027-09-07", "Independência do Brasil"], ["2027-10-12", "Nossa Senhora Aparecida"], ["2027-11-02", "Finados"], ["2027-11-15", "Proclamação da República"], ["2027-11-20", "Consciência Negra"], ["2027-12-25", "Natal"]];
  // INSS até 1 salário mínimo: finais 1,2,3,4,5,6,7,8,9,0 ("dd/mm"), por mês de referência.
  const INSS = [["Dezembro/2026", "22/12 23/12 28/12 29/12 30/12 04/01 05/01 06/01 07/01 08/01"], ["Janeiro/2027", "25/01 26/01 27/01 28/01 29/01 01/02 02/02 03/02 04/02 05/02"], ["Fevereiro/2027", "22/02 23/02 24/02 25/02 26/02 01/03 02/03 03/03 04/03 05/03"], ["Março/2027", "24/03 25/03 29/03 30/03 31/03 01/04 02/04 05/04 06/04 07/04"], ["Abril/2027", "26/04 27/04 28/04 29/04 30/04 03/05 04/05 05/05 06/05 07/05"], ["Maio/2027", "24/05 25/05 26/05 28/05 31/05 01/06 02/06 03/06 04/06 07/06"], ["Junho/2027", "24/06 25/06 28/06 29/06 30/06 01/07 02/07 05/07 06/07 07/07"], ["Julho/2027", "26/07 27/07 28/07 29/07 30/07 02/08 03/08 04/08 05/08 06/08"], ["Agosto/2027", "25/08 26/08 27/08 30/08 31/08 01/09 02/09 03/09 06/09 08/09"], ["Setembro/2027", "24/09 27/09 28/09 29/09 30/09 01/10 04/10 05/10 06/10 07/10"], ["Outubro/2027", "25/10 26/10 27/10 28/10 29/10 01/11 03/11 04/11 05/11 08/11"], ["Novembro/2027", "24/11 25/11 26/11 29/11 30/11 01/12 02/12 03/12 06/12 07/12"], ["Dezembro/2027", "23/12 27/12 28/12 29/12 30/12 03/01 04/01 05/01 06/01 07/01"]];
  // Bolsa Família 2027: [mês, "finais:dia"].
  const BOLSA = [[1, "1:18 2:19 3:20 4,5,6,7,8,9,0:21"], [2, "1:15 2:16 3:17 4,5,6,7,8,9,0:18"], [3, 16], [4, 13], [5, 18], [6, 15], [7, 13], [8, 17], [9, 14], [10, 19], [11, 16], [12, 14]].map(([m, v]) => [m, typeof v === "string" ? v : `1,2:${v} 3,4,5:${v + 1} 6,7,8:${v + 2} 9,0:${v + 3}`]);
  const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const iso = () => new Date().toLocaleDateString("en-CA");
  async function calendario() {
    const hoje = iso();
    const feriados = FERIADOS.filter(f => f[0] >= hoje);
    // Mostra o ciclo de pagamento que ainda não terminou.
    const i = INSS.findIndex(([ref, d]) => { const [dia, mes] = d.split(" ")[9].split("/"); const [nome, ano] = ref.split("/"); const a = Number(ano) + (nome === "Dezembro" ? 1 : 0) + (Number(mes) < MESES.indexOf(nome) + 1 && nome !== "Dezembro" ? 1 : 0); return `${a}-${mes}-${dia}` >= hoje; });
    const bf = BOLSA.find(([m, t]) => `2027-${String(m).padStart(2, "0")}-${String(Math.max(...t.split(" ").map(p => Number(p.split(":")[1])))).padStart(2, "0")}` >= hoje);
    const partes = [E("h3", { textContent: "Próximos feriados nacionais" })];
    partes.push(...(feriados.length ? feriados.slice(0, 6).map(([d, n]) => cartao(E("strong", { textContent: n }), E("div", { textContent: new Date(d + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) }))) : [E("p", { textContent: "Calendário a atualizar." })]));
    partes.push(E("p", { className: "meta", textContent: "Feriados estaduais e municipais não entram na lista." }));
    partes.push(E("h3", { textContent: "INSS (até 1 salário mínimo)" }));
    if (i < 0) partes.push(E("p", { textContent: "Calendário a atualizar." }));
    else for (const [ref, d] of INSS.slice(i, i + 2)) partes.push(cartao(E("strong", { textContent: "Benefício de " + ref }), E("div", { textContent: d.split(" ").map((x, n) => "final " + (n === 9 ? 0 : n + 1) + ": " + x).join(" · ") })));
    partes.push(E("p", { className: "meta", textContent: "Final = último número antes do traço. Quem ganha acima do mínimo tem datas próprias: confira no Meu INSS ou ligue 135." }));
    partes.push(E("h3", { textContent: "Bolsa Família" }));
    partes.push(bf ? cartao(E("strong", { textContent: MESES[bf[0] - 1] + " de 2027" }), E("div", { textContent: bf[1].split(" ").map(p => { const [f, d] = p.split(":"); return "NIS final " + f.replace(/,/g, ", ") + ": " + String(d).padStart(2, "0") + "/" + String(bf[0]).padStart(2, "0"); }).join(" · ") })) : E("p", { textContent: "Calendário a atualizar." }));
    partes.push(E("p", { className: "meta", textContent: "Datas podem mudar por decisão oficial. Confirme no aplicativo oficial antes de sair de casa." }));
    return partes;
  }

  // Frases escritas para o aplicativo (sem atribuição a autores).
  const FRASES = ["Bom dia! Que hoje você encontre motivo para sorrir nas coisas simples.", "Um passo pequeno hoje vale mais que um plano grande guardado.", "Que a sua casa tenha paz, saúde e boas notícias.", "Recomeçar também é avançar. Tenha um ótimo dia!", "Gentileza não custa nada e muda o dia de alguém.", "Faça o que der com o que você tem. Já é um bom começo.", "Que não falte coragem para começar nem paciência para continuar.", "Cuide de quem você ama. Mande um oi hoje.", "Dia novo, página em branco. Escreva algo bom.", "Descansar também faz parte do caminho. Se cuide!", "Que a esperança acorde junto com você.", "Agradeça o que chegou e siga firme pelo que falta.", "Boas conversas e um bom café fazem o dia render.", "Você não precisa resolver tudo hoje. Resolva uma coisa e respire."];
  let salto = 0;
  async function frase() {
    const agora = new Date(), n = Math.floor((agora - agora.getTimezoneOffset() * 6e4) / 864e5);
    const f = FRASES[(n + salto) % FRASES.length];
    const aviso = E("div", { className: "meta", role: "status" });
    return [cartao(E("p", { className: "y-frase", textContent: f }),
      E("div", { className: "acts" }, link("Enviar no WhatsApp", "https://wa.me/?text=" + encodeURIComponent(f)),
        E("button", { type: "button", textContent: "Copiar", onclick: () => navigator.clipboard?.writeText(f).then(() => { aviso.textContent = "Copiado."; }).catch(() => { aviso.textContent = "Não foi possível copiar."; }) ?? (aviso.textContent = "Selecione o texto para copiar.") }),
        E("button", { type: "button", textContent: "Outra frase", onclick: () => { salto++; desenhar(); } })), aviso)];
  }

  const SECOES = [["jogos", "Jogos", jogos], ["previsao", "Previsão", previsao], ["vagas", "Vagas e concursos", vagas], ["telefones", "Telefones úteis", telefones], ["calendario", "Calendário", calendario], ["frase", "Frase do dia", frase]];
  document.head.append(E("style", { textContent: `
  #y-tarja{--y-f1:#eff6ff;--y-f2:#f8fafc;--y-t:#1e293b;--y-b:#dbeafe;display:flex;align-items:center;flex-shrink:0;min-width:0;height:42px;overflow:hidden;border:1px solid var(--y-b);border-radius:999px;background:linear-gradient(90deg,var(--y-f1),var(--y-f2));color:var(--y-t);box-shadow:0 2px 6px rgba(15,23,42,.05);user-select:none}
  @media(prefers-color-scheme:dark){:root:not([data-theme="light"]) #y-tarja{--y-f1:#16294a;--y-f2:#1d2f4d;--y-t:#e6efff;--y-b:#2d4672}}
  #y-tarja .y-selo{flex-shrink:0;height:100%;border:0;border-radius:0;background:linear-gradient(135deg,#0284c7,#1d4ed8);color:#fff;font-size:.6875rem;font-weight:800;letter-spacing:.6px;padding:0 14px;box-shadow:2px 0 8px rgba(29,78,216,.18);z-index:1}
  #y-tarja .y-jan{flex:1;min-width:0;overflow:hidden}
  #y-tarja .y-trilho{display:flex;width:max-content;animation:y-rola var(--y-dur,45s) linear infinite}
  #y-tarja .y-grupo{display:flex}
  #y-tarja .y-item{display:flex;align-items:center;gap:6px;white-space:nowrap;border:0;border-radius:0;background:none;color:inherit;font-size:.8125rem;font-weight:500;height:40px;padding:0 0 0 18px}
  #y-tarja .y-item b{font-size:.6875rem;font-weight:700;padding:2px 7px;border-radius:999px;background:var(--y-fundo);color:var(--y-cor)}
  #y-tarja .y-item::after{content:"•";color:#94a3b8;padding-left:12px}
  #y-tarja .y-pausa{flex-shrink:0;width:36px;height:36px;padding:0;border:0;border-radius:999px;background:transparent;color:inherit;font-size:.6875rem}
  #y-tarja:active .y-trilho,#y-tarja.y-toque .y-trilho,#y-tarja.y-parada .y-trilho,#y-tarja .y-jan:has(:focus-visible) .y-trilho{animation-play-state:paused}
  @media(hover:hover){#y-tarja .y-jan:hover .y-trilho{animation-play-state:paused}}
  @keyframes y-rola{to{transform:translateX(-50%)}}
  @media(prefers-reduced-motion:reduce){#y-tarja .y-jan{overflow-x:auto}#y-tarja .y-trilho{animation:none}#y-tarja .y-grupo+.y-grupo,#y-tarja .y-pausa{display:none}}
  #y-painel{width:min(680px,100%);height:min(88vh,100%);max-width:100%;max-height:100%;padding:0;border:1px solid var(--line);border-radius:16px;background:var(--bg);color:var(--fg);overflow:hidden}
  #y-painel[open]{display:flex;flex-direction:column}#y-painel::backdrop{background:rgba(0,0,0,.6)}
  @media(max-width:600px){#y-painel{height:100%;width:100%;margin:0;border:0;border-radius:0}}
  .y-topo{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 16px}.y-topo h2{font-size:1.3rem;margin:0}
  #y-abas{display:flex;gap:8px;overflow-x:auto;padding:0 16px 10px;flex-shrink:0}#y-abas button{white-space:nowrap;flex-shrink:0}
  #y-corpo{overflow-y:auto;padding:0 16px 24px;display:flex;flex-direction:column;gap:10px;flex:1;min-height:0}#y-corpo>*{flex-shrink:0}
  .y-linha{display:flex;justify-content:space-between;align-items:center;gap:12px}
  .y-fone{font-weight:800;font-size:1.3em;padding:6px 14px;border:1px solid var(--line);border-radius:999px}
  .y-frase{font-size:1.3em;font-weight:700;margin:0}.y-aviso{border-color:var(--red)}` }));
  const titulo = E("h2", { id: "y-titulo" }), fechar = E("button", { type: "button", textContent: "Fechar" });
  const abas = E("div", { id: "y-abas" }), corpo = E("div", { id: "y-corpo" });
  const painel = E("dialog", { id: "y-painel" }, E("div", { className: "y-topo" }, titulo, fechar), abas, corpo);
  painel.setAttribute("aria-labelledby", "y-titulo");
  document.body.append(painel);
  fechar.onclick = () => painel.close();
  // Tarja de serviços: só mostra o que a fonte respondeu; sem resposta, avisa.
  const abrir = id => { atual = id; if (!painel.open) painel.showModal(); desenhar(); };
  const ROTULOS = [["jogos", "⚽ JOGOS", "#166534", "#dcfce7"], ["previsao", "🌦️ PREVISÃO", "#1e40af", "#dbeafe"], ["vagas", "💼 VAGAS", "#92400e", "#fef3c7"], ["telefones", "🚨 UTILIDADE PÚBLICA", "#6b21a8", "#f3e8ff"], ["calendario", "📅 CALENDÁRIO", "#9a3412", "#ffedd5"], ["frase", "💬 FRASE DO DIA", "#9d174d", "#fce7f3"]];
  const textos = { jogos: "carregando…", previsao: "carregando…", vagas: "carregando…", telefones: "Polícia 190 · SAMU 192 · Bombeiros 193", calendario: "feriados e pagamentos", frase: "envie pelo WhatsApp" };
  const tarja = E("section", { id: "y-tarja" });
  tarja.setAttribute("aria-label", "Serviços: toque para abrir");
  const grupos = [0, 1].map(copia => {
    const g = E("div", { className: "y-grupo" }, ...ROTULOS.map(([id, nome, cor, fundo]) => {
      const b = E("button", { type: "button", className: "y-item", onclick: () => abrir(id) }, E("b", { textContent: nome }), E("span"));
      b.dataset.id = id; b.style.setProperty("--y-cor", cor); b.style.setProperty("--y-fundo", fundo); if (copia) b.tabIndex = -1;
      return b;
    }));
    if (copia) g.setAttribute("aria-hidden", "true");
    return g;
  });
  const pausa = E("button", { type: "button", className: "y-pausa", textContent: "❚❚", ariaLabel: "Pausar ou continuar os serviços" });
  pausa.onclick = () => { pausa.textContent = tarja.classList.toggle("y-parada") ? "▶" : "❚❚"; };
  tarja.append(E("button", { type: "button", className: "y-selo", textContent: "SERVIÇOS", onclick: () => abrir("jogos") }), E("div", { className: "y-jan" }, E("div", { className: "y-trilho" }, ...grupos)), pausa);
  // Pausa enquanto o dedo (ou o mouse) está apertado sobre a tarja.
  tarja.addEventListener("pointerdown", () => tarja.classList.add("y-toque"));
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) tarja.addEventListener(ev, () => tarja.classList.remove("y-toque"));
  view.parentElement.insertBefore(tarja, view);
  function pintar() {
    for (const g of grupos) for (const b of g.children) b.lastChild.textContent = textos[b.dataset.id];
    const largura = grupos[0].scrollWidth;
    if (largura) tarja.style.setProperty("--y-dur", Math.round(largura / 40) + "s");
  }
  const curto = t => t.length > 60 ? t.slice(0, 59).trimEnd() + "…" : t;
  const antigo = v => v.velho ? " (de " + hora(v.em) + ")" : "";
  let rodada = 0;
  async function atualizarTarja() {
    const n = ++rodada, c = cidade();
    const um = async (id, fn) => { let t; try { t = await fn(); } catch { t = null; } if (n !== rodada) return; textos[id] = t || "indisponível agora"; pintar(); };
    await Promise.all([
      um("jogos", async () => {
        const v = await dadosJogos();
        if (!v) return null;
        const j = v.dados.itens.find(x => x.situacao.startsWith("Ao vivo")) || v.dados.itens[0];
        if (!j) return v.dados.falharam?.length ? "nenhum jogo nas competições que responderam" : "nenhum jogo hoje" + antigo(v);
        const total = v.dados.itens.length;
        return j.casa + " " + (j.placar || "x") + " " + j.fora + (total > 1 ? " · mais " + (total - 1) : "") + antigo(v);
      }),
      um("previsao", async () => {
        const v = await dadosPrevisao(c);
        if (!v) return null;
        const d = v.dados, i = d.time.indexOf(iso());
        if (i < 0) return null;
        const num = x => Number.isFinite(x) ? Math.round(x) : "--";
        return c[0] + " " + num(d.temperature_2m_min[i]) + "° a " + num(d.temperature_2m_max[i]) + "° · chuva " + num(d.precipitation_probability_max[i]) + "%" + antigo(v);
      }),
      um("vagas", async () => { const v = await dadosVagas(c, 0); return v?.dados[0] ? curto(v.dados[0].titulo) + antigo(v) : null; })
    ]);
  }
  pintar();
  atualizarTarja();
  setInterval(() => { if (!document.hidden) atualizarTarja(); }, 120000);
  const local = document.getElementById("local");
  if (local) { let ultima = cidade().join(); new MutationObserver(() => { const c = cidade().join(); if (c !== ultima) { ultima = c; textos.previsao = textos.vagas = "carregando…"; pintar(); atualizarTarja(); } }).observe(local, { childList: true, characterData: true, subtree: true }); }

  let atual = "jogos", pedido = 0;
  async function desenhar(silencioso) {
    const n = ++pedido, [id, nome, fn] = SECOES.find(s => s[0] === atual);
    titulo.textContent = nome;
    abas.replaceChildren(...SECOES.map(([k, t]) => { const b = E("button", { type: "button", textContent: t, onclick: () => { atual = k; desenhar(); } }); b.setAttribute("aria-pressed", String(k === id)); return b; }));
    if (!silencioso) { corpo.replaceChildren(E("p", { className: "meta", textContent: "Carregando…", role: "status" })); corpo.scrollTop = 0; }
    let partes;
    try { partes = await fn(); } catch (e) { try { window.anotar?.(e.message); } catch {} partes = [falha("Algo deu errado nesta seção.")]; }
    if (n !== pedido) return;
    const topo = corpo.scrollTop;
    corpo.replaceChildren(...partes.filter(Boolean));
    if (silencioso) corpo.scrollTop = topo;
  }
  setInterval(() => { if (painel.open && !document.hidden && atual === "jogos") desenhar(true); }, 60000);
})();
