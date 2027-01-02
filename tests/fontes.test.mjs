// Testes das fontes extras. Usam feeds SIMULADOS, sem internet.
import { test } from "node:test";
import assert from "node:assert/strict";
import noticias from "../api/noticias.js";
import { escolher, lerFeed, juntar } from "../api/_fontes.js";

const item = (t, url, quando = new Date().toUTCString(), extra = "") => `<item><title><![CDATA[${t}]]></title><link>${url}</link><pubDate>${quando}</pubDate>${extra}</item>`;
const rss = i => `<?xml version="1.0" encoding="UTF-8"?><rss><channel>${i}</channel></rss>`;

test("escolhe as fontes certas e ignora pedidos desconhecidos", () => {
  assert.equal(escolher("Brasil").fontes.length, 5);
  assert.equal(escolher("Brasil Economia").fontes.length, 4);
  assert.equal(escolher("Brasil Segurança").fontes.length, 0);
  assert.equal(escolher("notícias internacionais").fontes.length, 5);
  assert.equal(escolher("Maranhão").fontes.length, 4);
  assert.deepEqual(escolher("São Luís Maranhão").termos, ["sao-luis"]);
  assert.equal(escolher("São Paulo São Paulo").fontes.length, 0);
  assert.equal(escolher("vagas de emprego e concursos em Bacabal").fontes.length, 0);
});
test("lê título, foto e crédito; descarta antiga e sem data", () => {
  const l = lerFeed(rss(item("Nova &amp; boa", "https://e.com/1", undefined, '<enclosure url="https://i.com/a.jpg"/>') + item("Velha", "https://e.com/2", "Mon, 01 Jan 2001 00:00:00 GMT") + item("Sem data", "https://e.com/3", "")), "Jornal T");
  assert.deepEqual(l.map(n => [n.titulo, n.fonte, n.imagem]), [["Nova & boa", "Jornal T", "https://i.com/a.jpg"]]);
});
test("não repete notícia", () => {
  const a = { titulo: "Chuva em Bacabal", url: "u1", t: 1 };
  assert.equal(juntar([a], [{ titulo: "Chuva em BACABAL!", url: "u2", t: 2 }, { titulo: "Outra", url: "u1", t: 3 }]).length, 1);
});
test("soma as fontes extras mesmo com a busca principal fora do ar, e cidade só recebe o que a cita", async t => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async u => {
    if (String(u).includes("imirante.com/rss")) { const corpo = rss(item("Obra em Bacabal começa", "https://e.com/b") + item("Show em Timon", "https://e.com/t")); return { ok: true, arrayBuffer: async () => new TextEncoder().encode(corpo).buffer, text: async () => corpo }; }
    return { ok: false, status: 500 };
  });
  const r = { status: 200 };
  await noticias({ query: { q: "Bacabal Maranhão" } }, { status(s) { r.status = s; return this; }, json(c) { r.corpo = c; }, setHeader() {} });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpo.noticias.map(n => [n.titulo, n.fonte]), [["Obra em Bacabal começa", "Imirante"]]);
});

const pedido = async (q, respostas) => {
  const original = globalThis.fetch;
  globalThis.fetch = async u => {
    const corpo = respostas(String(u));
    return corpo == null ? { ok: false, status: 500 } : { ok: true, arrayBuffer: async () => new TextEncoder().encode(corpo).buffer, text: async () => corpo };
  };
  const r = { status: 200, cache: "" }, log = console.error; console.error = () => {};
  try { await noticias({ query: q }, { status(s) { r.status = s; return this; }, json(c) { r.corpo = c; }, setHeader(k, v) { r.cache = v; } }); }
  finally { globalThis.fetch = original; console.error = log; }
  return r;
};
test("a palavra 'má' não é confundida com a sigla MA", async () => {
  const r = await pedido({ q: "Maranhão" }, u => u.includes("imirante.com/rss") ? rss(item("Uma má notícia para o mercado", "https://e.com/x") + item("Obra avança no MA", "https://e.com/y")) : null);
  assert.deepEqual(r.corpo.noticias.map(n => n.titulo), ["Obra avança no MA"]);
});
test("a busca reserva do Google não some no fim quando há fontes extras", async () => {
  const antes = m => new Date(Date.now() - m * 60000).toUTCString();
  const muitas = n => rss(Array.from({ length: 6 }, (_, i) => item(`${n} ${i}`, `https://e.com/${n}${i}`, antes(120 + i))).join(""));
  const r = await pedido({ q: "Brasil" }, u => u.includes("news.google.com") ? rss(item("Do Google agora", "https://e.com/g", antes(1))) : u.includes("bing.com") ? null : /agenciabrasil|folha|cnnbrasil/.test(u) ? muitas(new URL(u).host) : null);
  assert.equal(r.corpo.noticias[0].titulo, "Do Google agora");
});
test("data no futuro não fica presa no topo", () => {
  assert.equal(lerFeed(rss(item("Do futuro", "https://e.com/f", new Date(Date.now() + 5 * 3600e3).toUTCString())), "T").length, 0);
});
test("a conferência das fontes é guardada em cache, para não repetir 15 buscas a cada toque", async () => {
  const r = await pedido({ diag: "fontes" }, () => rss(""));
  assert.match(r.cache, /s-maxage=\d+/);
});

const feedMA = u => u.includes("g1/ma/maranhao") ? rss([1, 2, 3, 4, 5, 6, 7].map(i => item(`Previsão do tempo hoje para Bacabal ${i} (MA): sol`, `https://g1.globo.com/ma/maranhao/p${i}`)).join("") + item("Estrada é interditada", "https://g1.globo.com/ma/maranhao/n1"))
  : u.includes("imirante.com/rss") ? rss(item("Receita de pão caseiro", "https://imirante.com/culinaria/sao-luis/2027/r") + item("Frango com quiabo", "https://imirante.com/culinaria/maranhao/2027/f")) : null;
test("no Estado, receita e previsão por cidade não ocupam o lugar das notícias", async () => {
  const r = await pedido({ q: "Maranhão" }, feedMA);
  assert.deepEqual(r.corpo.noticias.map(n => n.titulo), ["Estrada é interditada"]);
});
test("na Cidade, a previsão da própria cidade continua aparecendo", async () => {
  const r = await pedido({ q: "Bacabal Maranhão" }, feedMA);
  assert.ok(r.corpo.noticias.some(n => n.titulo.startsWith("Previsão do tempo")));
});

test("feed no formato da DW (RDF) é lido", () => {
  const x = `<rdf:RDF><channel><items><rdf:Seq/></items></channel><item rdf:about="https://e.com/d"><title>DW ok</title><link>https://e.com/d</link><dc:date>${new Date().toISOString()}</dc:date></item></rdf:RDF>`;
  assert.deepEqual(lerFeed(x, "DW").map(n => n.titulo), ["DW ok"]);
});
