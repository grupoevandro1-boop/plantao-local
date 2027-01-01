// Testes das fontes extras. Usam feeds SIMULADOS, sem internet.
import { test } from "node:test";
import assert from "node:assert/strict";
import noticias from "../api/noticias.js";
import { escolher, lerFeed, juntar } from "../api/_fontes.js";

const item = (t, url, quando = new Date().toUTCString(), extra = "") => `<item><title><![CDATA[${t}]]></title><link>${url}</link><pubDate>${quando}</pubDate>${extra}</item>`;
const rss = i => `<?xml version="1.0" encoding="UTF-8"?><rss><channel>${i}</channel></rss>`;

test("escolhe as fontes certas e ignora pedidos desconhecidos", () => {
  assert.equal(escolher("Brasil").fontes.length, 3);
  assert.equal(escolher("Brasil Economia").fontes.length, 3);
  assert.equal(escolher("Brasil Segurança").fontes.length, 0);
  assert.equal(escolher("notícias internacionais").fontes.length, 3);
  assert.equal(escolher("Maranhão").fontes.length, 3);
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
