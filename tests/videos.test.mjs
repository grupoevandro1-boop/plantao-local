// Vídeos do Jornal, com feed SIMULADO.
import { test } from "node:test";
import assert from "node:assert/strict";
import videos, { lerCanal, CANAIS } from "../api/videos.js";

const entrada = (id, titulo, quando = new Date().toISOString(), tipo = "watch?v=") => `<entry><yt:videoId>${id}</yt:videoId><title>${titulo}</title><link rel="alternate" href="https://www.youtube.com/${tipo}${id}"/><published>${quando}</published></entry>`;
const rodar = async () => { const r = { status: 200 }; await videos({ query: {} }, { status(s) { r.status = s; return this; }, json(c) { r.corpo = c; }, setHeader() {} }); return r; };

test("lê o canal e descarta vídeo curto, antigo ou com código inválido", () => {
  const l = lerCanal(entrada("abcdefghijk", "A &amp; B") + entrada("curtocurto1", "Curto", undefined, "shorts/") + entrada("antigo00000", "Velho", "2001-01-01T00:00:00Z") + entrada("x", "Ruim"), "Canal T");
  assert.deepEqual(l.map(v => [v.id, v.titulo, v.canal]), [["abcdefghijk", "A & B", "Canal T"]]);
});
test("um canal fora do ar não derruba os outros; todos fora dá erro claro", async t => {
  t.mock.method(console, "error", () => {});
  const m = t.mock.method(globalThis, "fetch", async u => String(u).includes(CANAIS[0].id) ? { ok: true, text: async () => entrada("abcdefghijk", "Ok") } : { ok: false, status: 404 });
  assert.equal((await rodar()).corpo.videos.length, 1);
  m.mock.mockImplementation(async () => ({ ok: false, status: 500 }));
  const r = await rodar();
  assert.equal(r.status, 502); assert.ok(!r.corpo.videos);
});
