// Dados das novas seções (/api/extras?tipo=...). Arquivo isolado: nada aqui é inventado.
const UA = { "User-Agent": "Mozilla/5.0 (compatible; NoticiasDiarias/1.0)", Accept: "application/json, application/rss+xml, */*" };
async function baixar(url, limite = 5000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(limite) });
  if (!r.ok) throw new Error(url.split("?")[0] + " respondeu " + r.status);
  return r;
}
const json = async (u, l) => (await baixar(u, l)).json();
const num = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const falhou = e => console.error("[extras]", e?.message || e);

async function yahoo(simbolo) {
  const m = (await json(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?range=1d&interval=1d`)).chart.result[0].meta;
  const valor = num(m.regularMarketPrice), antes = num(m.chartPreviousClose);
  if (valor === null) throw new Error("sem cotação " + simbolo);
  return { valor, var: antes ? (valor / antes - 1) * 100 : null, hora: m.regularMarketTime ? m.regularMarketTime * 1000 : null };
}

const CRIPTO = [["bitcoin", "BTC", "Bitcoin"], ["ethereum", "ETH", "Ethereum"], ["solana", "SOL", "Solana"]];
async function cripto() {
  try {
    const j = await json("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=brl,usd&include_24hr_change=true");
    const itens = CRIPTO.map(([id, sigla, nome]) => ({ id: sigla, nome, brl: num(j[id]?.brl), usd: num(j[id]?.usd), var: num(j[id]?.brl_24h_change), fonte: "CoinGecko" }))
      .filter(i => i.brl !== null && i.usd !== null);
    if (itens.length) return itens;
  } catch (e) { falhou(e); }
  const j = await json("https://economia.awesomeapi.com.br/json/last/BTC-BRL,ETH-BRL,SOL-BRL,BTC-USD,ETH-USD,SOL-USD");
  return CRIPTO.map(([, sigla, nome]) => ({ id: sigla, nome, brl: num(j[sigla + "BRL"]?.bid), usd: num(j[sigla + "USD"]?.bid), var: num(j[sigla + "BRL"]?.pctChange), fonte: "AwesomeAPI" }))
    .filter(i => i.brl !== null && i.usd !== null);
}

const MOEDAS = [["USD", "Dólar"], ["EUR", "Euro"], ["GBP", "Libra"]];
async function moedas() {
  let j = {};
  try { j = await json("https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,GBP-BRL"); } catch (e) { falhou(e); }
  return (await Promise.all(MOEDAS.map(async ([id, nome]) => {
    const a = j[id + "BRL"];
    if (num(a?.bid) !== null) return { id, nome, valor: num(a.bid), var: num(a.pctChange), hora: num(a.timestamp) ? a.timestamp * 1000 : null, fonte: "AwesomeAPI" };
    try { return { id, nome, ...(await yahoo(id + "BRL=X")), fonte: "Yahoo Finance" }; } catch (e) { falhou(e); return null; }
  }))).filter(Boolean);
}

const BOLSA = [["^BVSP", "IBOV", "Ibovespa", "pts"], ["PETR4.SA", "PETR4", "Petrobras PN", "BRL"], ["VALE3.SA", "VALE3", "Vale ON", "BRL"], ["ITUB4.SA", "ITUB4", "Itaú Unibanco PN", "BRL"], ["^GSPC", "SP500", "S&P 500", "pts"], ["^IXIC", "NASDAQ", "Nasdaq", "pts"]];
async function bolsa() {
  return (await Promise.all(BOLSA.map(async ([s, id, nome, un]) => {
    try { return { id, nome, un, ...(await yahoo(s)), fonte: "Yahoo Finance" }; } catch (e) { falhou(e); return null; }
  }))).filter(Boolean);
}

const LOTERIAS = [["megasena", "Mega-Sena"], ["lotofacil", "Lotofácil"], ["quina", "Quina"], ["lotomania", "Lotomania"]];
async function loteria([id, nome]) {
  const montar = (concurso, data, dezenas, acumulou, premio, proximo, fonte) => {
    if (!num(concurso) || !Array.isArray(dezenas) || !dezenas.length) throw new Error("resposta incompleta " + id);
    return { id, nome, concurso: num(concurso), data, dezenas: dezenas.map(String), acumulou: typeof acumulou === "boolean" ? acumulou : null, premio: num(premio), proximo: proximo || "", fonte };
  };
  try {
    const j = await json("https://servicebus2.caixa.gov.br/portaldeloterias/api/" + id, 4000);
    return montar(j.numero, j.dataApuracao, j.listaDezenas, j.acumulado, j.valorEstimadoProximoConcurso, j.dataProximoConcurso, "Caixa");
  } catch (e) { falhou(e); }
  try {
    const j = await json(`https://loteriascaixa-api.herokuapp.com/api/${id}/latest`, 5000);
    return montar(j.concurso, j.data, j.dezenas, j.acumulou, j.valorEstimadoProximoConcurso, j.dataProximoConcurso, "loteriascaixa-api (não oficial)");
  } catch (e) { falhou(e); return null; }
}
const loterias = async () => (await Promise.all(LOTERIAS.map(loteria))).filter(Boolean);

// Horóscopo: somente textos publicados por veículos (RSS), com link para a matéria.
export const SIGNOS = { aries: "Áries", touro: "Touro", gemeos: "Gêmeos", cancer: "Câncer", leao: "Leão", virgem: "Virgem", libra: "Libra", escorpiao: "Escorpião", sagitario: "Sagitário", capricornio: "Capricórnio", aquario: "Aquário", peixes: "Peixes" };
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return m; } }).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const tag = (x, t) => dec((x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || "").replace(/<[^>]*>/g, "").trim();
const sem = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function parseHoroscopo(xml, signo, agora = Date.now()) {
  const re = new RegExp(`\\b${signo}\\b`);
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => {
    let url = tag(x, "link");
    try { url = new URL(url).searchParams.get("url") || url; } catch {}
    return { titulo: tag(x, "title"), resumo: tag(x, "description").slice(0, 320), fonte: tag(x, "News:Source"), url, t: +new Date(tag(x, "pubDate")) };
  }).filter(n => /^https:\/\//.test(n.url) && agora - n.t < 2 * 864e5 && /horoscopo|signo/.test(sem(n.titulo + " " + n.resumo)) && re.test(sem(n.titulo + " " + n.resumo)))
    .sort((a, b) => b.t - a.t).slice(0, 4);
}
async function horoscopo(signo) {
  const q = encodeURIComponent("horóscopo do dia " + SIGNOS[signo]);
  return parseHoroscopo(await (await baixar(`https://www.bing.com/news/search?q=${q}&format=rss&setlang=pt-br&cc=br&mkt=pt-BR`, 6000)).text(), signo);
}

// Os 12 signos do dia: trecho curto de uma matéria publicada HOJE, com fonte e link. Nada é escrito pelo app.
const diaBR = t => new Date(t).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }); // dd/mm/aaaa
const NOMEADAS = { ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", atilde: "ã", otilde: "õ", acirc: "â", ecirc: "ê", ocirc: "ô", agrave: "à", ccedil: "ç", Aacute: "Á" };
const limpar = s => dec(s.replace(/<[^>]*>/g, " ").replace(/&([a-zA-Z]+);/g, (m, n) => NOMEADAS[n] ?? m)).replace(/\s+/g, " ").trim();
function trecho(t, max = 90) {
  const frase = (t.match(/^.{25,}?[.!?](?=\s|$)/) || [t])[0];
  return frase.length <= max ? frase : frase.slice(0, max).replace(/\s+\S*$/, "") + "…";
}
export function extrairSignos(html) {
  const blocos = [...html.replace(/<(script|style|nav|aside|footer)\b[\s\S]*?<\/\1>/gi, " ").matchAll(/<(h[1-6]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => ({ tag: m[1].toLowerCase(), texto: limpar(m[2]) })).filter(b => b.texto);
  const achados = {};
  let atual = null;
  for (const b of blocos) {
    const n = sem(b.texto).replace(/^[^a-z]+/, "");
    const signo = Object.keys(SIGNOS).find(k => new RegExp("^(signo de )?" + k + "\\b").test(n));
    // "Áries: texto" no mesmo parágrafo.
    const junto = signo && b.texto.match(/^[^:–—]{3,50}?(?:\([^)]*\))?\s*[:–—]\s*(.{60,})$/);
    if (junto && !/^\(?\d/.test(junto[1])) { achados[signo] ??= trecho(junto[1]); atual = null; continue; }
    // Título com o nome do signo: o texto é o próximo parágrafo de verdade.
    if (signo && b.texto.length <= 70) { atual = signo; continue; }
    if (atual && b.tag === "p" && b.texto.length >= 60) { achados[atual] ??= trecho(b.texto); atual = null; }
    else if (/^h/.test(b.tag)) atual = null;
  }
  return achados;
}
const publico = u => { try { const x = new URL(u); return x.protocol === "https:" && x.hostname.includes(".") && !/^[\d.]+$|localhost|\.local$|\.internal$/.test(x.hostname); } catch { return false; } };
export async function signos(diag = [], agora = Date.now()) {
  const hoje = diaBR(agora), [d, m] = hoje.split("/");
  const buscas = ["horóscopo de hoje " + hoje + " todos os signos", "horóscopo do dia previsão para os 12 signos"];
  const listas = await Promise.all(buscas.map(async q => {
    try {
      const xml = await (await baixar(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=pt-br&cc=br&mkt=pt-BR`)).text();
      return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => {
        let url = tag(x, "link");
        try { url = new URL(url).searchParams.get("url") || url; } catch {}
        return { titulo: tag(x, "title"), fonte: tag(x, "News:Source"), url: url.replace(/^http:/, "https:"), t: +new Date(tag(x, "pubDate")) };
      });
    } catch (e) { falhou(e); diag.push("busca: " + e.message); return []; }
  }));
  // Só matéria de hoje: pela data no título ou, sem data no título, pela publicação.
  const deHoje = n => { const dt = n.titulo.match(/\b(\d{1,2})\/(\d{1,2})\b/); return /hor[oó]scopo|signo/i.test(n.titulo) && (dt ? +dt[1] === +d && +dt[2] === +m : diaBR(n.t) === hoje); };
  const materias = [...new Map(listas.flat().filter(n => publico(n.url) && deHoje(n)).map(n => [n.url, n])).values()].slice(0, 6);
  const lidas = await Promise.all(materias.map(async n => {
    try {
      const html = (await (await baixar(n.url, 5000)).text()).slice(0, 1500000);
      const achados = extrairSignos(html);
      diag.push(new URL(n.url).hostname + ": " + Object.keys(achados).length + " signos");
      return { ...n, achados, total: Object.keys(achados).length };
    } catch (e) { falhou(e); diag.push("matéria: " + e.message); return null; }
  }));
  const melhor = lidas.filter(Boolean).sort((a, b) => b.total - a.total)[0];
  if (!melhor || melhor.total < 10) return [];
  return Object.keys(SIGNOS).filter(k => melhor.achados[k]).map(k => ({ id: k, texto: melhor.achados[k], fonte: melhor.fonte || new URL(melhor.url).hostname, url: melhor.url, dia: hoje }));
}

const TIPOS = { signos: [() => signos(), 900, 12], cripto: [cripto, 60, 3], moedas: [moedas, 60, 3], bolsa: [bolsa, 60, 6], loterias: [loterias, 600, 4], horoscopo: [horoscopo, 1800, 1] };
export default async function handler(req, res) {
  const tipo = String(req.query.tipo || "");
  if (!Object.hasOwn(TIPOS, tipo)) return res.status(400).json({ erro: "tipo desconhecido" });
  const signo = String(req.query.signo || "");
  if (tipo === "horoscopo" && !Object.hasOwn(SIGNOS, signo)) return res.status(400).json({ erro: "signo desconhecido" });
  const [fn, segundos, esperado] = TIPOS[tipo];
  if (tipo === "signos" && req.query.diag) { const motivos = []; const l = await signos(motivos); res.setHeader("Cache-Control", "no-store"); return res.status(200).json({ signos: l.length, motivos, amostra: l.slice(0, 2) }); }
  let itens = [];
  try { itens = await fn(signo); } catch (e) { falhou(e); }
  if (!itens.length) { res.setHeader("Cache-Control", "no-store"); return res.status(502).json({ erro: "fonte indisponivel" }); }
  // Resposta incompleta fica menos tempo no cache, para tentar de novo logo.
  res.setHeader("Cache-Control", `s-maxage=${itens.length < esperado ? Math.min(segundos, 30) : segundos}`);
  res.status(200).json({ em: Date.now(), itens });
}
