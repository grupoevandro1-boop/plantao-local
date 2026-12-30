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

export default async function handler(req, res) {
  if (req.query.ping) return res.status(200).json({ ok: true });
  const q = String(req.query.q || "Brasil").slice(0, 120);
  try {
    const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:7d")}&hl=pt-BR&gl=BR&ceid=BR:pt-419`);
    if (!r.ok) throw new Error(r.status);
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.status(200).json({ noticias: parse(await r.text()) });
  } catch {
    res.status(502).json({ erro: "fonte indisponivel" });
  }
}
