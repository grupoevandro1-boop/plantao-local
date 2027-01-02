// Fontes extras (RSS dos próprios veículos). Só SOMAM notícias à busca que já existe.
// [endereço, crédito do veículo]. O "_" no nome impede que a Vercel publique este arquivo como rota.
const AB = s => [`https://agenciabrasil.ebc.com.br/rss/${s}/feed.xml`, "Agência Brasil"];
const IMIRANTE = ["https://imirante.com/rss", "Imirante"], IMPARCIAL = ["https://oimparcial.com.br/feed/", "O Imparcial"];
const G1MA = ["https://g1.globo.com/rss/g1/ma/maranhao/", "g1 Maranhão"];
const JP = ["https://jornalpequeno.com.br/feed/", "Jornal Pequeno"];

export const NOVAS_FONTES = {
  maranhao: [G1MA, IMIRANTE, IMPARCIAL, JP],
  brasil: {
    Tudo: [AB("ultimasnoticias"), ["https://feeds.folha.uol.com.br/emcimadahora/rss091.xml", "Folha de S.Paulo"], ["https://admin.cnnbrasil.com.br/feed/", "CNN Brasil"], ["https://www.metropoles.com/feed", "Metrópoles"], ["https://www.poder360.com.br/feed/", "Poder360"]],
    Economia: [AB("economia"), ["https://www.infomoney.com.br/feed/", "InfoMoney"], ["https://g1.globo.com/rss/g1/economia/", "g1"], ["https://exame.com/feed/", "Exame"]],
    "Política": [AB("politica"), ["https://g1.globo.com/rss/g1/politica", "g1"], ["https://congressoemfoco.uol.com.br/feed/", "Congresso em Foco"]],
    "Saúde": [AB("saude")],
  },
  mundo: [AB("internacional"), ["https://feeds.bbci.co.uk/portuguese/rss.xml", "BBC News Brasil"], ["https://news.un.org/feed/subscribe/pt/news/all/rss.xml", "ONU News"], ["https://rss.dw.com/rdf/rss-br-all", "DW Brasil"], ["https://www.rfi.fr/br/rss", "RFI Brasil"]],
};
const CATS = ["Tudo", "Economia", "Política", "Segurança", "Saúde", "Educação", "Clima e Trânsito", "Esporte"];

const slug = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const tem = (texto, termo) => `-${slug(texto)}-`.includes(`-${termo}-`);

// Decide quais fontes combinam com o pedido do app. Pedido desconhecido não recebe nada.
export function escolher(q) {
  const cat = CATS.find(c => q.endsWith(" " + c)) || "Tudo";
  const local = cat === "Tudo" ? q : q.slice(0, -cat.length - 1);
  if (local === "Brasil") return { fontes: NOVAS_FONTES.brasil[cat] || [] };
  if (cat !== "Tudo") return { fontes: [] };
  if (local === "notícias internacionais") return { fontes: NOVAS_FONTES.mundo };
  if (local === "Maranhão") return { fontes: NOVAS_FONTES.maranhao, termos: ["maranhao", "ma", "sao-luis", "imperatriz"], estado: true };
  // Cidade do Maranhão: só entra a matéria que cita a cidade.
  if (local.endsWith(" Maranhão")) return { fontes: NOVAS_FONTES.maranhao, termos: [slug(local.slice(0, -9))] };
  return { fontes: [] };
}

const ent = { lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", amp: "&" };
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&(lt|gt|quot|apos|nbsp|amp);/g, (m, n) => ent[n]).replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { try { return String.fromCodePoint(parseInt(n, x ? 16 : 10)); } catch { return m; } });
const tag = (x, t) => dec((x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`)) || [])[1] || "").replace(/<[^>]+>/g, "").trim();

export function lerFeed(xml, fonte) {
  return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)].slice(0, 30).map(([, x]) => {
    const bruto = dec(x);
    const imagem = ((bruto.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*?url=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/i)
      || bruto.match(/<img[^>]*?src=["'](https:[^"']+\.(?:jpe?g|png|webp)[^"']*)["']/i)
      || bruto.match(/<imagem-destaque>\s*(https:[^<\s]+)/i) || [])[1] || "").replace(/^http:/, "https:");
    const d = new Date(tag(x, "pubDate") || tag(x, "dc:date"));
    return { titulo: tag(x, "title"), fonte, url: tag(x, "link"), imagem, data: isNaN(d) ? "" : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }), t: +d };
  }).filter(n => n.titulo && /^https?:\/\//.test(n.url) && Date.now() - n.t < 3 * 864e5 && n.t - Date.now() < 15 * 60000); // data no futuro é erro do feed
}

// Alguns veículos publicam em ISO-8859-1; respeitar isso evita acentos quebrados.
async function baixarFeed(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { "User-Agent": "NoticiasDiarias/1.0 (leitor de RSS)" } });
  if (!r.ok) throw new Error("status " + r.status);
  const b = await r.arrayBuffer();
  const inicio = new TextDecoder("latin1").decode(b.slice(0, 200));
  const latin = /encoding=["']iso-8859-1/i.test(inicio) || /charset=iso-8859-1/i.test(r.headers?.get("content-type") || "");
  return new TextDecoder(latin ? "latin1" : "utf-8").decode(b);
}

export async function buscarExtras(q, anotar = () => {}) {
  const { fontes, termos, estado } = escolher(q);
  const listas = await Promise.all(fontes.map(async ([url, nome]) => {
    try {
      // Receita não é notícia. O filtro vem antes do limite por veículo.
      let l = lerFeed(await baixarFeed(url), nome).filter(n => !n.url.includes("/culinaria/"));
      // No Estado, dezenas de previsões "para cada cidade" esconderiam as notícias.
      if (estado) l = l.filter(n => !/^previsão do tempo hoje para /i.test(n.titulo));
      if (termos) l = l.filter(n => termos.some(t => t === "ma"
        // A sigla vale só em maiúsculas: "má notícia" não é Maranhão.
        ? /(^|[^\p{L}])MA($|[^\p{L}])/u.test(n.titulo) || n.url.includes("/ma/")
        : tem(n.titulo, t) || tem(n.url, t)));
      return l.sort((a, b) => b.t - a.t).slice(0, 6); // nenhum veículo domina a lista
    } catch (e) { anotar(`${nome}: ${e?.message || e}`); return []; }
  }));
  return listas.flat();
}

// Junta tudo, tira repetidas (mesmo título ou endereço) e põe as mais novas primeiro.
export function juntar(atuais, extras) {
  if (!extras.length) return atuais;
  const vistos = new Set();
  return [...atuais, ...extras].filter(n => {
    const a = slug(n.titulo), b = n.url;
    if (vistos.has(a) || vistos.has(b)) return false;
    vistos.add(a); vistos.add(b); return true;
  }).sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 30);
}

// Conferência ao vivo: /api/noticias?diag=fontes
export async function diagnosticar() {
  const todas = new Map([...NOVAS_FONTES.maranhao, ...Object.values(NOVAS_FONTES.brasil).flat(), ...NOVAS_FONTES.mundo]);
  return Promise.all([...todas].map(async ([url, fonte]) => {
    try { const l = lerFeed(await baixarFeed(url), fonte); return { fonte, url, recentes: l.length, comFoto: l.filter(n => n.imagem).length }; }
    catch (e) { return { fonte, url, erro: String(e?.message || e) }; }
  }));
}
