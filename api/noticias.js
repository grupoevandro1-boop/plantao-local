const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
const tag = (x, t) => dec((x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1] || "").trim();

export function parse(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15).map(([, x]) => {
    const fonte = tag(x, "source");
    let titulo = tag(x, "title");
    if (fonte && titulo.endsWith(" - " + fonte)) titulo = titulo.slice(0, -(fonte.length + 3));
    const d = new Date(tag(x, "pubDate"));
    return { titulo, fonte, url: tag(x, "link"), data: isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) };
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

async function baixar(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(r.status);
  return r.text();
}

export default async function handler(req, res) {
  if (req.query.ping) return res.status(200).json({ ok: true });
  const q = String(req.query.q || "Brasil").slice(0, 120);
  let noticias = [];
  try {
    noticias = parseBing(await baixar(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=pt-br&cc=br&mkt=pt-BR`));
  } catch {}
  if (noticias.length < 4) {
    try {
      const g = parse(await baixar(`https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:7d")}&hl=pt-BR&gl=BR&ceid=BR:pt-419`));
      noticias = noticias.concat(g).slice(0, 15);
    } catch {}
  }
  if (!noticias.length) return res.status(502).json({ erro: "fonte indisponivel" });
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  res.status(200).json({ noticias });
}
