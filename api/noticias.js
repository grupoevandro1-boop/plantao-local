import { buscarExtras, juntar, diagnosticar } from "./_fontes.js";

const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return m; } }).replace(/&nbsp;/g, " ");
const registrar = e => console.error("[noticias]", e?.message || e); // aparece nos logs da Vercel
const tag = (x, t) => dec((x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || "").trim();

export function parse(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15).map(([, x]) => {
    const fonte = tag(x, "source");
    let titulo = tag(x, "title");
    if (fonte && titulo.endsWith(" - " + fonte)) titulo = titulo.slice(0, -(fonte.length + 3));
    const d = new Date(tag(x, "pubDate"));
    return { titulo, fonte, url: tag(x, "link"), data: isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }), t: +d || 0 };
  });
}

// Bing Notícias traz a foto da matéria; o Google Notícias fica de reserva.
export function parseBing(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15).map(([, x]) => {
    let url = tag(x, "link");
    try { url = new URL(url).searchParams.get("url") || url; } catch {}
    let imagem = tag(x, "News:Image").replace(/^http:/, "https:");
    if (imagem) imagem += (imagem.includes("?") ? "&" : "?") + "w=700&h=394&c=14";
    const d = new Date(tag(x, "pubDate"));
    return { titulo: tag(x, "title"), fonte: tag(x, "News:Source"), url, imagem, data: isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }), t: +d };
  }).filter(n => n.titulo && n.url && Date.now() - n.t < 8 * 864e5).sort((a, b) => b.t - a.t);
}

// Destaques: G1 (com foto); se falhar, as principais do Google Notícias.
export function parseG1(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 4).map(([, x]) => {
    const imagem = ((x.match(/<media:content[^>]*url="([^"]+)"/) || x.match(/<img[^>]*src="([^"]+)"/) || [])[1] || "");
    const d = new Date(tag(x, "pubDate"));
    return { titulo: tag(x, "title"), fonte: "g1", url: tag(x, "link"), imagem: dec(imagem), data: isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) };
  }).filter(n => n.titulo && n.url);
}

const DESTAQUES = {
  brasil: ["https://g1.globo.com/rss/g1/", "https://news.google.com/rss?hl=pt-BR&gl=BR&ceid=BR:pt-419"],
  mundo: ["https://g1.globo.com/rss/g1/mundo/", "https://news.google.com/rss/headlines/section/topic/WORLD?hl=pt-BR&gl=BR&ceid=BR:pt-419"],
};

// Matéria sem foto no feed: usa a imagem de compartilhamento da própria página (og:image).
export async function completarFotos(lista) {
  await Promise.all(lista.filter(n => !n.imagem && /^https:\/\//.test(n.url) && !n.url.includes("news.google.com")).slice(0, 6).map(async n => {
    try {
      const html = await baixar(n.url, 2500);
      const meta = (html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i) || [])[0] || "";
      const img = dec((meta.match(/content=["']([^"']+)["']/i) || [])[1] || "");
      if (/^https:\/\//.test(img)) n.imagem = img;
    } catch {}
  }));
  return lista;
}

async function baixar(url, limite = 6000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(limite) });
  if (!r.ok) throw new Error(r.status);
  return r.text();
}

export default async function handler(req, res) {
  if (req.query.ping) return res.status(200).json({ ok: true });
  if (req.query.diag === "fontes") {
    res.setHeader("Cache-Control", "s-maxage=300");
    return res.status(200).json({ fontes: await diagnosticar() });
  }
  // Tarja: as principais do dia, na ordem de importância do Google Notícias (g1 de reserva).
  if (req.query.tarja) {
    const partes = await Promise.all([["Brasil", "brasil", 8], ["Mundo", "mundo", 5]].map(async ([area, k, max]) => {
      const [g1, google] = DESTAQUES[k];
      let lista = [];
      try { lista = parse(await baixar(google)); } catch (e) { registrar(e); }
      if (!lista.length) { try { lista = parseG1(await baixar(g1)); } catch (e) { registrar(e); } }
      return lista.slice(0, max).map(n => ({ ...n, area }));
    }));
    const noticias = partes.flat();
    if (!noticias.length) return res.status(502).json({ erro: "fonte indisponivel" });
    res.setHeader("Cache-Control", "s-maxage=45, stale-while-revalidate=15");
    return res.status(200).json({ noticias });
  }
  if (Object.hasOwn(DESTAQUES, req.query.destaque)) {
    const [g1, google] = DESTAQUES[req.query.destaque];
    let lista = [];
    try { lista = parseG1(await baixar(g1)); } catch (e) { registrar(e); }
    if (!lista.length) { try { lista = parse(await baixar(google)).slice(0, 4); } catch (e) { registrar(e); } }
    if (!lista.length) return res.status(502).json({ erro: "fonte indisponivel" });
    res.setHeader("Cache-Control", "s-maxage=45, stale-while-revalidate=15");
    return res.status(200).json({ noticias: lista });
  }
  const q = String(req.query.q || "Brasil").slice(0, 120);
  let noticias = [];
  const extras = buscarExtras(q, registrar); // fontes extras, em paralelo
  try {
    noticias = parseBing(await baixar(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=pt-br&cc=br&mkt=pt-BR`));
  } catch (e) { registrar(e); }
  if (noticias.length < 4) {
    try {
      const g = parse(await baixar(`https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:7d")}&hl=pt-BR&gl=BR&ceid=BR:pt-419`));
      const vistos = new Set(noticias.map(n => n.titulo.toLowerCase()));
      noticias = noticias.concat(g.filter(n => !vistos.has(n.titulo.toLowerCase()))).slice(0, 15);
    } catch (e) { registrar(e); }
  }
  noticias = juntar(noticias, await extras);
  if (!noticias.length) return res.status(502).json({ erro: "fonte indisponivel" });
  await completarFotos(noticias);
  res.setHeader("Cache-Control", "s-maxage=45, stale-while-revalidate=15");
  res.status(200).json({ noticias });
}
