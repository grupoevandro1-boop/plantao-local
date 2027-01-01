// Testes das funções do servidor. Rode com: npm test  (não usa internet)
import { test } from "node:test";
import assert from "node:assert/strict";
import noticias, { parse, parseBing, parseG1 } from "../api/noticias.js";
import extras, { parseHoroscopo, extrairSignos, signos } from "../api/extras.js";

const hoje = () => new Date().toUTCString();
const rss = itens => `<rss><channel>${itens}</channel></rss>`;
const rodar = async (h, query) => {
  const r = { status: 200, corpo: null, cache: null };
  await h({ query }, { status(s) { r.status = s; return this; }, json(c) { r.corpo = c; return this; }, setHeader(k, v) { r.cache = v; } });
  return r;
};

test("Google: tira o nome do veículo do título e decodifica acentos", () => {
  const [n] = parse(rss(`<item><title>A &amp; B - Jornal X</title><source url="x">Jornal X</source><link>https://e.com</link><pubDate>${hoje()}</pubDate></item>`));
  assert.equal(n.titulo, "A & B");
});
test("Bing: descarta notícia antiga e usa foto https", () => {
  const l = parseBing(rss(`<item><title>nova</title><link>https://e.com/1</link><pubDate>${hoje()}</pubDate><News:Image>http://i.com/a</News:Image></item><item><title>velha</title><link>https://e.com/2</link><pubDate>Mon, 01 Jan 2001 00:00:00 GMT</pubDate></item>`));
  assert.equal(l.length, 1);
  assert.match(l[0].imagem, /^https:/);
});
test("g1: lê a foto do feed", () => {
  assert.equal(parseG1(rss(`<item><title>t</title><link>https://e.com</link><media:content url="https://i.com/f.jpg"/></item>`))[0].imagem, "https://i.com/f.jpg");
});
test("fontes fora do ar: erro claro, nada inventado, falha registrada", async t => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 500 }));
  const log = t.mock.method(console, "error", () => {});
  for (const [h, q] of [[noticias, { q: "Bacabal" }], [noticias, { tarja: "1" }], [noticias, { destaque: "brasil" }], [extras, { tipo: "cripto" }], [extras, { tipo: "loterias" }]]) {
    const r = await rodar(h, q);
    assert.equal(r.status, 502);
    assert.ok(r.corpo.erro && !r.corpo.noticias && !r.corpo.itens);
  }
  assert.ok(log.mock.calls.some(c => String(c.arguments[0]).includes("[noticias]")), "noticias não registrou a falha");
});
test("parâmetros estranhos são recusados", async () => {
  for (const q of [{ tipo: "__proto__" }, { tipo: "horoscopo", signo: "x" }, {}]) assert.equal((await rodar(extras, q)).status, 400);
});
test("horóscopo não confunde a moeda libra nem o Leão do imposto com signo", () => {
  const item = (t, d) => `<item><title>${t}</title><description>${d}</description><link>https://e.com</link><pubDate>${hoje()}</pubDate></item>`;
  assert.equal(parseHoroscopo(rss(item("Libra sobe", "Previsão para a moeda") + item("Leão do imposto", "Previsão da Receita")), "libra").length, 0);
  assert.equal(parseHoroscopo(rss(item("Leão do imposto", "Previsão da Receita")), "leao").length, 0);
  assert.equal(parseHoroscopo(rss(item("Horóscopo de Libra hoje", "signo")), "libra").length, 1);
});

test("12 signos: lê título + parágrafo ou 'Signo: texto', e só de matéria de hoje", async t => {
  const nomes = ["Áries","Touro","Gêmeos","Câncer","Leão","Virgem","Libra","Escorpião","Sagitário","Capricórnio","Aquário","Peixes"];
  const corpo = nomes.map((n, i) => i < 6 ? `<h2>${n} (21/03 a 20/04)</h2><p>Dia bom para ${n}: organize os planos e converse com calma em casa. Outra frase.</p>` : `<p><strong>${n}</strong>: um dia para cuidar da saúde, rever gastos e ouvir quem está por perto com atenção.</p>`).join("");
  const a = extrairSignos(corpo);
  assert.equal(Object.keys(a).length, 12);
  assert.match(a.aries, /^Dia bom para Áries/);
  assert.ok(Object.values(a).every(x => x.length <= 91));
  const agora = Date.parse("2027-01-01T12:00:00-03:00");
  const item = (titulo, url) => `<item><title>${titulo}</title><link>${url}</link><pubDate>${new Date(agora).toUTCString()}</pubDate><News:Source>Jornal T</News:Source></item>`;
  let titulo = "Horóscopo do dia (01/01)";
  t.mock.method(globalThis, "fetch", async u => ({ ok: true, text: async () => u.includes("bing") ? `<rss>${item(titulo, "https://jornal.exemplo/h")}</rss>` : corpo }));
  assert.equal((await signos([], agora)).length, 12);
  titulo = "Horóscopo do dia (31/12)";
  assert.equal((await signos([], agora)).length, 0, "matéria de ontem não pode aparecer");
});
